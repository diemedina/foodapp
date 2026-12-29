import { appTimeZone, todayISO, weekStartOf } from "@/lib/dates";
import type { AppData } from "@/lib/app-data";
import { assertAccess } from "@/server/auth";
import { getPlan, getRecipes, getShoppingState, getTemplates, getUsage } from "@/server/queries";

export async function GET(request: Request) {
  await assertAccess();
  const scope = new URL(request.url).searchParams.get("scope");
  if (scope && !["core", "shopping", "planning"].includes(scope)) {
    return Response.json({ error: "Carga desconocida." }, { status: 400 });
  }
  const today = todayISO();
  const weeks: [string, string] = [weekStartOf(today), weekStartOf(today, 1)];
  const data: Partial<AppData> = { timeZone: appTimeZone(), weeks };
  await Promise.all([
    !scope || scope === "core" ? (async () => {
      const [recipes, current, next] = await Promise.all([getRecipes(), getPlan(weeks[0]), getPlan(weeks[1])]);
      Object.assign(data, { recipes, plans: { [weeks[0]]: current, [weeks[1]]: next } });
    })() : undefined,
    !scope || scope === "shopping" ? getShoppingState(weeks).then((shopping) => { data.shopping = shopping; }) : undefined,
    !scope || scope === "planning" ? (async () => {
      const [usage, templates] = await Promise.all([getUsage(), getTemplates()]);
      Object.assign(data, { usage, templates });
    })() : undefined,
  ]);
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
