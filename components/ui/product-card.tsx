'use client';

import { Product } from '@/app/api/types';
import { ActionButton } from '@/components/ui/action-button';
import { useCart } from '@/lib/cart-context';
import { simulateDelay } from '@/lib/simulate-display';
import { Minus, Plus, ShoppingCart, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface ProductCardProps {
  product: Product;
}

const DELAY = 800;
// Concentric radius: inner = outer - inset, never below 0
const CARD_RADIUS =
  '[--r:24px] [--pad:8px] [--inner:max(0px,calc(var(--r)-var(--pad)))] rounded-[var(--r)]';
const STEP = 'grid h-10 w-10 place-items-center disabled:opacity-30';
const BUTTON =
  'h-10 min-w-0 whitespace-nowrap rounded-[var(--inner)] text-xs font-semibold tabular-nums';

export function ProductCard({ product }: ProductCardProps) {
  const router = useRouter();
  const { items, addItem, updateQuantity } = useCart();
  const quantity = items.find((i) => i.product_id === product.id)?.quantity ?? 0;
  const stock = product.stock_quantity;
  const soldOut = !product.is_available || (stock !== null && stock <= 0);
  const atLimit = stock !== null && quantity >= stock;

  const add = () =>
    addItem({
      product_id: product.id,
      name: product.name,
      price: product.price,
      image_url: product.image_url,
    });

  const buyNow = async () => {
    await simulateDelay(DELAY);
    if (!quantity) add(); // already in cart: don't add a second one
    router.push('/checkout');
  };

  const addToCart = async () => {
    await simulateDelay(DELAY);
    add(); // addItem already increments an existing item
  };

  const details = (
    <>
      <div className="relative aspect-square w-full overflow-hidden bg-zinc-100">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt=""
            fill
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none"
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-black/40">
            No image
          </div>
        )}

        {product.rating > 0 && (
          <div className="absolute left-2 top-2 flex h-6 items-center gap-1 rounded-full bg-white/90 px-2 text-xs font-medium text-black">
            <Star size={12} className="fill-orange-500 text-orange-500" />
            {product.rating.toFixed(1)}
          </div>
        )}
      </div>

      <h3 className="truncate px-3 pt-2 text-center text-sm font-medium leading-6 text-black">
        {product.name}
      </h3>
    </>
  );

  return (
    <div
      className={`group relative flex flex-col overflow-hidden bg-white ${CARD_RADIUS} ${
        soldOut ? 'opacity-60 grayscale-[30%]' : ''
      }`}
    >
      {soldOut ? (
        <div>{details}</div>
      ) : (
        <Link href={`/product/${product.id}`} className="block">
          {details}
        </Link>
      )}

      {/* Quantity control appears once the item is in the cart */}
      {!soldOut && quantity > 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-square items-end justify-end p-[var(--pad)]">
          <div className="pointer-events-auto flex h-10 items-center rounded-[var(--inner)] bg-white text-black shadow-md">
            <button
              type="button"
              aria-label="Decrease quantity"
              className={STEP}
              onClick={() => updateQuantity(product.id, quantity - 1)}
            >
              <Minus size={16} />
            </button>
            <span className="w-4 text-center text-xs font-semibold tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              className={STEP}
              disabled={atLimit}
              onClick={() => updateQuantity(product.id, quantity + 1)}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="p-[var(--pad)]">
        {soldOut ? (
          <button type="button" disabled className={`${BUTTON} w-full bg-zinc-200 text-black/50`}>
            Sold Out
          </button>
        ) : (
          <div className="grid grid-cols-[13fr_7fr] gap-1">
            <ActionButton
              onAction={buyNow}
              idleLabel={`Buy Now : ₹${product.price * (quantity || 1)}`}
              loadingLabel="Opening…"
              successTitle="Checkout"
              successLabel=""
              className={BUTTON}
            />
            <ActionButton
              variant="outline"
              disabled={atLimit}
              onAction={addToCart}
              idleLabel={
                <>
                  <ShoppingCart size={12} />
                  <span>
                    Add<span className="hidden md:inline"> to cart</span>
                  </span>
                </>
              }
              loadingLabel="…"
              successTitle="Added to cart"
              successDescription={product.name}
              successLabel=""
              className={BUTTON}
            />
          </div>
        )}
      </div>
    </div>
  );
}
