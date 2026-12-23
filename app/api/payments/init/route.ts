import { getExistingPayment } from '@/lib/idempotency';
import { canAccessOrder } from '@/lib/orderAccess';
import { getVerifiedOrderTokenFromRequest, signOrderToken } from '@/lib/orderToken';
import { createRazorpayOrder } from '@/lib/razorpay';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const { order_id } = await request.json();
  if (!order_id) return fail('order_id is required');
  if (!(await canAccessOrder(request, order_id))) return fail('Unauthorized', 401);

  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('total, status')
    .eq('id', order_id)
    .single();
  if (orderError || !order) return fail('Order not found', 404);
  if (order.status !== 'pending') return fail('Order is not in pending status');

  const existingToken = getVerifiedOrderTokenFromRequest(request);
  const guestId =
    existingToken && existingToken.order_id === order_id ? existingToken.guest_id : crypto.randomUUID();

  const respond = (payment: { id: string; razorpay_order_id: string; amount: number }) =>
    NextResponse.json({
      razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      razorpayOrderId: payment.razorpay_order_id,
      amount: payment.amount,
      orderId: order_id,
      paymentId: payment.id,
      orderToken: signOrderToken({ order_id, guest_id: guestId }),
    });

  // Reuse an existing non-failed payment attempt
  const existingPayment = await getExistingPayment(order_id);
  if (existingPayment) return respond(existingPayment);

  try {
    const razorpayOrder = await createRazorpayOrder(order.total, `order_${order_id}_${Date.now()}`);

    const { data: payment, error } = await supabaseAdmin
      .from('payments')
      .insert({
        order_id,
        razorpay_order_id: razorpayOrder.id,
        amount: Math.round(order.total * 100),
        currency: 'INR',
        status: 'created',
      })
      .select()
      .single();
    if (error) return fail(error.message, 500);

    return respond(payment);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Failed to initialize payment', 500);
  }
}