"use client";

import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    // Unregister broken SWs from when /sw.js was redirected to /login
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        // Re-register clean after fix
        reg.update().catch(() => undefined);
      });
    });

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => reg.update())
      .catch(() => {
        /* ignore */
      });
  }, []);

  return null;
}
