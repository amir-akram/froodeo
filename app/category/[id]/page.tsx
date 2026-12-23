'use client';

import { ProductCard } from "@/components/ui/product-card";
import { useCategory } from "@/hooks/useCategories";
import { useProducts } from "@/hooks/useProducts";
import { useParams } from "next/navigation";

const GRID = "grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4";
const STATE = "rounded-3xl bg-zinc-900 px-6 py-12 text-center text-sm ring-1 ring-inset ring-white/10";

export default function CategoryPage() {
  const { id } = useParams<{ id: string }>();
  const { data: category } = useCategory(id);
  const { data: products, isLoading, error } = useProducts({ category_id: id, available: false });

  return (
    <div className="flex min-h-screen flex-col bg-black">
      {/* pt-[72px] = 64px navbar + 8px gap */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pb-6 pt-8 md:px-6">
        <div className="mb-3 flex h-8 items-center px-1">
          {category ? (
            <h1 className="truncate text-xl font-semibold tracking-tight text-white md:text-2xl">
              {category.name}
            </h1>
          ) : (
            <div className="h-6 w-32 animate-pulse rounded-full bg-zinc-900 motion-reduce:animate-none" />
          )}
        </div>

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
          <div className={`${STATE} text-red-400`} role="alert">
            Failed to load products. Please try again.
          </div>
        )}

        {!isLoading && !error && !products?.length && (
          <div className={`${STATE} text-white/60`}>No items in this category yet.</div>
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
