import { awardLoyaltyPoints } from '@/lib/loyalty';
import { completeReferralIfEligible } from '@/lib/referrel';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

// Safe to call twice: only the call that moves pending -> confirmed gives rewards
export async function confirmOrder(orderId: string) {
    const { data, error } = await supabaseAdmin
        .from('orders')
        .update({ status: 'confirmed' })
        .eq('id', orderId)
        .eq('status', 'pending')
        .select('user_id')
        .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return;

    await awardLoyaltyPoints(orderId);
    if (data.user_id) await completeReferralIfEligible(data.user_id);
}