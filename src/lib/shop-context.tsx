"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import {
  normalizePermissions,
  type Permissions,
} from "@/lib/permissions";

const ACTIVE_KEY = "shopbrain_active_shop";

export type ShopRow = {
  id: string;
  name: string;
  type: string;
  location_type: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  track_cost: boolean | null;
  owner_id: string;
};

export type Membership = {
  id: string;
  shop_id: string;
  role: string;
  display_name: string | null;
  permissions: Permissions;
  shop: ShopRow;
};

type ShopContextValue = {
  loading: boolean;
  userId: string | null;
  memberships: Membership[];
  activeShopId: string | null;
  active: Membership | null;
  setActiveShopId: (id: string) => void;
  refresh: () => Promise<void>;
  tick: number;
};

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeShopId, setActiveShopIdState] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setUserId(null);
      setMemberships([]);
      setLoading(false);
      return;
    }
    setUserId(user.id);

    const { data, error } = await supabase
      .from("shop_members")
      .select(
        "id, shop_id, role, display_name, permissions, shops(id, name, type, location_type, city, address, phone, track_cost, owner_id)"
      )
      .eq("user_id", user.id);

    if (error) {
      console.error(error);
      setMemberships([]);
      setLoading(false);
      return;
    }

    const list: Membership[] = (data ?? [])
      .map((row) => {
        const shop = row.shops as unknown as ShopRow;
        if (!shop?.id) return null;
        return {
          id: row.id as string,
          shop_id: row.shop_id as string,
          role: row.role as string,
          display_name: row.display_name as string | null,
          permissions: normalizePermissions(
            row.role as string,
            row.permissions as Partial<Permissions> | null
          ),
          shop: {
            ...shop,
            location_type: shop.location_type || "shop",
            track_cost: shop.track_cost ?? true,
          },
        };
      })
      .filter(Boolean) as Membership[];

    setMemberships(list);

    let next =
      typeof window !== "undefined"
        ? localStorage.getItem(ACTIVE_KEY)
        : null;
    if (!next || !list.some((m) => m.shop_id === next)) {
      next = list[0]?.shop_id ?? null;
    }
    setActiveShopIdState(next);
    if (next && typeof window !== "undefined") {
      localStorage.setItem(ACTIVE_KEY, next);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live sync: any change on products/sales/members for user's shops
  useEffect(() => {
    if (!userId || memberships.length === 0) return;
    const supabase = createClient();
    const shopIds = memberships.map((m) => m.shop_id);

    const channel = supabase
      .channel("shopbrain-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        (payload) => {
          const row = payload.new as { shop_id?: string } | null;
          const old = payload.old as { shop_id?: string } | null;
          const sid = row?.shop_id || old?.shop_id;
          if (sid && shopIds.includes(sid)) setTick((t) => t + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sales" },
        (payload) => {
          const row = payload.new as { shop_id?: string } | null;
          const old = payload.old as { shop_id?: string } | null;
          const sid = row?.shop_id || old?.shop_id;
          if (sid && shopIds.includes(sid)) setTick((t) => t + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "day_closes" },
        (payload) => {
          const row = payload.new as { shop_id?: string } | null;
          const old = payload.old as { shop_id?: string } | null;
          const sid = row?.shop_id || old?.shop_id;
          if (sid && shopIds.includes(sid)) setTick((t) => t + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shop_members" },
        () => {
          refresh();
          setTick((t) => t + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shops" },
        () => {
          refresh();
          setTick((t) => t + 1);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, memberships, refresh]);

  const setActiveShopId = useCallback((id: string) => {
    setActiveShopIdState(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(ACTIVE_KEY, id);
    }
    setTick((t) => t + 1);
  }, []);

  const active = useMemo(
    () => memberships.find((m) => m.shop_id === activeShopId) ?? null,
    [memberships, activeShopId]
  );

  const value: ShopContextValue = {
    loading,
    userId,
    memberships,
    activeShopId,
    active,
    setActiveShopId,
    refresh,
    tick,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used within ShopProvider");
  return ctx;
}
