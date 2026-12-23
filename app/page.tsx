import { BestSeller } from "@/components/BestSellers";
import { Category } from "@/components/Category";
import { Hero } from "@/components/Hero";
import { HeroA } from "@/components/HeroA";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <HeroA/>
      <Category/>
      <BestSeller/>
    </div>
  );
}
