import { confirmOrder } from '@/lib/confirmOrder';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  const signature = request.headers.get('x-razorpay-signature');
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 401 });

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });

  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const received = Buffer.from(signature);
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  const { event, payload } = JSON.parse(rawBody);

  try {
    if (event === 'payment.captured' || event === 'payment.failed') {
      const entity = payload.payment.entity;
      const { data: payment, error } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('razorpay_order_id', entity.order_id)
        .single();
      if (error || !payment) throw new Error(`No payment for ${entity.order_id}`);

      if (event === 'payment.captured') {
        const { error: updateError } = await supabaseAdmin
          .from('payments')
          .update({ razorpay_payment_id: entity.id, status: 'captured', method: entity.method })
          .eq('id', payment.id);
        if (updateError) throw new Error(updateError.message);
        await confirmOrder(payment.order_id);
      } else {
        const { error: updateError } = await supabaseAdmin
          .from('payments')
          .update({ razorpay_payment_id: entity.id, status: 'failed' })
          .eq('id', payment.id)
          .neq('status', 'captured');
        if (updateError) throw new Error(updateError.message);
      }
    }
    return NextResponse.json({ acknowledged: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }
}