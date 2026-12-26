"use client";

import { ShopProvider } from "@/lib/shop-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return <ShopProvider>{children}</ShopProvider>;
}
