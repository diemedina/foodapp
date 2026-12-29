import { z } from "zod";
import type { AppData } from "./app-data";
import { todayISO, weekStartOf } from "./dates";

export const DATA_SCOPES = ["core", "shopping", "planning"] as const;
export type DataScope = (typeof DATA_SCOPES)[number];
export const CACHE_KEY = "foodapp-data-v1";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const slot = z.object({ recipeId: z.number().int().positive(), leftover: z.boolean() });
const plan = z.record(z.string(), slot);
const recipe = z.object({
  id: z.number().int().positive(), name: z.string(),
  meals: z.array(z.enum(["desayuno", "almuerzo", "merienda", "cena"])),
  ings: z.array(z.object({ name: z.string(), section: z.string(), qty: z.number().nullable(), unit: z.string().nullable() })),
});
const dataSchema = z.object({
  timeZone: z.string(),
  weeks: z.tuple([z.string(), z.string()]),
  plans: z.record(z.string(), plan),
  recipes: z.array(recipe),
  usage: z.record(z.string(), z.array(z.string())),
  templates: z.array(z.object({ id: z.number().int(), name: z.string(), plan })),
  shopping: z.object({
    pantry: z.array(z.string()), checks: z.record(z.string(), z.array(z.string())),
    household: z.array(z.object({ id: z.number().int().positive(), name: z.string(), category: z.string(), checked: z.boolean() })),
    order: z.array(z.string()),
  }),
});
const snapshotSchema = z.object({
  version: z.literal(1), savedAt: z.number(), ready: z.array(z.enum(DATA_SCOPES)), data: dataSchema,
});

export function readAppCache(storage: Storage) {
  try {
    const raw = storage.getItem(CACHE_KEY);
    if (!raw) return null;
    const snapshot = snapshotSchema.parse(JSON.parse(raw));
    if (Date.now() - snapshot.savedAt > MAX_AGE || snapshot.savedAt > Date.now()) return null;
    const data = snapshot.data as AppData;
    if (snapshot.ready.includes("core") && (!data.plans[data.weeks[0]] || !data.plans[data.weeks[1]])) {
      storage.removeItem(CACHE_KEY);
      return null;
    }
    const today = todayISO(new Date(), data.timeZone);
    if (data.weeks[0] !== weekStartOf(today)) {
      data.weeks = [weekStartOf(today), weekStartOf(today, 1)];
      data.plans = {};
      data.shopping.checks = {};
      snapshot.ready = snapshot.ready.filter((scope) => scope !== "core" && scope !== "shopping");
    }
    return { data, ready: snapshot.ready };
  } catch {
    storage.removeItem(CACHE_KEY);
    return null;
  }
}

export function saveAppCache(storage: Storage, data: AppData, ready: DataScope[]) {
  try {
    storage.setItem(CACHE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), data, ready }));
  } catch {
    // El almacenamiento puede estar lleno o deshabilitado.
  }
}
