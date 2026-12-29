import { buildShoppingList } from "./shopping";
import type { HouseholdItem, PlanMap, Recipe, Template, Usage } from "./types";

export type AppData = {
  timeZone: string;
  weeks: [string, string];
  plans: Record<string, PlanMap>;
  recipes: Recipe[];
  usage: Usage;
  templates: Template[];
  shopping: {
    pantry: string[];
    checks: Record<string, string[]>;
    household: HouseholdItem[];
    order: string[];
  };
};

export function shoppingListFor(data: AppData, week: string) {
  return buildShoppingList({
    plan: data.plans[week],
    recipesById: new Map(data.recipes.map((recipe) => [recipe.id, recipe])),
    pantry: new Set(data.shopping.pantry),
    checks: new Set(data.shopping.checks[week]),
    sectionOrder: data.shopping.order,
    manualItems: data.shopping.household,
  });
}

/** Mantiene plan e historial compartidos con la misma confirmación del servidor. */
export function replacePlan(data: AppData, weekStart: string, plan: PlanMap): AppData {
  const usage = Object.fromEntries(Object.entries(data.usage).map(([id, weeks]) => [id, weeks.filter((week) => week !== weekStart)]));
  for (const slot of Object.values(plan)) {
    if (!slot.leftover) usage[slot.recipeId] = [...new Set([weekStart, ...(usage[slot.recipeId] ?? [])])].sort().reverse();
  }
  return { ...data, plans: { ...data.plans, [weekStart]: plan }, usage };
}
