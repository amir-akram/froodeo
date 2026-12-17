import { requireAdmin } from '@/lib/adminAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { NextRequest, NextResponse } from 'next/server';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const categoryId = searchParams.get('category_id');

  let query = supabaseAdmin.from('products').select('*, categories(id, name)');
  if (categoryId) query = query.eq('category_id', categoryId);
  if (searchParams.get('featured') === 'true') query = query.eq('is_featured', true);
  if (searchParams.get('available') !== 'false') query = query.eq('is_available', true);

  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) return fail(error.message, 500);
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const admin = requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const {
    category_id, name, description, price, image_url, rating, is_available,
    is_featured, loyalty_points, max_order_quantity, prep_time_minutes,
  } = await request.json();

  if (!name || price === undefined) return fail('name and price are required');
  if (typeof price !== 'number' || price < 0) return fail('price must be a non-negative number');
  if (max_order_quantity != null && (!Number.isInteger(max_order_quantity) || max_order_quantity <= 0)) {
    return fail('max_order_quantity must be a positive integer');
  }
  if (prep_time_minutes != null && (!Number.isInteger(prep_time_minutes) || prep_time_minutes < 0)) {
    return fail('prep_time_minutes must be a whole number, 0 or more');
  }

  const { data, error } = await supabaseAdmin
    .from('products')
    .insert({
      category_id, name, description, price, image_url, rating, is_available,
      is_featured, loyalty_points,
      max_order_quantity: max_order_quantity ?? null,
      prep_time_minutes: prep_time_minutes ?? 15,
    })
    .select()
    .single();
  if (error) return fail(error.message, 500);
  return NextResponse.json({ data }, { status: 201 });
}