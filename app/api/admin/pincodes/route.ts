// app/api/admin/pincodes/route.ts
import { requireAdmin } from '@/lib/adminAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { NextRequest, NextResponse } from 'next/server';

// GET /api/admin/pincodes
export async function GET(request: NextRequest) {
  const admin = requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { data, error } = await supabaseAdmin
    .from('serviceable_pincodes')
    .select('*')
    .order('pincode', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

// POST /api/admin/pincodes
export async function POST(request: NextRequest) {
  const admin = requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { pincode, area_name, is_active, distance_km, delivery_charge_override } = await request.json();

  if (!/^\d{6}$/.test(pincode || '')) {
    return NextResponse.json({ error: 'pincode must be a 6-digit string' }, { status: 400 });
  }
  if (delivery_charge_override != null && (typeof delivery_charge_override !== 'number' || delivery_charge_override < 0)) {
    return NextResponse.json({ error: 'delivery_charge_override must be a non-negative number' }, { status: 400 });
  }
  if (distance_km != null && (typeof distance_km !== 'number' || distance_km < 0)) {
    return NextResponse.json({ error: 'distance_km must be a non-negative number' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('serviceable_pincodes')
    .insert({
      pincode,
      area_name,
      is_active: is_active ?? true,
      distance_km: distance_km ?? null,
      delivery_charge_override: delivery_charge_override ?? null,
    })
    .select()
    .single();

  if (error) {
    const status = error.code === '23505' ? 409 : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ data }, { status: 201 });
}