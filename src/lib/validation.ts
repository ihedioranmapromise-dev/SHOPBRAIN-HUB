/** Shared rules — same on create, edit, and login */
export const MIN_PASSWORD_LENGTH = 6;

export function validatePassword(password: string): string | null {
  const p = String(password || "");
  if (!p.trim()) return "Password required";
  if (p.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return null;
}

export function validatePasswordMatch(password: string, confirm: string): string | null {
  const a = validatePassword(password);
  if (a) return a;
  if (password !== confirm) return "Passwords do not match";
  return null;
}

export function normalizeStoreSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
