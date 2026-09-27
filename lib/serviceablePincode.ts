import { supabaseAdmin } from './supabaseAdmin';

export async function isPincodeServiceable(pincode: string): Promise<{
    serviceable: boolean;
    area_name: string | null;
    distance_km: number | null;
    delivery_charge_override: number | null;
}> {
    const { data } = await supabaseAdmin
        .from('serviceable_pincodes')
        .select('area_name, distance_km, delivery_charge_override')
        .eq('pincode', pincode.trim())
        .eq('is_active', true)
        .maybeSingle();

    return {
        serviceable: !!data,
        area_name: data?.area_name ?? null,
        distance_km: data?.distance_km ?? null,
        delivery_charge_override: data?.delivery_charge_override ?? null,
    };
}