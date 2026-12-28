/** Simple non-crypto hash for soft staff passwords (accountability, not bank security) */
export function hashPin(pin: string): string {
  const s = String(pin || "").trim();
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = (h * 33) ^ s.charCodeAt(i);
  }
  return `sb1_${(h >>> 0).toString(16)}`;
}

export function verifyPin(pin: string, hash: string): boolean {
  if (!hash) return false;
  return hashPin(pin) === hash;
}

export const OPERATOR_KEY = "shopbrain_operator";

export type OperatorSession = {
  shopId: string;
  staffId: string | "owner";
  displayName: string;
  permissions?: Record<string, boolean>;
};
