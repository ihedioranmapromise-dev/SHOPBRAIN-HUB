"use client";

import { ShopProvider } from "@/lib/shop-context";
import { OperatorProvider } from "@/lib/operator-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ShopProvider>
      <OperatorProvider>{children}</OperatorProvider>
    </ShopProvider>
  );
}
