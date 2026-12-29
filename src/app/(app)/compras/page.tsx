"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppDataFallback } from "@/components/app-data";
import { PageTransition } from "@/components/page-transition";
import { ListSkeleton } from "@/components/skeletons";
import { shoppingListFor } from "@/lib/app-data";
import { useAppStore } from "@/lib/app-store";
import { useUiStore } from "@/lib/ui-store";
import { dow, rangeText, todayISO } from "@/lib/dates";
import { ShoppingView } from "./shopping-view";

function ShoppingContent() {
  const params = useSearchParams();
  const data = useAppStore((state) => state.data);
  const ready = useAppStore((state) => state.ready);
  const savedWeek = useUiStore((state) => state.views["/compras"]?.week);
  if (!data || !ready.includes("core") || !ready.includes("shopping")) return <AppDataFallback scopes={["core", "shopping"]}><ListSkeleton /></AppDataFallback>;

  const today = todayISO(new Date(), data.timeZone);
  const week = params.get("w");
  const offset = week === "1" ? 1 : week === "0" ? 0 : savedWeek ?? (dow(today) >= 4 ? 1 : 0);
  const weekStart = data.weeks[offset];

  return (
    <ShoppingView
      key={weekStart}
      offset={offset}
      weekStart={weekStart}
      ranges={data.weeks.map(rangeText)}
      list={shoppingListFor(data, weekStart)}
      sectionOrder={data.shopping.order}
    />
  );
}

export default function ShoppingPage() {
  return (
    <PageTransition>
      <Suspense fallback={<ListSkeleton />}>
        <ShoppingContent />
      </Suspense>
    </PageTransition>
  );
}
