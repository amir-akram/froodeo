'use client';

import { ProductCard } from "@/components/ui/product-card";
import { useProducts } from "@/hooks/useProducts";

const GRID = "grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4";
const STATE = "rounded-3xl bg-white px-6 py-12 text-center text-sm";

export default function MenuPage() {
  const { data: products, isLoading, error } = useProducts({
    available: false,
  });

  return (
    <div className="flex min-h-screen flex-col bg-black">
      {/* pt-[72px] = 64px navbar + 8px gap */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pb-6 pt-8 md:px-6">
        <h1 className="sr-only">Our Menu</h1>

        {isLoading && (
          <div className={GRID} aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="animate-pulse overflow-hidden rounded-3xl bg-zinc-900 motion-reduce:animate-none">
                <div className="aspect-square bg-zinc-800" />
                <div className="flex h-10 items-center justify-between px-3">
                  <div className="h-2 w-1/2 rounded-full bg-zinc-800" />
                  <div className="h-2 w-8 rounded-full bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && error && (
          <div className={`${STATE} text-red-600`} role="alert">
            Failed to load menu. Please try again.
          </div>
        )}

        {!isLoading && !error && !products?.length && (
          <div className={`${STATE} text-black/60`}>No items on the menu yet.</div>
        )}

        {!isLoading && !error && !!products?.length && (
          <div className={GRID}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
