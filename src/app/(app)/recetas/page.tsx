"use client";

import Link from "next/link";
import { SearchField } from "@/components/search-field";
import { RecipeFavorite } from "@/components/recipe-favorite";
import { useUiStore } from "@/lib/ui-store";
import { recipeMatches } from "@/lib/search";
import { useSearchParams } from "next/navigation";
import { AppDataFallback } from "@/components/app-data";
import { useAppStore } from "@/lib/app-store";
import { FlashToast } from "@/components/flash-toast";
import { MealIcon, PlusIcon } from "@/components/icons";
import { Suspense, ViewTransition } from "react";
import { PageTransition } from "@/components/page-transition";
import { GridSkeleton } from "@/components/skeletons";
import { isMealId, MEALS, mealOf, mealsText } from "@/lib/meals";

function RecipesContent() {
  const params = useSearchParams();
  const data = useAppStore((state) => state.data);
  const ready = useAppStore((state) => state.ready);
  const query = useUiStore((state) => state.views["/recetas"]?.query ?? "");
  const savedFilter = useUiStore((state) => state.views["/recetas"]?.filter);
  const favorites = useUiStore((state) => state.favorites);
  const savedFavoritesOnly = useUiStore((state) => state.views["/recetas"]?.favoritesOnly ?? false);
  if (!data || !ready.includes("core")) return <AppDataFallback><GridSkeleton /></AppDataFallback>;

  const meal = params.get("comida") ?? savedFilter;
  const filter = isMealId(meal) ? meal : null;
  const { recipes } = data;
  const plan = data.plans[data.weeks[0]];
  const uses = new Map<number, number>();
  for (const s of Object.values(plan)) uses.set(s.recipeId, (uses.get(s.recipeId) ?? 0) + 1);
  const onlyFavorites = params.has("favoritas") ? params.get("favoritas") === "1" : savedFavoritesOnly;
  const visible = recipes.filter((r) => (!filter || r.meals.includes(filter))
    && recipeMatches(r, query) && (!onlyFavorites || favorites.includes(r.id)));

  return (
    <>
      <FlashToast message={params.get("eliminada") ? "Receta eliminada" : null} />
      <div className="flex items-end justify-between gap-2 px-1 pt-2">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-extrabold leading-none tracking-tight">Recetas</h1>
          <span className="text-muted">{visible.length === 1 ? "1 receta" : `${visible.length} recetas`}</span>
        </div>
        <Link
          href="/recetas/nueva"
          className="pressable flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-ink pl-3 pr-4 text-sm font-extrabold text-white shadow-lift"
        >
          <PlusIcon className="size-[18px]" strokeWidth={2.4} />
          Nueva receta
        </Link>
      </div>

      <nav aria-label="Filtrar por comida" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1.5 pt-0.5">
        {[{ id: null, name: "Todas", bg: "#1A1A1A", fg: "#FFFFFF" }, ...MEALS].map((f) => {
          const on = f.id === filter;
          return (
            <button
              key={f.name}
              type="button"
              onClick={() => {
                useUiStore.getState().setView("/recetas", { filter: f.id ?? "all" });
                const next = new URLSearchParams(params.toString());
                if (f.id) next.set("comida", f.id); else next.delete("comida");
                window.history.replaceState(null, "", `/recetas?${next}`);
              }}
              aria-pressed={on}
              className={`pressable flex h-11 shrink-0 items-center rounded-full px-[18px] text-sm font-semibold ${on ? "" : "glass"}`}
              style={on ? { background: f.bg, color: f.fg, border: `1px solid ${f.id ? f.fg : "#1A1A1A"}` } : undefined}
            >
              {f.name}
            </button>
          );
        })}
      </nav>

      <SearchField label="Buscar receta o ingrediente" value={query}
        onChange={(query) => useUiStore.getState().setView("/recetas", { query })} />
      <button type="button" aria-pressed={onlyFavorites}
        onClick={() => {
          useUiStore.getState().setView("/recetas", { favoritesOnly: !onlyFavorites });
          const next = new URLSearchParams(params.toString());
          if (onlyFavorites) next.delete("favoritas"); else next.set("favoritas", "1");
          window.history.replaceState(null, "", `/recetas?${next}`);
        }}
        className={`h-11 self-start rounded-full px-4 text-sm font-bold ${onlyFavorites ? "bg-ink text-white" : "glass"}`}>
        Mis favoritas
      </button>

      {visible.length === 0 ? (
        <p className="glass rounded-[24px] p-6 text-center text-muted">No hay recetas que coincidan con la búsqueda y los filtros.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {visible.map((r) => {
            const showMeal = filter ?? r.meals[0] ?? "almuerzo";
            const m = mealOf(showMeal);
            const n = uses.get(r.id) ?? 0;
            return (
              <div key={r.id} className="relative">
              <div className="absolute left-3 top-3 z-10"><RecipeFavorite id={r.id} name={r.name} /></div>
              <Link
                href={`/recetas/${r.id}`}
                aria-label={`${r.name}, ${mealsText(r.meals)}`}
                className="glass pressable flex h-full min-w-0 flex-col gap-2.5 rounded-[24px] p-2 pb-3.5"
              >
                <ViewTransition name={`recipe-art-${r.id}`} share="morph">
                  <span
                    className="relative flex h-[104px] items-center justify-center rounded-[18px]"
                    style={{ background: m.bg, color: m.fg }}
                  >
                    <MealIcon meal={showMeal} className="size-10" strokeWidth={1.4} />
                    <span className="absolute right-2 top-2 rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-bold text-ink">
                      {n === 0 ? "Sin usar" : `×${n}`}
                    </span>
                  </span>
                </ViewTransition>
                <span className="flex min-w-0 flex-col gap-0.5 px-1.5">
                  <span className="text-sm font-bold leading-tight">{r.name}</span>
                  <span className="text-xs text-muted">
                    {mealsText(r.meals)} · {r.ings.length} ingr.
                  </span>
                </span>
              </Link>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function RecipesPage() {
  return (
    <PageTransition>
      <Suspense fallback={<GridSkeleton />}>
        <RecipesContent />
      </Suspense>
    </PageTransition>
  );
}
