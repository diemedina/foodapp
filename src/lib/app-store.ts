"use client";

import { create } from "zustand";
import type { AppData } from "./app-data";
import { CACHE_KEY, DATA_SCOPES, readAppCache, saveAppCache, type DataScope } from "./app-cache";

type Patch = (data: AppData) => AppData;
type Store = { data: AppData | null; ready: DataScope[]; errors: Partial<Record<DataScope, boolean>> };

export const useAppStore = create<Store>(() => ({ data: null, ready: [], errors: {} }));

let confirmed: AppData | null = null;
let pending: Patch[] = [];
let writes = Promise.resolve();
const revisions: Record<DataScope, number> = { core: 0, shopping: 0, planning: 0 };
const lastSync: Record<DataScope, number> = { core: 0, shopping: 0, planning: 0 };
const loading = new Map<DataScope, { revision: number; request: Promise<void> }>();
let hydrated = false;

function publish() {
  useAppStore.setState({ data: confirmed ? pending.reduce((data, patch) => patch(data), confirmed) : null });
}

function persistConfirmed() {
  if (typeof window !== "undefined" && confirmed) {
    try { saveAppCache(window.localStorage, confirmed, useAppStore.getState().ready); } catch {}
  }
}

export function hydrateAppData() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  let snapshot: ReturnType<typeof readAppCache> = null;
  try { snapshot = readAppCache(window.localStorage); } catch {}
  if (snapshot) {
    confirmed = snapshot.data;
    useAppStore.setState({ ready: snapshot.ready });
    publish();
  }
}

function clearAppData() {
  confirmed = null;
  pending = [];
  hydrated = true;
  for (const scope of DATA_SCOPES) { revisions[scope]++; lastSync[scope] = 0; }
  try { if (typeof window !== "undefined") window.localStorage.removeItem(CACHE_KEY); } catch {}
  useAppStore.setState({ data: null, ready: [], errors: {} });
}

async function syncScope(scope: DataScope, force: boolean) {
  const existing = loading.get(scope);
  if (existing?.revision === revisions[scope]) return existing.request;
  if (!force && Date.now() - lastSync[scope] < 60_000) return;
  const revision = revisions[scope];
  const request = (async () => {
    try {
      const response = await fetch(`/api/app-data?scope=${scope}`, {
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25_000),
      });
      if (response.status === 401) {
        clearAppData();
        window.location.replace("/acceso");
        return;
      }
      if (!response.ok) throw new Error("No se pudieron cargar los datos.");
      const update: Partial<AppData> & Pick<AppData, "weeks" | "timeZone"> = await response.json();
      if (revision !== revisions[scope]) {
        if (!useAppStore.getState().ready.includes(scope)) void syncAppData(true, [scope]);
        return;
      }
      if (confirmed && update.weeks[0] < confirmed.weeks[0]) return;
      let base: AppData = confirmed ?? {
        ...update, timeZone: update.timeZone, weeks: update.weeks, recipes: [], plans: {},
        usage: {}, templates: [], shopping: { pantry: [], checks: {}, household: [], order: [] },
      };
      let ready = useAppStore.getState().ready;
      const changedWeek = base.weeks[0] !== update.weeks[0];
      if (changedWeek) {
        base = { ...base, plans: {}, shopping: { ...base.shopping, checks: {} } };
        for (const affected of ["core", "shopping"] as const) {
          if (affected !== scope) revisions[affected]++;
        }
        ready = ready.filter((entry) => entry === "planning");
        lastSync.core = 0;
        lastSync.shopping = 0;
      }
      confirmed = { ...base, ...update };
      useAppStore.setState((state) => ({
        ready: [...new Set([...ready, scope])], errors: { ...state.errors, [scope]: false },
      }));
      lastSync[scope] = Date.now();
      persistConfirmed();
      publish();
      if (changedWeek) void syncAppData(true, (["core", "shopping"] as const).filter((affected) => affected !== scope));
    } catch {
      if (revision === revisions[scope]) {
        lastSync[scope] = 0;
        useAppStore.setState((state) => ({ errors: { ...state.errors, [scope]: true } }));
      }
    } finally {
      if (loading.get(scope)?.revision === revision) loading.delete(scope);
    }
  })();
  loading.set(scope, { revision, request });
  return request;
}

export function syncAppData(force = false, scopes: readonly DataScope[] = DATA_SCOPES) {
  return Promise.all(scopes.map((scope) => syncScope(scope, force))).then(() => undefined);
}

export function writeAppData<Result>(
  save: () => Promise<Result>,
  patch?: Patch,
  commit?: (data: AppData, result: Result) => AppData,
  scopes: readonly DataScope[] = DATA_SCOPES,
): Promise<Result> {
  // Las lecturas anteriores a una escritura no deben reemplazar su confirmación.
  for (const scope of scopes) revisions[scope]++;
  if (patch) { pending.push(patch); publish(); }
  const write = writes.then(async () => {
    let result: Result;
    try {
      result = await save();
    } catch (error) {
      for (const scope of scopes) revisions[scope]++;
      pending = pending.filter((entry) => entry !== patch);
      publish();
      void syncAppData(true, scopes);
      throw error;
    }
    for (const scope of scopes) revisions[scope]++;
    pending = pending.filter((entry) => entry !== patch);
    const apply = commit ?? patch;
    if (confirmed && apply) {
      confirmed = apply(confirmed, result);
      persistConfirmed();
      publish();
    } else {
      await syncAppData(true, scopes);
    }
    return result;
  });
  writes = write.then(() => undefined, () => undefined);
  return write;
}
