'use client';

import { useCategories } from "@/hooks/useCategories";
import Image from "next/image";
import Link from "next/link";

const SECTION = "w-full bg-black px-3 py-6 md:px-6";
const GRID = "grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3";
// 4:5 tile split 4fr/1fr = square image (80%) + name (20%)
const TILE = "grid aspect-[4/5] grid-rows-[4fr_1fr] overflow-hidden rounded-3xl";

export const Category = () => {
  const { data: categories, isLoading, error } = useCategories();

  if (isLoading) {
    return (
      <section className={SECTION} aria-busy="true">
        <div className="mb-3 flex h-8 items-center">
          <h2 className="text-xl font-semibold tracking-tight text-white md:text-2xl">
            Shop by Category
          </h2>
        </div>
        <div className={GRID}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`${TILE} animate-pulse bg-zinc-900 motion-reduce:animate-none`}>
              <div className="bg-zinc-800" />
              <div className="flex items-center justify-center">
                <div className="h-2 w-12 rounded-full bg-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error || !categories || categories.length === 0) return null;

  return (
    <section className={SECTION}>
      <div className="mb-3 flex h-8 items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight text-white md:text-2xl">
          Shop by Category
        </h2>
        <Link
          href="/menu"
          className="rounded-full px-3 py-2 text-xs font-medium text-orange-500 transition-colors duration-300 hover:bg-orange-500/10 hover:text-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 md:text-sm"
        >
          View All
        </Link>
      </div>

      <div className={GRID}>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/category/${cat.id}`}
            className="group block rounded-3xl transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-4 focus-visible:ring-offset-black active:scale-[0.97] motion-reduce:transition-none"
          >
            <div className={`${TILE} isolate bg-white`}>
              <div className="relative min-h-0 overflow-hidden bg-zinc-100">
                {cat.image_url && (
                  <Image
                    src={cat.image_url}
                    alt=""
                    fill
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    sizes="(max-width: 767px) 33vw, 16vw"
                  />
                )}
              </div>
              <div className="flex min-h-0 min-w-0 items-center justify-center px-2">
                <span className="truncate text-xs font-semibold text-black md:text-sm">
                  {cat.name}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};
