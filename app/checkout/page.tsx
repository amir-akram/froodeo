'use client';

import { CouponModal } from '@/components/CouponModal';
import { ActionButton } from '@/components/ui/action-button';
import { useCouponContext } from '@/context/CouponContext';
import { useValidateCoupon } from '@/hooks/useCoupon';
import { usePublicDeliverySettings } from '@/hooks/useDeliverySettings';
import { useCreateOrder } from '@/hooks/useOrders';
import { useCheckPincode } from '@/hooks/usePincodes';
import { useRazorpayPayment } from '@/hooks/useRazorpayPayment';
import { useCart } from '@/lib/cart-context';
import { ChevronRight, Minus, Plus, Tag } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const CUSTOMER_KEY = 'froodeo_customer';
const PINCODE_KEY = 'froodeo_checked_pincode';

const SECTION = 'border-b border-white/10 py-6';
const TITLE = 'mb-3 text-sm font-semibold';
const INPUT =
  'h-12 w-full rounded-[16px] bg-zinc-900 px-3 text-base outline-none placeholder:text-white/40 focus:ring-1 focus:ring-orange-500';
const STEP = 'grid h-10 w-10 place-items-center';
// Concentric radius: inner = outer - inset
const FOOTER_RADIUS =
  '[--r:24px] [--pad:8px] [--inner:max(0px,calc(var(--r)-var(--pad)))] rounded-t-[var(--r)]';

type Quote = { serviceable: boolean; area_name: string | null; delivery_charge_override: number | null };

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, updateQuantity, clearCart, hydrated } = useCart();
  const { appliedCoupon, setAppliedCoupon, clearCoupon } = useCouponContext();
  const createOrder = useCreateOrder();
  const validateCoupon = useValidateCoupon();
  const { mutateAsync: checkPin, isPending: checking } = useCheckPincode();
  const { initializePayment, error: paymentError } = useRazorpayPayment();
  const { data: settings } = usePublicDeliverySettings();

  const [form, setForm] = useState({ phone: '', name: '', pincode: '', address: '' });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [method, setMethod] = useState<'online' | 'cod'>('online');
  const [couponOpen, setCouponOpen] = useState(false);
  const [needInvoice, setNeedInvoice] = useState(false);
  const [gst, setGst] = useState('');
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState(false);
  const [placing, setPlacing] = useState(false);
  const keyRef = useRef(crypto.randomUUID());
  const lastSubtotal = useRef(0);

  const set = (field: keyof typeof form, value: string) => setForm((f) => ({ ...f, [field]: value }));

  // Prefill from this device only
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? '{}');
      const pincode = localStorage.getItem(PINCODE_KEY) ?? '';
      setForm((f) => ({ ...f, pincode, ...saved }));
    } catch {}
  }, []);

  useEffect(() => {
    setQuote(null);
    if (form.pincode.length !== 6) return;
    let stale = false;
    checkPin(form.pincode)
      .then((q) => !stale && setQuote(q))
      .catch(() => !stale && setError('Could not check pincode. Please re-enter it.'));
    return () => { stale = true; };
  }, [form.pincode, checkPin]);

  // A coupon amount is only valid for the subtotal it was checked against
  useEffect(() => {
    if (lastSubtotal.current && lastSubtotal.current !== subtotal) clearCoupon();
    lastSubtotal.current = subtotal;
  }, [subtotal, clearCoupon]);

  const freeAbove = settings?.free_delivery_threshold ?? 0;
  const delivery = !settings || settings.is_delivery_free || subtotal >= freeAbove
    ? 0
    : quote?.delivery_charge_override ?? settings.delivery_charge;
  const discount = appliedCoupon?.discountAmount ?? 0;
  const tax = Math.round(Math.max(0, subtotal - discount) * (settings?.tax_percent ?? 5)) / 100;
  const total = Math.max(0, subtotal + delivery + tax - discount);
  const phoneOk = /^[6-9]\d{9}$/.test(form.phone);
  const canDeliver = quote?.serviceable === true;

  const buttonLabel = canDeliver
    ? `${method === 'cod' ? 'Place order' : 'Pay'} · ₹${total.toFixed(2)}`
    : checking
      ? 'Checking pincode…'
      : quote
        ? "We don't deliver to this pincode"
        : 'Enter pincode to continue';

  const applyCode = async (code: string) => {
    try {
      const r = await validateCoupon.mutateAsync({ code, subtotal, phone: form.phone });
      setAppliedCoupon({ code: r.coupon.code, discountAmount: r.discountAmount });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid coupon');
    }
    setCouponOpen(false);
  };

  const placeOrder = async () => {
    const problem = !phoneOk ? 'Enter a valid 10-digit phone number'
      : !form.name.trim() ? 'Enter your name'
      : !quote?.serviceable ? 'Enter a pincode we deliver to'
      : !form.address.trim() ? 'Enter your address' : '';
    setError(problem);
    if (problem) throw new Error(problem);
    setPlacing(true);
    try {
      const { data: order } = await createOrder.mutateAsync({
        customer_name: form.name.trim(),
        customer_phone: form.phone,
        items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
        delivery_address: form.address.trim(),
        delivery_pincode: form.pincode,
        payment_method: method,
        coupon_code: appliedCoupon?.code,
        idempotency_key: keyRef.current,
        need_invoice: needInvoice,
        gst_number: needInvoice ? gst.trim() : undefined,
      });
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify(form));
      const finish = (url: string) => {
        setPlaced(true);
        clearCart();
        clearCoupon();
        router.replace(url);
      };
      if (method === 'online') {
        try {
          await initializePayment({ orderId: order.id, userPhone: form.phone, userName: form.name });
        } catch (err) {
          finish(`/orders/${order.id}/pay`);
          throw err;
        }
      }
      finish(`/order-confirmation/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to place order');
      throw err;
    } finally {
      setPlacing(false);
    }
  };

  if (!hydrated || placed) return <div className="min-h-screen bg-black" />;

  if (!items.length) {
    return (
      <div className="min-h-screen bg-black px-3 pt-24 text-center text-white">
        <p className="mb-3 text-sm text-white/60">Your cart is empty.</p>
        <Link href="/menu" className="inline-block rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold">
          Browse menu
        </Link>
      </div>
    );
  }

  const bill: [string, number][] = [
    ['Item total', subtotal],
    ['Delivery fee', delivery],
    ['Discount', -discount],
    ['Tax', tax],
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-2xl px-3 pb-48">
        <section className={`${SECTION} space-y-3`}>
          {items.map((i) => (
            <div key={i.product_id} className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1 truncate">{i.name}</span>
              <div className="flex items-center rounded-[16px] border border-orange-500/40 text-orange-500">
                <button type="button" aria-label="Decrease" className={STEP} onClick={() => updateQuantity(i.product_id, i.quantity - 1)}>
                  <Minus size={16} />
                </button>
                <span className="w-4 text-center font-semibold tabular-nums">{i.quantity}</span>
                <button type="button" aria-label="Increase" className={STEP} onClick={() => updateQuantity(i.product_id, i.quantity + 1)}>
                  <Plus size={16} />
                </button>
              </div>
              <span className="w-16 text-right tabular-nums">₹{i.price * i.quantity}</span>
            </div>
          ))}
          <Link href="/menu" className="inline-block text-xs font-medium text-orange-500">
            + Add more items
          </Link>
        </section>

        <section className={SECTION}>
          <button
            type="button"
            className="flex w-full items-center gap-3 text-left text-sm font-medium disabled:text-white/40"
            disabled={!appliedCoupon && !phoneOk}
            onClick={() => (appliedCoupon ? clearCoupon() : setCouponOpen(true))}
          >
            <Tag size={16} className="shrink-0 text-orange-500" />
            <span className="flex-1">
              {appliedCoupon
                ? `${appliedCoupon.code} applied`
                : phoneOk
                  ? 'View coupons'
                  : 'Enter phone number to use coupons'}
            </span>
            {appliedCoupon ? <span className="text-xs text-red-400">Remove</span> : <ChevronRight size={16} />}
          </button>
        </section>

        <section className={`${SECTION} space-y-2`}>
          <h2 className={TITLE}>Delivery details</h2>
          <input
            className={INPUT}
            type="tel"
            autoComplete="tel-national"
            placeholder="Phone number"
            value={form.phone}
            onChange={(e) => {
              let d = e.target.value.replace(/\D/g, '');
              if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
              set('phone', d.slice(0, 10));
            }}
          />
          <input className={INPUT} autoComplete="name" placeholder="Name" value={form.name} onChange={(e) => set('name', e.target.value)} />
          <input
            className={INPUT}
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="Pincode"
            value={form.pincode}
            onChange={(e) => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <textarea
            className={`${INPUT} h-24 py-3`}
            autoComplete="street-address"
            placeholder="House, street, landmark"
            value={form.address}
            onChange={(e) => set('address', e.target.value)}
          />
        </section>

        <section className="space-y-2 py-6 text-sm">
          <h2 className={TITLE}>Bill summary</h2>
          {bill
            .filter(([, value]) => value !== 0)
            .map(([label, value]) => (
              <div key={label} className="flex justify-between text-white/60">
                <span>{label}</span>
                <span className="tabular-nums">₹{value.toFixed(2)}</span>
              </div>
            ))}
          <div className="flex justify-between border-t border-dashed border-white/20 pt-3 font-semibold">
            <span>To pay</span>
            <span className="tabular-nums">₹{total.toFixed(2)}</span>
          </div>
          {delivery > 0 && freeAbove > subtotal && (
            <p className="text-xs text-orange-400">Add ₹{freeAbove - subtotal} more for free delivery</p>
          )}
          <label className="flex items-center gap-2 pt-3 text-white/60">
            <input type="checkbox" className="accent-orange-500" checked={needInvoice} onChange={(e) => setNeedInvoice(e.target.checked)} />
            I need an invoice
          </label>
          {needInvoice && (
            <input className={INPUT} placeholder="GSTIN (optional)" value={gst} onChange={(e) => setGst(e.target.value.toUpperCase())} />
          )}
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0">
        <div className={`mx-auto max-w-2xl space-y-2 bg-zinc-900 p-[var(--pad)] pb-[max(var(--pad),env(safe-area-inset-bottom))] ${FOOTER_RADIUS}`}>
          {(error || paymentError) && (
            <p role="alert" className="px-2 text-center text-xs text-red-400">{error || paymentError}</p>
          )}
          <div className="grid grid-cols-2 gap-1 rounded-[var(--inner)] bg-black p-1">
            {([['online', 'UPI / Card'], ['cod', 'Cash on delivery']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={method === value}
                onClick={() => setMethod(value)}
                className={`h-10 rounded-[calc(var(--inner)-4px)] text-xs font-semibold transition-colors duration-300 ${
                  method === value ? 'bg-white text-black' : 'text-white/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <ActionButton
            className="h-12 w-full rounded-[var(--inner)]"
            onAction={placeOrder}
            disabled={!canDeliver || placing}
            idleLabel={buttonLabel}
            loadingLabel="Please wait…"
            successTitle="Order placed"
            errorTitle="Couldn't place order"
          />
        </div>
      </div>

      <CouponModal
        open={couponOpen}
        onOpenChange={setCouponOpen}
        subtotal={subtotal}
        onSelectCode={applyCode}
        applying={validateCoupon.isPending}
      />
    </div>
  );
}
