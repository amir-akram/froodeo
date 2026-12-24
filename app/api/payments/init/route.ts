import { confirmOrder } from '@/lib/confirmOrder';
import { getExistingPayment } from '@/lib/idempotency';
import { canAccessOrder } from '@/lib/orderAccess';
import { getVerifiedOrderTokenFromRequest, signOrderToken } from '@/lib/orderToken';
import { createRazorpayOrder } from '@/lib/razorpay';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const order_id = body?.order_id;
  if (typeof order_id !== 'string' || !order_id) return fail('order_id is required');
  if (!(await canAccessOrder(request, order_id))) return fail('Unauthorized', 401);

  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('total, status, payment_method')
    .eq('id', order_id)
    .single();
  if (orderError || !order) return fail('Order not found', 404);
  if (order.status !== 'pending') return fail('Order is not in pending status');
  if (order.payment_method !== 'online') return fail('This order is not payable online');

  const amount = Math.round(Number(order.total) * 100); // paise
  if (!(amount >= 100)) return fail('Order total is too low to pay online');

  const existingToken = getVerifiedOrderTokenFromRequest(request);
  const guestId =
    existingToken?.order_id === order_id ? existingToken.guest_id : crypto.randomUUID();

  const respond = (payment: { id: string; razorpay_order_id: string; amount: number }) =>
    NextResponse.json({
      razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      razorpayOrderId: payment.razorpay_order_id,
      amount: payment.amount,
      orderId: order_id,
      paymentId: payment.id,
      orderToken: signOrderToken({ order_id, guest_id: guestId }),
    });

  try {
    const existing = await getExistingPayment(order_id);

    // Money already taken: never start a second charge
    if (existing?.status === 'captured') {
      if (existing.amount !== amount) {
        return fail('Payment received but the amount differs. Please contact us.', 409);
      }
      await confirmOrder(order_id);
      return fail('This order is already paid', 409);
    }

    // Reuse only if the total hasn't changed
    if (existing?.status === 'created' && existing.amount === amount) return respond(existing);

    // Razorpay limits receipts to 40 characters
    const razorpayOrder = await createRazorpayOrder(
      amount / 100,
      `o_${order_id.slice(0, 8)}_${Date.now()}`
    );

    const { data: payment, error } = await supabaseAdmin
      .from('payments')
      .insert({
        order_id,
        razorpay_order_id: razorpayOrder.id,
        amount,
        currency: 'INR',
        status: 'created',
      })
      .select()
      .single();
    if (error) return fail(error.message, 500);

    return respond(payment);
  } catch (error) {
    console.error('Payment init error:', error);
    return fail('Failed to initialize payment', 500);
  }
}
