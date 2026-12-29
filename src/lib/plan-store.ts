"use client";

import type { PlanMap } from "./types";
import { replacePlan } from "./app-data";
import { writeAppData } from "./app-store";

export function writePlan<Result extends { plan: PlanMap }>(
  weekStart: string,
  update: (plan: PlanMap) => PlanMap,
  save: () => Promise<Result>,
) {
  return writeAppData(
    save,
    (data) => replacePlan(data, weekStart, update(data.plans[weekStart] ?? {})),
    (data, result) => replacePlan(data, weekStart, result.plan),
    ["core", "planning"],
  );
}
