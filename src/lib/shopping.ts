import { HOUSEHOLD_AT_HOME_CATEGORY, sectionDot, sectionFromCategory } from "./sections";
import type { HouseholdItem, PlanMap, Recipe } from "./types";
import { fmtAmount, UNITS, normalizeKey } from "./units";

type ShoppingProduct = {
  key: string;
  name: string;
  recipes: string[];
  recipeCount: number;
  amount?: string;
  manualId?: number;
};

export type ShoppingItem = ShoppingProduct & { checked: boolean };

export type ShoppingGroup = { section: string; dot: string; items: ShoppingItem[] };

export type ShoppingList = {
  groups: ShoppingGroup[];
  /** Ingredientes de la semana y productos manuales que ya hay en casa. */
  atHome: ShoppingProduct[];
  total: number;
  pending: number;
};

type Acc = {
  key: string;
  name: string;
  nameKey: string;
  section: string;
  recipes: string[];
  amounts: Map<string, number>;
  legacyKeys: Set<string>;
  incomplete: boolean;
};

/**
 * Agrupa los ingredientes del plan y los productos manuales según el orden del súper.
 * Unifica por nombre y suma cantidades compatibles, conservando las marcas guardadas.
 */
export function buildShoppingList(input: {
  plan: PlanMap;
  recipesById: Map<number, Recipe>;
  pantry: Set<string>;
  sectionOrder: string[];
  checks: Set<string>;
  manualItems?: HouseholdItem[];
}): ShoppingList {
  const { plan, recipesById, pantry, sectionOrder, checks } = input;
  const acc = new Map<string, Acc>();
  const recipeIdsByIngredient = new Map<string, Set<number>>();
  for (const slot of Object.values(plan)) {
    const recipe = recipesById.get(slot.recipeId);
    if (!recipe) continue;
    for (const ing of recipe.ings) {
      const nameKey = normalizeKey(ing.name);
      const recipeIds = recipeIdsByIngredient.get(nameKey) ?? new Set<number>();
      recipeIds.add(recipe.id);
      recipeIdsByIngredient.set(nameKey, recipeIds);
      const legacyKey = `${nameKey}|${ing.qty != null && ing.unit ? ing.unit : "?"}`;
      let a = acc.get(nameKey);
      if (!a) {
        a = { key: legacyKey, name: ing.name, nameKey, section: ing.section,
          recipes: [], amounts: new Map(), legacyKeys: new Set(), incomplete: false };
        acc.set(nameKey, a);
      }
      a.legacyKeys.add(legacyKey);
      if (!a.recipes.includes(recipe.name)) a.recipes.push(recipe.name);
      // Las sobras no requieren una segunda compra.
      if (slot.leftover) continue;
      if (ing.qty == null) {
        a.incomplete = true;
        continue;
      }
      let unit = UNITS[ing.unit?.toLowerCase() ?? ""] ?? ing.unit ?? "u";
      let qty = ing.qty;
      if (unit === "kg") { unit = "g"; qty *= 1000; }
      if (unit === "l") { unit = "ml"; qty *= 1000; }
      a.amounts.set(unit, (a.amounts.get(unit) ?? 0) + qty);
    }
  }

  const ingredientProduct = (a: Acc): ShoppingProduct => ({
    key: a.key,
    name: a.name,
    amount: [...a.amounts].map(([unit, qty]) => fmtAmount(qty, unit)).join(" + ") + (a.incomplete ? (a.amounts.size ? " + a gusto" : "A gusto") : ""),
    recipes: a.recipes,
    recipeCount: recipeIdsByIngredient.get(a.nameKey)?.size ?? 0,
  });

  const all = [...acc.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  const atHome = all.filter((a) => pantry.has(a.nameKey)).map(ingredientProduct);
  const toBuy = all.filter((a) => !pantry.has(a.nameKey));

  const manualBySection = new Map<string, HouseholdItem[]>();
  let total = toBuy.length;
  for (const item of input.manualItems ?? []) {
    if (item.category === HOUSEHOLD_AT_HOME_CATEGORY) {
      atHome.push(manualProduct(item));
      continue;
    }
    total++;
    const section = sectionFromCategory(item.category);
    const items = manualBySection.get(section) ?? [];
    items.push(item);
    manualBySection.set(section, items);
  }
  const sections = new Set([...sectionOrder, ...manualBySection.keys(), ...toBuy.map((item) => item.section)]);

  let pending = 0;
  const groups: ShoppingGroup[] = [];
  for (const section of sections) {
    const items: ShoppingItem[] = toBuy
      .filter((a) => a.section === section)
      .map((a) => {
        const checked = checks.has(a.key) || [...a.legacyKeys].every((key) => checks.has(key));
        if (!checked) pending++;
        return { ...ingredientProduct(a), checked };
      });
    for (const item of manualBySection.get(section) ?? []) {
      if (!item.checked) pending++;
      items.push({ ...manualProduct(item), checked: item.checked });
    }
    if (items.length) groups.push({ section, dot: sectionDot(section), items });
  }

  return { groups, atHome, total, pending };
}

function manualProduct(item: HouseholdItem): ShoppingProduct {
  return {
    key: `manual:${item.id}`,
    manualId: item.id,
    name: item.name,
    recipes: [],
    recipeCount: 0,
  };
}
