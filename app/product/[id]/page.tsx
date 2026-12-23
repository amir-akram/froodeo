'use client';

import { ActionButton } from '@/components/ui/action-button';
import { AnimatedMinus, AnimatedPlus } from '@/components/ui/animted-icons';
import { usePublicDeliverySettings } from '@/hooks/useDeliverySettings';
import { useCheckPincode } from '@/hooks/usePincodes';
import { useProduct } from '@/hooks/useProducts';
import { useCart } from '@/lib/cart-context';
import { simulateDelay } from '@/lib/simulate-display';
import { MapPin, Star } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';

const PINCODE_STORAGE_KEY = 'froodeo_checked_pincode';

const PAGE = 'min-h-screen bg-black text-white';
// pt-[72px] = 64px navbar + 8px gap
const SHELL = 'mx-auto grid w-full max-w-5xl gap-3 px-3 pb-6 pt-8 md:grid-cols-2 md:items-start md:gap-6 md:px-6';
const CARD = 'rounded-3xl bg-zinc-900 p-3 ring-1 ring-inset ring-white/10';
const STEPPER =
  'flex h-10 w-10 items-center justify-center rounded-full transition duration-300 ease-out hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 active:scale-90 disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-none';

interface PincodeQuote {
  serviceable: boolean;
  area_name: string | null;
  delivery_charge_override: number | null;
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: product, isLoading, error } = useProduct(id);
  const { data: deliverySettings } = usePublicDeliverySettings();
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);

  const [pincode, setPincode] = useState('');
  const [pincodeQuote, setPincodeQuote] = useState<PincodeQuote | null>(null);
  const [pincodeError, setPincodeError] = useState<string | null>(null);
  const checkPincode = useCheckPincode();

  useEffect(() => {
    const stored = localStorage.getItem(PINCODE_STORAGE_KEY);
    if (stored) setPincode(stored);
  }, []);

  if (isLoading) {
    return (
      <div className={PAGE} aria-busy="true">
        <div className={SHELL}>
          <div className="aspect-square animate-pulse rounded-3xl bg-zinc-900 motion-reduce:animate-none" />
          <div className="flex animate-pulse flex-col gap-3 motion-reduce:animate-none">
            <div className="h-8 w-2/3 rounded-full bg-zinc-900" />
            <div className="h-6 w-1/4 rounded-full bg-zinc-900" />
            <div className="h-24 rounded-3xl bg-zinc-900" />
            <div className="h-24 rounded-3xl bg-zinc-900" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className={PAGE}>
        <p className="px-6 pt-24 text-center text-sm text-white/60">Couldn&apos;t find that product.</p>
      </div>
    );
  }

  const stockLimit = product.stock_quantity;
  const outOfStock = stockLimit !== null && stockLimit <= 0;
  const lowStock = stockLimit !== null && stockLimit > 0 && stockLimit <= 5;
  const atStockLimit = stockLimit !== null && quantity >= stockLimit;
  const unavailable = !product.is_available || outOfStock;

  const handleCheckPincode = async () => {
    setPincodeError(null);
    if (!/^\d{6}$/.test(pincode.trim())) {
      setPincodeError('Enter a valid 6-digit pincode');
      setPincodeQuote(null);
      return;
    }
    try {
      const result = await checkPincode.mutateAsync(pincode.trim());
      setPincodeQuote(result);
      if (result.serviceable) {
        localStorage.setItem(PINCODE_STORAGE_KEY, pincode.trim());
      } else {
        setPincodeError("Sorry, we don't deliver to this area yet");
      }
    } catch (err) {
      setPincodeQuote(null);
      setPincodeError(err instanceof Error ? err.message : 'Failed to check pincode');
    }
  };

  const canOrder = product.is_available && pincodeQuote?.serviceable === true && !outOfStock;

  // Mirrors computeDeliveryChargeForPincode: pincode override wins over the
  // flat global charge, unless delivery is globally free.
  const resolvedDeliveryCharge = deliverySettings?.is_delivery_free
    ? 0
    : pincodeQuote?.delivery_charge_override ?? deliverySettings?.delivery_charge ?? null;

  const addToCart = async () => {
    await simulateDelay();
    addItem(
      {
        product_id: product.id,
        name: product.name,
        price: product.price,
        image_url: product.image_url,
      },
      quantity
    );
  };

  return (
    <div className={PAGE}>
      <div className={SHELL}>
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-zinc-900 md:sticky">
          {product.image_url && (
            <Image
              src={product.image_url}
              alt={product.name}
              fill
              className="object-cover"
              sizes="(max-width: 767px) 100vw, 512px"
              priority
            />
          )}
          {unavailable && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <span className="text-sm font-semibold">
                {!product.is_available ? 'Currently Unavailable' : 'Out of Stock'}
              </span>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <header className="px-3 py-2">
            <h1 className="text-2xl font-semibold leading-8 tracking-tight">{product.name}</h1>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-2xl font-bold tabular-nums">₹{product.price}</span>
              {product.rating > 0 && (
                <span className="flex h-8 items-center gap-1 rounded-full bg-zinc-900 px-3 text-xs font-medium">
                  <Star size={12} className="fill-orange-500 text-orange-500" />
                  {product.rating.toFixed(1)}
                </span>
              )}
            </div>
            {lowStock && (
              <p className="mt-2 text-xs font-medium text-orange-400">Only {stockLimit} left</p>
            )}
            {product.description && (
              <p className="mt-3 text-sm leading-6 text-white/60">{product.description}</p>
            )}
          </header>

          <div className={`${CARD} flex items-center justify-between gap-3`}>
            <div className="px-2">
              <p className="text-sm font-medium">Quantity</p>
              {atStockLimit && !outOfStock && (
                <p className="text-xs text-white/50">Maximum reached</p>
              )}
            </div>
            <div className="flex items-center gap-1 rounded-full bg-black p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className={STEPPER}
                aria-label="Decrease quantity"
              >
                <AnimatedMinus />
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => (stockLimit !== null ? Math.min(stockLimit, q + 1) : q + 1))}
                disabled={outOfStock || atStockLimit}
                className={STEPPER}
                aria-label="Increase quantity"
              >
                <AnimatedPlus />
              </button>
            </div>
          </div>

          <div className={CARD}>
            <label htmlFor="pincode" className="mb-3 flex items-center gap-2 px-2 text-sm font-medium">
              <MapPin size={16} className="text-orange-500" />
              Check delivery
            </label>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleCheckPincode();
              }}
            >
              <input
                id="pincode"
                inputMode="numeric"
                autoComplete="postal-code"
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setPincodeQuote(null);
                  setPincodeError(null);
                }}
                placeholder="Enter pincode"
                className="h-10 min-w-0 flex-1 rounded-[12px] bg-black px-3 text-base text-white outline-none ring-1 ring-inset ring-white/10 transition-shadow duration-300 placeholder:text-white/40 focus:ring-orange-500 md:text-sm"
              />
              <button
                type="submit"
                disabled={checkPincode.isPending}
                className="h-10 rounded-[12px] bg-white px-6 text-sm font-medium text-black transition duration-300 ease-out hover:bg-zinc-200 active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none"
              >
                {checkPincode.isPending ? 'Checking...' : 'Check'}
              </button>
            </form>

            <div aria-live="polite">
              {pincodeQuote?.serviceable === true && (
                <div className="mt-3 space-y-1 px-2 text-xs duration-300 animate-in fade-in slide-in-from-top-1 motion-reduce:animate-none">
                  <p className="text-green-400">
                    Delivering to {pincodeQuote.area_name ?? 'your area'} ✓
                  </p>
                  <p className="text-white/60">
                    Delivery fee:{' '}
                    {resolvedDeliveryCharge === 0
                      ? 'Free'
                      : resolvedDeliveryCharge != null
                      ? `₹${resolvedDeliveryCharge}`
                      : '—'}
                    {deliverySettings && !deliverySettings.is_delivery_free && (
                      <span className="text-white/40">
                        {' '}(free above ₹{deliverySettings.free_delivery_threshold} order value)
                      </span>
                    )}
                  </p>
                </div>
              )}
              {pincodeError && (
                <p className="mt-3 px-2 text-xs text-red-400 duration-300 animate-in fade-in motion-reduce:animate-none">
                  {pincodeError}
                </p>
              )}
            </div>
          </div>

          {/* Pinned to the bottom on phones */}
          <div className="sticky bottom-0 -mx-3 bg-black/80 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-md md:static md:mx-0 md:bg-transparent md:p-0">
            {!canOrder && !unavailable && pincodeQuote === null && (
              <p className="mb-2 text-center text-xs text-white/50">Check your pincode to enable ordering</p>
            )}
            <div className="flex gap-2">
              <ActionButton
                onAction={addToCart}
                disabled={!canOrder}
                idleLabel="Add to Cart"
                loadingLabel="Adding..."
                successTitle="Added to cart"
                successDescription={`${quantity} × ${product.name}`}
                variant="outline"
                className="h-12 flex-1 rounded-full border-white/20 bg-transparent text-white transition duration-300 hover:bg-white/10 hover:text-white"
              />
              <ActionButton
                onAction={async () => {
                  await addToCart();
                  router.push('/checkout');
                }}
                disabled={!canOrder}
                idleLabel="Buy Now"
                loadingLabel="Adding..."
                successTitle="Added to cart"
                successDescription="Redirecting to checkout..."
                className="h-12 flex-1 rounded-full bg-orange-500 text-white transition duration-300 hover:bg-orange-600"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
