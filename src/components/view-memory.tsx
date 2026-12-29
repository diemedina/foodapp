"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function ViewMemory() {
  const pathname = usePathname();
  useEffect(() => {
    const key = `foodapp-scroll:${pathname}`;
    let frame = 0;
    let restoring = true;
    let desired = 0;
    try { desired = Number(sessionStorage.getItem(key)) || 0; } catch {}
    const restore = () => {
      if (!restoring) return;
      window.scrollTo({ top: desired, behavior: "instant" });
      if (window.scrollY >= desired - 2) restoring = false;
    };
    frame = requestAnimationFrame(restore);
    const resize = new ResizeObserver(restore);
    resize.observe(document.body);
    const cancelRestore = () => { restoring = false; };
    const save = () => {
      if (restoring) return;
      try { sessionStorage.setItem(key, String(window.scrollY)); } catch {}
    };
    window.addEventListener("scroll", save, { passive: true });
    window.addEventListener("pagehide", save);
    window.addEventListener("pointerdown", cancelRestore, { once: true });
    window.addEventListener("wheel", cancelRestore, { once: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", save);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("pointerdown", cancelRestore);
      window.removeEventListener("wheel", cancelRestore);
    };
  }, [pathname]);
  return null;
}
