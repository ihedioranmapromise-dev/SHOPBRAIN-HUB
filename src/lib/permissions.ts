export type PermissionKey =
  | "sell"
  | "view_stock"
  | "restock"
  | "see_cost"
  | "credit"
  | "day_view"
  | "approve_day"
  | "phone"
  | "manage_team"
  | "adjust_stock";

export type Permissions = Record<PermissionKey, boolean>;

export const PERMISSION_LABELS: { key: PermissionKey; label: string; hint: string }[] = [
  { key: "sell", label: "Sell", hint: "Record sales on desk" },
  { key: "view_stock", label: "View stock", hint: "See product list & qty" },
  { key: "restock", label: "Restock", hint: "Add stock in" },
  { key: "adjust_stock", label: "Adjust stock", hint: "Corrections with reason" },
  { key: "see_cost", label: "See cost price", hint: "Cost & margin" },
  { key: "credit", label: "Credit / debt", hint: "Credit sales & collections" },
  { key: "day_view", label: "Day totals", hint: "See today’s numbers" },
  { key: "approve_day", label: "Approve the day", hint: "Seal the day (usually owner)" },
  { key: "phone", label: "Owner phone", hint: "Phone control tower" },
  { key: "manage_team", label: "Manage team", hint: "Invite & edit access" },
];

export const OWNER_PERMISSIONS: Permissions = {
  sell: true,
  view_stock: true,
  restock: true,
  see_cost: true,
  credit: true,
  day_view: true,
  approve_day: true,
  phone: true,
  manage_team: true,
  adjust_stock: true,
};

export const SELLER_PERMISSIONS: Permissions = {
  sell: true,
  view_stock: true,
  restock: false,
  see_cost: false,
  credit: false,
  day_view: true,
  approve_day: false,
  phone: false,
  manage_team: false,
  adjust_stock: false,
};

export const ACCOUNTANT_PERMISSIONS: Permissions = {
  sell: false,
  view_stock: true,
  restock: false,
  see_cost: true,
  credit: true,
  day_view: true,
  approve_day: false,
  phone: false,
  manage_team: false,
  adjust_stock: false,
};

export const MANAGER_PERMISSIONS: Permissions = {
  sell: true,
  view_stock: true,
  restock: true,
  see_cost: true,
  credit: true,
  day_view: true,
  approve_day: false,
  phone: false,
  manage_team: true,
  adjust_stock: true,
};

export function normalizePermissions(
  role: string,
  raw?: Partial<Permissions> | null
): Permissions {
  if (role === "owner") return { ...OWNER_PERMISSIONS };
  const base = { ...SELLER_PERMISSIONS };
  if (!raw) return base;
  for (const k of Object.keys(base) as PermissionKey[]) {
    if (typeof raw[k] === "boolean") base[k] = raw[k] as boolean;
  }
  return base;
}

export function can(perms: Permissions, key: PermissionKey) {
  return !!perms[key];
}
