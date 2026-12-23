'use client';

import { Product } from '@/app/api/types';
import { ActionButton } from '@/components/ui/action-button';
import { useCart } from '@/lib/cart-context';
import { simulateDelay } from '@/lib/simulate-display';
import { Minus, Plus, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

interface ProductCardProps {
  product: Product;
}

const STEP_BUTTON =
  'h-6 w-6 rounded-full border-0 bg-transparent text-orange-500 shadow-none transition-colors duration-300 hover:bg-orange-50 hover:text-orange-600';

export function ProductCard({ product }: ProductCardProps) {
  const { items, addItem, updateQuantity } = useCart();
  const cartItem = items.find((i) => i.product_id === product.id);
  const soldOut = !product.is_available;

  // 4:5 card split 4fr/1fr = square image (80%) + details (20%)
  const cardInner = (
    <div
      className={`isolate flex flex-col overflow-hidden rounded-3xl bg-white ${
        soldOut ? 'cursor-not-allowed opacity-60 grayscale-[30%]' : ''
      }`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-zinc-100">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt=""
            fill
            className={`object-cover ${
              soldOut
                ? ''
                : 'transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100'
            }`}
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-black/40">
            No image
          </div>
        )}

        {product.rating > 0 && (
          <div className="absolute left-2 top-2 flex h-6 items-center gap-1 rounded-full bg-white/90 px-2 text-xs font-medium text-black backdrop-blur-sm">
            <Star size={12} className="fill-orange-500 text-orange-500" />
            <span>{product.rating.toFixed(1)}</span>
          </div>
        )}

        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="text-xs font-semibold text-white">Sold Out</span>
          </div>
        )}
      </div>

      <div className="flex h-12 items-center justify-between gap-2 px-3">
        <h3 className="min-w-0 flex-1 truncate text-xs font-medium leading-4 text-black">
          {product.name}
        </h3>
        <span className="shrink-0 text-sm font-bold leading-4 text-black">
          ₹{product.price}
        </span>
      </div>
    </div>
  );

  // Sold-out products get no Link, so there is no way to reach the PDP.
  if (soldOut) {
    return <div>{cardInner}</div>;
  }

  return (
    <div className="group relative">
      <Link
        href={`/product/${product.id}`}
        className="block rounded-3xl transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-4 focus-visible:ring-offset-black active:scale-[0.97] motion-reduce:transition-none"
      >
        {cardInner}
      </Link>

      {/* Covers the square image. Controls are siblings of the Link, not nested in it. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
        <div className="pointer-events-auto absolute bottom-2 right-2">
          {cartItem ? (
            <div className="flex h-8 items-center gap-1 rounded-full bg-white p-1 shadow-md">
              <ActionButton
                size="icon"
                variant="outline"
                idleLabel={<Minus size={12} />}
                toastVariant={cartItem.quantity <= 1 ? 'error' : 'success'}
                successTitle={cartItem.quantity <= 1 ? 'Removed from cart' : 'Updated quantity'}
                successDescription={cartItem.quantity <= 1 ? product.name : undefined}
                className={STEP_BUTTON}
                onAction={async () => {
                  await simulateDelay();
                  updateQuantity(product.id, cartItem.quantity - 1);
                }}
              />
              <span className="min-w-4 text-center text-xs font-semibold tabular-nums text-black">
                {cartItem.quantity}
              </span>
              <ActionButton
                size="icon"
                variant="outline"
                idleLabel={<Plus size={12} />}
                successTitle="Updated quantity"
                className={STEP_BUTTON}
                onAction={async () => {
                  await simulateDelay();
                  updateQuantity(product.id, cartItem.quantity + 1);
                }}
              />
            </div>
          ) : (
            <ActionButton
              size="icon"
              idleLabel={<Plus size={16} />}
              successTitle="Added to cart"
              successDescription={product.name}
              className="h-8 w-8 rounded-full bg-orange-500 text-white shadow-md transition-colors duration-300 hover:bg-orange-600"
              onAction={async () => {
                await simulateDelay();
                addItem({
                  product_id: product.id,
                  name: product.name,
                  price: product.price,
                  image_url: product.image_url,
                });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
