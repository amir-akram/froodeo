'use client';

import { useCart } from '@/lib/cart-context';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function CartBar() {
  const { totalItems, subtotal } = useCart();
  const path = usePathname();
  if (!totalItems || /^\/(checkout|product|order)/.test(path)) return null;

  return (
    <>
      <div className="h-24 bg-black" />
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Link href="/checkout" className="mx-auto flex h-12 max-w-2xl items-center justify-between rounded-full bg-orange-500 px-6 text-sm font-semibold text-white shadow-lg transition active:scale-[0.97]">
          <span>{totalItems} item{totalItems > 1 ? 's' : ''} · ₹{subtotal}</span>
          <span>View cart →</span>
        </Link>
      </div>
    </>
  );
}
