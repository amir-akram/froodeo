import { BestSeller } from "@/components/BestSellers";
import { Category } from "@/components/Category";
import { Hero } from "@/components/Hero";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <Hero/>
      <Category/>
      <BestSeller/>
    </div>
  );
}
