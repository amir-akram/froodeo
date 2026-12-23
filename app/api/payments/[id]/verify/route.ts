import { confirmOrder } from '@/lib/confirmOrder';
import { getVerifiedOrderTokenFromRequest } from '@/lib/orderToken';
import { verifyRazorpaySignature } from '@/lib/razorpay';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { NextRequest, NextResponse } from 'next/server';

type Params = Promise<{ id: string }>;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = await request.json();

  if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
    return fail('Missing payment details');
  }

  const token = getVerifiedOrderTokenFromRequest(request);
  if (!token) return fail('Unauthorized', 401);

  try {
    if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return fail('Invalid payment signature', 401);
    }

    const { data: payment, error: fetchError } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchError || !payment) return fail('Payment not found', 404);
    if (payment.order_id !== token.order_id) return fail('Forbidden', 403);
    if (payment.razorpay_order_id !== razorpay_order_id) return fail('Payment does not match this order');

    let result = payment;
    if (payment.status !== 'captured') {
      const { data, error } = await supabaseAdmin
        .from('payments')
        .update({ razorpay_payment_id, razorpay_signature, status: 'captured' })
        .eq('id', id)
        .select()
        .single();
      if (error) return fail(error.message, 500);
      result = data;
    }

    await confirmOrder(payment.order_id);
    return NextResponse.json({ data: result });
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Verification failed', 500);
  }
}