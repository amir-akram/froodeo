import { confirmOrder } from '@/lib/confirmOrder';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const ack = () => NextResponse.json({ acknowledged: true });
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  const signature = request.headers.get('x-razorpay-signature');
  if (!signature) return fail('Missing signature', 401);

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return fail('Server misconfigured', 500);

  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const received = Buffer.from(signature);
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
    return fail('Invalid signature', 401);
  }

  try {
    const { event, payload } = JSON.parse(rawBody);
    if (event !== 'payment.captured' && event !== 'payment.failed') return ack();

    const entity = payload.payment.entity;
    const { data: payment, error } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('razorpay_order_id', entity.order_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!payment) {
      console.warn('Webhook for unknown Razorpay order', entity.order_id);
      return ack(); // retrying won't help
    }

    // Don't overwrite a captured or refunded payment with a late event
    const settled = ['captured', 'refunded', 'partially_refunded'].includes(payment.status);

    if (event === 'payment.failed') {
      if (!settled) {
        const { error: updateError } = await supabaseAdmin
          .from('payments')
          .update({ razorpay_payment_id: entity.id, status: 'failed' })
          .eq('id', payment.id)
          .neq('status', 'captured');
        if (updateError) throw new Error(updateError.message);
      }
      return ack();
    }

    if (!settled) {
      const { error: updateError } = await supabaseAdmin
        .from('payments')
        .update({ razorpay_payment_id: entity.id, status: 'captured', method: entity.method })
        .eq('id', payment.id);
      if (updateError) throw new Error(updateError.message);
    } else if (payment.status !== 'captured') {
      return ack(); // already refunded
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('total, status')
      .eq('id', payment.order_id)
      .single();
    if (orderError) throw new Error(orderError.message);

    const due = Math.round(Number(order.total) * 100);
    if (entity.currency !== 'INR' || entity.amount !== due) {
      console.error('Amount mismatch, review manually', { orderId: payment.order_id, paid: entity.amount, due });
      return ack();
    }
    if (order.status === 'cancelled') {
      console.error('Paid for a cancelled order, refund needed', payment.order_id);
      return ack();
    }

    await confirmOrder(payment.order_id);
    return ack();
  } catch (error) {
    console.error('Webhook processing error:', error);
    return fail('Processing failed', 500);
  }
}
