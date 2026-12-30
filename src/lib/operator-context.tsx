"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useShop } from "@/lib/shop-context";
import {
  OPERATOR_KEY,
  type OperatorSession,
  verifyPin,
} from "@/lib/operator";
import { createClient } from "@/lib/supabase/client";
import { OWNER_PERMISSIONS, type Permissions } from "@/lib/permissions";

type OperatorContextValue = {
  operator: OperatorSession | null;
  ready: boolean;
  signInAsOwner: () => void;
  signInStaff: (
    staffId: string,
    displayName: string,
    pin: string,
    permissions: Permissions
  ) => Promise<string | null>;
  signOutOperator: () => void;
  operatorLabel: string;
};

const OperatorContext = createContext<OperatorContextValue | null>(null);

function readOperator(): OperatorSession | null {
  try {
    const raw =
      localStorage.getItem(OPERATOR_KEY) || sessionStorage.getItem(OPERATOR_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OperatorSession;
  } catch {
    return null;
  }
}

export function OperatorProvider({ children }: { children: React.ReactNode }) {
  const { active } = useShop();
  const [operator, setOperator] = useState<OperatorSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const parsed = readOperator();
    if (active?.shop_id && parsed?.shopId === active.shop_id) {
      setOperator(parsed);
    } else if (active?.shop_id && parsed && parsed.shopId !== active.shop_id) {
      // Different shop — clear operator so staff cannot cross spaces
      localStorage.removeItem(OPERATOR_KEY);
      sessionStorage.removeItem(OPERATOR_KEY);
      setOperator(null);
    } else if (!active?.shop_id) {
      setOperator(parsed);
    } else {
      setOperator(null);
    }
    setReady(true);
  }, [active?.shop_id]);

  const persist = useCallback((op: OperatorSession | null) => {
    setOperator(op);
    if (op) {
      localStorage.setItem(OPERATOR_KEY, JSON.stringify(op));
      sessionStorage.removeItem(OPERATOR_KEY);
    } else {
      localStorage.removeItem(OPERATOR_KEY);
      sessionStorage.removeItem(OPERATOR_KEY);
    }
  }, []);

  const signInAsOwner = useCallback(() => {
    if (!active) return;
    persist({
      shopId: active.shop_id,
      staffId: "owner",
      displayName: active.display_name || "Owner",
      permissions: { ...OWNER_PERMISSIONS },
    });
  }, [active, persist]);

  const signInStaff = useCallback(
    async (
      staffId: string,
      displayName: string,
      pin: string,
      permissions: Permissions
    ) => {
      if (!active) return "No shop";
      const supabase = createClient();
      const { data, error } = await supabase
        .from("shop_staff")
        .select("id, pin_hash, active, permissions, display_name")
        .eq("id", staffId)
        .eq("shop_id", active.shop_id)
        .maybeSingle();
      if (error) {
        return error.message.includes("shop_staff")
          ? "Run migrate_v7_staff_operators.sql in Supabase"
          : error.message;
      }
      if (!data || !data.active) return "Staff not found";
      if (!verifyPin(pin, data.pin_hash)) return "Wrong password";
      persist({
        shopId: active.shop_id,
        staffId: data.id,
        displayName: data.display_name || displayName,
        permissions: (data.permissions as Permissions) || permissions,
      });
      return null;
    },
    [active, persist]
  );

  const signOutOperator = useCallback(() => persist(null), [persist]);

  const operatorLabel =
    operator?.displayName ||
    (active?.role === "owner" ? active.display_name || "Owner" : "Staff");

  return (
    <OperatorContext.Provider
      value={{
        operator,
        ready,
        signInAsOwner,
        signInStaff,
        signOutOperator,
        operatorLabel,
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}

export function useOperator() {
  const ctx = useContext(OperatorContext);
  if (!ctx) throw new Error("useOperator within OperatorProvider");
  return ctx;
}
