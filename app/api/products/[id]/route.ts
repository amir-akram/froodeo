import { requireAdmin } from '@/lib/adminAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { NextRequest, NextResponse } from 'next/server';

type Params = Promise<{ id: string }>;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const { data, error } = await supabaseAdmin
    .from('products')
    .select('*, categories(id, name)')
    .eq('id', id)
    .single();
  if (error) return fail(error.message, 404);
  return NextResponse.json({ data });
}

export async function PUT(request: NextRequest, { params }: { params: Params }) {
  const admin = requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const body = await request.json();
  delete body.id;

  const { price, max_order_quantity: max, prep_time_minutes: prep } = body;
  if (price !== undefined && (typeof price !== 'number' || price < 0)) {
    return fail('price must be a non-negative number');
  }
  if (max !== undefined && max !== null && (!Number.isInteger(max) || max <= 0)) {
    return fail('max_order_quantity must be a positive integer');
  }
  if (prep !== undefined && (!Number.isInteger(prep) || prep < 0)) {
    return fail('prep_time_minutes must be a whole number, 0 or more');
  }

  const { data, error } = await supabaseAdmin.from('products').update(body).eq('id', id).select().single();
  if (error) return fail(error.message, 500);
  return NextResponse.json({ data });
}

export async function DELETE(request: NextRequest, { params }: { params: Params }) {
  const admin = requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const { count, error: countError } = await supabaseAdmin
    .from('order_items')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', id);
  if (countError) return fail(countError.message, 500);

  if (count && count > 0) {
    const { data, error } = await supabaseAdmin
      .from('products')
      .update({ is_available: false })
      .eq('id', id)
      .select()
      .single();
    if (error) return fail(error.message, 500);
    return NextResponse.json({
      message: 'Product has order history — marked unavailable instead of deleted',
      data,
    });
  }

  const { error } = await supabaseAdmin.from('products').delete().eq('id', id);
  if (error) return fail(error.message, 500);
  return NextResponse.json({ message: 'Product deleted' });
}