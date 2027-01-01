"use client";

import { useEffect } from "react";

/**
 * Service worker DISABLED for stability.
 * Old SWs (that redirected /sw.js → /login) caused ERR_FAILED on /login
 * for some networks. We actively unregister them.
 */
export function RegisterSW() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        reg.unregister().catch(() => undefined);
      });
    });

    if ("caches" in window) {
      caches.keys().then((keys) => {
        keys.forEach((k) => {
          if (k.startsWith("shopbrain")) caches.delete(k);
        });
      });
    }
  }, []);

  return null;
}
