import { requireAdmin } from '@/lib/adminAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
    const admin = requireAdmin(request);
    if (admin instanceof NextResponse) return admin;

    const { data, error } = await supabaseAdmin.from('invoice_settings').select('*').eq('id', 1).single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
}

export async function PUT(request: NextRequest) {
    const admin = requireAdmin(request);
    if (admin instanceof NextResponse) return admin;

    const body = await request.json();
    delete body.id;
    delete body.next_invoice_seq; // sequence is server-managed, never client-settable

    const { data, error } = await supabaseAdmin
        .from('invoice_settings')
        .update({ ...body, updated_at: new Date().toISOString() })
        .eq('id', 1)
        .select()
        .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
}