"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { z } from "zod";

type ViewState = { query?: string; filter?: string; day?: number; week?: number; pantryOpen?: boolean; favoritesOnly?: boolean };
const viewSchema = z.object({
  query: z.string().optional(), filter: z.string().optional(),
  day: z.number().int().min(0).max(6).optional(), week: z.number().int().min(0).max(1).optional(),
  pantryOpen: z.boolean().optional(), favoritesOnly: z.boolean().optional(),
});
const preferencesSchema = z.object({
  views: z.record(z.string(), viewSchema), favorites: z.array(z.number().int().positive()),
});

type UiState = {
  views: Record<string, ViewState>;
  favorites: number[];
  setView: (view: string, update: ViewState) => void;
  toggleFavorite: (id: number) => void;
};

export const useUiStore = create<UiState>()(persist((set) => ({
  views: {},
  favorites: [],
  setView: (view, update) => set((state) => ({
    views: { ...state.views, [view]: { ...state.views[view], ...update } },
  })),
  toggleFavorite: (id) => set((state) => ({
    favorites: state.favorites.includes(id) ? state.favorites.filter((value) => value !== id) : [...state.favorites, id],
  })),
}), {
  name: "foodapp-preferences-v1",
  version: 1,
  skipHydration: true,
  merge: (persisted, current) => {
    const result = preferencesSchema.safeParse(persisted);
    return result.success ? { ...current, ...result.data } : current;
  },
}));
