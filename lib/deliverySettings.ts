import { supabaseAdmin } from '@/lib/supabaseAdmin';

export interface DeliverySettings {
  is_delivery_free: boolean;
  delivery_charge: number;
  free_delivery_threshold: number;
  tax_percent: number;
  min_lead_days: number;
  delivery_minutes: number;
  is_accepting_orders: boolean;
}

export async function getDeliverySettings(): Promise<DeliverySettings> {
  const { data } = await supabaseAdmin.from('delivery_settings').select('*').eq('id', 1).single();
  return (
    data ?? {
      is_delivery_free: false,
      delivery_charge: 40,
      free_delivery_threshold: 500,
      tax_percent: 5,
      min_lead_days: 1,
      delivery_minutes: 15,
      is_accepting_orders: true,
    }
  );
}

export function computeDeliveryCharge(subtotal: number, settings: DeliverySettings) {
  if (settings.is_delivery_free) return 0;
  if (subtotal >= settings.free_delivery_threshold) return 0;
  return settings.delivery_charge;
}

export function computeTax(taxableAmount: number, settings: DeliverySettings) {
  return Math.round(taxableAmount * (settings.tax_percent / 100) * 100) / 100;
}

export async function computeDeliveryChargeForPincode(
  subtotal: number,
  settings: DeliverySettings,
  pincode: string
) {
  if (settings.is_delivery_free) return 0;
  if (subtotal >= settings.free_delivery_threshold) return 0;

  const { data } = await supabaseAdmin
    .from('serviceable_pincodes')
    .select('delivery_charge_override')
    .eq('pincode', pincode.trim())
    .eq('is_active', true)
    .maybeSingle();

  return data?.delivery_charge_override ?? settings.delivery_charge;
}