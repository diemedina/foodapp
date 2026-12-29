"use client";

import { useUiStore } from "@/lib/ui-store";
import { StarIcon } from "./icons";

export function RecipeFavorite({ id, name }: { id: number; name: string }) {
  const active = useUiStore((state) => state.favorites.includes(id));
  return (
    <button
      type="button"
      aria-label={active ? `Quitar ${name} de favoritas` : `Guardar ${name} como favorita`}
      aria-pressed={active}
      onClick={() => useUiStore.getState().toggleFavorite(id)}
      className="flex size-11 items-center justify-center rounded-full bg-white/90 text-orange-800"
    >
      <StarIcon className={`size-5 ${active ? "fill-orange" : ""}`} />
    </button>
  );
}
