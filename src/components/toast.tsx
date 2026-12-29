"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckIcon, CloseIcon } from "./icons";

type ToastAction = { label: string; onClick: () => void | Promise<void> };
type Toast = { id: number; message: string; tone: "ok" | "error"; action?: ToastAction };
type ToastFn = (message: string, tone?: Toast["tone"], action?: ToastAction) => void;
const ToastContext = createContext<ToastFn>(() => {});

export function buzz() {
  try { navigator.vibrate?.(8); } catch { /* sin soporte */ }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const show = useCallback<ToastFn>((message, tone = "ok", action) => {
    if (timer.current) clearTimeout(timer.current);
    counter.current++;
    setToast({ id: counter.current, message, tone, action });
    if (tone === "ok") buzz();
    timer.current = setTimeout(() => setToast(null), action ? 8000 : 3000);
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-28 z-[60] flex justify-center" aria-live="polite">
        {toast && (
          <div key={toast.id} role="status"
            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-[22px] bg-ink py-2.5 pl-2.5 pr-4 text-sm font-bold text-white shadow-lift">
            <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${toast.tone === "ok" ? "bg-green text-ink" : "bg-danger text-white"}`}>
              {toast.tone === "ok" ? <CheckIcon className="size-4" /> : <CloseIcon className="size-4" />}
            </span>
            <span className="flex-1">{toast.message}</span>
            {toast.action && (
              <button type="button" className="min-h-11 rounded-full px-2 underline"
                onClick={() => {
                  if (timer.current) clearTimeout(timer.current);
                  setToast(null);
                  void toast.action?.onClick();
                }}>
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastFn { return useContext(ToastContext); }
