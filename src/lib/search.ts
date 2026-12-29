import type { Recipe } from "./types";

export function searchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
}

export function recipeMatches(recipe: Recipe, query: string) {
  const text = searchText([recipe.name, ...recipe.ings.map((item) => item.name)].join(" "));
  return searchText(query).split(/\s+/).every((word) => text.includes(word));
}
