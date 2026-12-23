'use client';

import { usePublicDeliverySettings } from "@/hooks/useDeliverySettings";
import { ArrowRight, MapPin } from "lucide-react";
import { Rozha_One } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

const display = Rozha_One({ subsets: ["latin"], weight: "400" });

export const HeroA = () => {
  const { data: delivery } = usePublicDeliverySettings();

  const deliveryNote = !delivery
    ? null
    : delivery.is_delivery_free
      ? "Free delivery"
      : `Free delivery above ₹${delivery.free_delivery_threshold}`;

  return (
    <section className="w-full bg-black px-3 md:px-6">
      <div className="mx-auto grid max-w-6xl justify-items-center overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_50%_50%,#fb923c_0%,#c2410c_40%,#431407_100%)] p-3 text-center md:grid-cols-[2fr_3fr] md:gap-x-6 md:bg-[radial-gradient(circle_at_70%_50%,#fb923c_0%,#c2410c_35%,#431407_90%)] md:p-12 md:text-left">
        <div className="pt-3 md:col-start-1 md:row-start-1 md:self-end md:justify-self-start">
          <p className="flex items-center justify-center gap-1 text-xs font-medium text-white/80 md:justify-start">
            <MapPin size={12} />
            Delivering in Lucknow
          </p>
          <h1 className={`${display.className} mt-3 text-[clamp(48px,15vw,72px)] leading-none text-white md:text-[clamp(64px,8vw,96px)]`}>
            Lucknowi Biryani
          </h1>
        </div>

        <Image
          src="/family-cutout.png"
          alt="Froodeo bucket of chicken biryani"
          width={1025}
          height={881}
          priority
          sizes="(max-width: 767px) 100vw, 640px"
          className="h-auto w-full max-w-[440px] drop-shadow-[0_24px_24px_rgba(0,0,0,0.5)] md:col-start-2 md:row-span-2 md:row-start-1 md:max-w-none md:self-center"
        />

        <div className="mt-3 w-full md:col-start-1 md:row-start-2 md:mt-6 md:self-start">
          <Link
            href="/menu"
            className="group flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-white px-6 text-sm font-semibold text-black transition duration-300 ease-out hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black active:scale-[0.97] motion-reduce:transition-none md:w-fit"
          >
            Order now
            <ArrowRight
              size={16}
              className="transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
            />
          </Link>
          {/* Fixed height so nothing jumps when settings load */}
          <p className="mt-2 h-4 text-xs text-white/70">{deliveryNote}</p>
        </div>
      </div>
    </section>
  );
};
