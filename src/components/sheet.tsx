"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

/** Panel modal con foco contenido, retorno al disparador y altura adaptable al teclado. */
export function Sheet({ open, onClose, label, children }: {
  open: boolean; onClose: () => void; label: string; children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useLayoutEffect(() => {
    if (!open || !root.current || !dialog.current) return;
    const panel = dialog.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const siblings = [...document.body.children]
      .filter((element): element is HTMLElement => element instanceof HTMLElement && element !== root.current)
      .map((element) => ({ element, inert: element.inert }));
    siblings.forEach(({ element }) => { element.inert = true; });
    document.body.style.overflow = "hidden";
    const focusable = () => [...panel.querySelectorAll<HTMLElement>(
      'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
    )].filter((element) => element.getClientRects().length > 0);
    const input = panel.querySelector<HTMLElement>("input:not([disabled]),textarea:not([disabled]),select:not([disabled])");
    (input ?? focusable()[0] ?? panel).focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0] ?? panel;
      const last = elements.at(-1) ?? panel;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel)) {
        event.preventDefault(); first.focus();
      }
    };
    const containFocus = (event: FocusEvent) => {
      if (!panel.contains(event.target as Node)) (focusable()[0] ?? panel).focus();
    };
    const fitViewport = () => {
      const viewport = window.visualViewport;
      if (root.current && viewport) {
        root.current.style.top = `${viewport.offsetTop}px`;
        root.current.style.height = `${viewport.height}px`;
      }
    };
    fitViewport();
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", containFocus);
    window.visualViewport?.addEventListener("resize", fitViewport);
    window.visualViewport?.addEventListener("scroll", fitViewport);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", containFocus);
      window.visualViewport?.removeEventListener("resize", fitViewport);
      window.visualViewport?.removeEventListener("scroll", fitViewport);
      document.body.style.overflow = previousOverflow;
      siblings.forEach(({ element, inert }) => { element.inert = inert; });
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={root} className="fixed inset-x-0 top-0 z-50 flex h-dvh flex-col justify-end">
      <button type="button" tabIndex={-1} aria-label="Cerrar" onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/30 backdrop-blur-[4px] active:scale-100" />
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
        className="animate-sheet no-scrollbar relative mx-auto flex max-h-[92%] w-full max-w-md flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-[32px] border border-b-0 border-white/90 bg-white/95 px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-12px_40px_rgba(26,26,26,0.12)]">
        <div className="flex shrink-0 items-center justify-between">
          <span aria-hidden className="h-[5px] w-10 rounded-full bg-ink/20" />
          <button type="button" onClick={onClose} className="h-11 rounded-full px-3 text-sm font-bold" aria-label={`Cerrar ${label}`}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>, document.body,
  );
}
