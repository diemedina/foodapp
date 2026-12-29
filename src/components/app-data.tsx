"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { hydrateAppData, syncAppData, useAppStore } from "@/lib/app-store";
import type { DataScope } from "@/lib/app-cache";
import { useUiStore } from "@/lib/ui-store";

function scopesForPath(pathname: string): DataScope[] {
  const scopes: DataScope[] = ["core"];
  if (pathname === "/" || pathname.startsWith("/compras")) scopes.push("shopping");
  if (pathname === "/" || pathname.startsWith("/semana")) scopes.push("planning");
  return scopes;
}

export function AppDataSync() {
  const pathname = usePathname();
  const data = useAppStore((state) => state.data);
  const ready = useAppStore((state) => state.ready);
  const errors = useAppStore((state) => state.errors);
  useEffect(() => {
    hydrateAppData();
    void useUiStore.persist.rehydrate();
  }, []);
  useEffect(() => {
    const scopes = scopesForPath(pathname);
    const sync = () => {
      if (document.visibilityState === "visible") void syncAppData(false, scopes);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    const timer = window.setInterval(sync, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
      window.clearInterval(timer);
    };
  }, [pathname]);
  const scopes = scopesForPath(pathname);
  if (!data || !ready.includes("core") || !scopes.some((scope) => errors[scope])) return null;
  return (
    <div role="status" className="mx-auto flex max-w-md items-center gap-2 px-5 pt-2 text-xs text-muted">
      <span>Mostrando la última copia guardada. No se pudo actualizar.</span>
      <button type="button" className="min-h-11 shrink-0 px-2 font-bold underline"
        onClick={() => void syncAppData(true, scopes)}>Reintentar</button>
    </div>
  );
}

export function AppDataFallback({ children, scopes = ["core"] }: { children: ReactNode; scopes?: DataScope[] }) {
  const errors = useAppStore((state) => state.errors);
  if (!scopes.some((scope) => errors[scope])) return children;
  return (
    <div role="alert" className="glass rounded-[24px] p-5 text-center">
      <p>No se pudieron cargar los datos.</p>
      <button type="button" className="mt-2 h-11 px-4 font-bold" onClick={() => void syncAppData(true, scopes)}>
        Reintentar
      </button>
    </div>
  );
}
