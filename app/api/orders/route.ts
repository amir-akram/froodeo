import { getUserFromRequest } from '@/lib/auth';
import { recordCouponRedemption, validateCoupon } from '@/lib/coupon';
import { computeDeliveryChargeForPincode, computeTax, getDeliverySettings } from '@/lib/deliverySettings';
import { awardLoyaltyPoints } from '@/lib/loyalty';
import { signOrderToken } from '@/lib/orderToken';
import { completeReferralIfEligible } from '@/lib/referrel';
import { isPincodeServiceable } from '@/lib/serviceablePincode';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

interface OrderInput {
  customer_name: string;
  customer_phone: string;
  items: { product_id: string; quantity: number }[];
  delivery_address: string;
  delivery_pincode: string;
  payment_method?: 'online' | 'cod';
  coupon_code?: string;
  idempotency_key: string;
  need_invoice?: boolean;
  gst_number?: string;
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const tokenFor = (orderId: string) => signOrderToken({ order_id: orderId, guest_id: crypto.randomUUID() });

export async function POST(request: NextRequest) {
  const {
    customer_name, customer_phone, items, delivery_address, delivery_pincode,
    payment_method, coupon_code, idempotency_key, need_invoice, gst_number,
  } = (await request.json()) as OrderInput;

  if (!customer_name?.trim() || !customer_phone?.trim()) return fail('customer_name and customer_phone are required');
  if (!/^[6-9]\d{9}$/.test(customer_phone.trim())) return fail('Invalid Indian phone number');
  if (!delivery_address?.trim()) return fail('delivery_address is required');
  if (!idempotency_key?.trim()) return fail('idempotency_key is required');
  if (!Array.isArray(items) || items.length === 0) return fail('items must be a non-empty array');

  const { data: existingOrder } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('idempotency_key', idempotency_key.trim())
    .maybeSingle();
  if (existingOrder) {
    return NextResponse.json({ data: existingOrder, orderToken: tokenFor(existingOrder.id) });
  }

  if (!delivery_pincode) return fail('delivery_pincode is required');
  const { serviceable } = await isPincodeServiceable(delivery_pincode);
  if (!serviceable) return fail("Sorry, we don't deliver to this pincode yet");

  const settings = await getDeliverySettings();
  if (!settings.is_accepting_orders) return fail("We're not accepting orders right now");

  const method = payment_method === 'cod' ? 'cod' : 'online';
  const phone = customer_phone.trim();

  const { data: products, error: productsError } = await supabaseAdmin
    .from('products')
    .select('id, price, is_available, stock_quantity, max_order_quantity, prep_time_minutes')
    .in('id', items.map((i) => i.product_id));
  if (productsError) return fail(productsError.message, 500);

  const productMap = new Map(products?.map((p) => [p.id, p]));
  let subtotal = 0;
  let prepMinutes = 0;
  const orderItems: { product_id: string; quantity: number; unit_price: number; total_price: number }[] = [];

  for (const item of items) {
    const product = productMap.get(item.product_id);
    if (!product) return fail(`Product not found: ${item.product_id}`);
    if (!product.is_available) return fail(`Product no longer available: ${item.product_id}`);
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) return fail('Invalid quantity');
    if (product.max_order_quantity != null && item.quantity > product.max_order_quantity) {
      return fail(`Maximum ${product.max_order_quantity} allowed per order for this item`);
    }
    if (product.stock_quantity !== null && item.quantity > product.stock_quantity) {
      return fail(
        product.stock_quantity === 0
          ? `Out of stock: ${item.product_id}`
          : `Only ${product.stock_quantity} left in stock for this item`
      );
    }

    const totalPrice = product.price * item.quantity;
    subtotal += totalPrice;
    prepMinutes = Math.max(prepMinutes, product.prep_time_minutes);
    orderItems.push({
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: product.price,
      total_price: totalPrice,
    });
  }

  const deliveryCharge = await computeDeliveryChargeForPincode(subtotal, settings, delivery_pincode);
  const callerUser = getUserFromRequest(request);

  let couponDiscount = 0;
  let couponId: string | null = null;
  if (coupon_code?.trim()) {
    const result = await validateCoupon(coupon_code, subtotal, callerUser?.sub ?? null, phone);
    if (!result.valid) return fail(result.error!);
    couponDiscount = result.discountAmount!;
    couponId = result.coupon!.id;
  }

  const taxAmount = computeTax(Math.max(0, subtotal - couponDiscount), settings);
  const total = subtotal + deliveryCharge + taxAmount - couponDiscount;

  let invoiceNumber: string | null = null;
  if (need_invoice) {
    const { data: seq, error } = await supabaseAdmin.rpc('nextval', { seq: 'invoice_number_seq' });
    if (error) return fail(`Failed to generate invoice number: ${error.message}`, 500);
    invoiceNumber = `INV-${new Date().getFullYear()}-${seq}`;
  }

  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .insert({
      user_id: callerUser?.sub ?? null,
      customer_name: customer_name.trim(),
      customer_phone: phone,
      status: method === 'cod' ? 'confirmed' : 'pending',
      payment_method: method,
      subtotal,
      delivery_charge: deliveryCharge,
      tax_amount: taxAmount,
      discount: 0,
      coupon_id: couponId,
      coupon_discount: couponDiscount,
      total,
      delivery_address: delivery_address.trim(),
      estimated_minutes: prepMinutes + settings.delivery_minutes,
      idempotency_key: idempotency_key.trim(),
      invoice_number: invoiceNumber,
      gst_number: need_invoice && gst_number?.trim() ? gst_number.trim() : null,
    })
    .select()
    .single();
  if (orderError || !order) return fail(orderError?.message || 'Failed to create order', 500);

  const { error: itemsError } = await supabaseAdmin
    .from('order_items')
    .insert(orderItems.map((item) => ({ ...item, order_id: order.id })));
  if (itemsError) {
    await supabaseAdmin.from('orders').delete().eq('id', order.id);
    return fail(itemsError.message, 500);
  }

  const { error: stockError } = await supabaseAdmin.rpc('decrement_stock_for_order', {
    items: orderItems.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
  });
  if (stockError) {
    await supabaseAdmin.from('order_items').delete().eq('order_id', order.id);
    await supabaseAdmin.from('orders').delete().eq('id', order.id);
    const match = /INSUFFICIENT_STOCK:([^:]+):(\d+)/.exec(stockError.message ?? '');
    const message = !match
      ? 'One or more items are no longer available in the requested quantity'
      : match[2] === '0'
      ? `Out of stock: ${match[1]}`
      : `Only ${match[2]} left in stock for this item`;
    return fail(message, 409);
  }

  if (couponId) {
    await recordCouponRedemption(couponId, callerUser?.sub ?? null, phone, order.id, couponDiscount);
  }
  if (method === 'cod') {
    await awardLoyaltyPoints(order.id);
    if (callerUser?.sub) await completeReferralIfEligible(callerUser.sub);
  }

  return NextResponse.json({ data: order, orderToken: tokenFor(order.id) }, { status: 201 });
}

export async function GET() {
  return fail('Not available', 405);
}