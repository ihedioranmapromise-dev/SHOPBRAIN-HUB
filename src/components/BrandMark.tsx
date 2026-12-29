/** ShopBrain mark — brain / circuit / check (matches product icon) */
export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box =
    size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9" : "h-11 w-11";

  return (
    <div
      className={`${box} rounded-2xl bg-[#0f1a24] shadow-lg ring-2 ring-white/90 overflow-hidden flex items-center justify-center`}
      aria-label="ShopBrain"
      title="ShopBrain"
    >
      <svg viewBox="0 0 64 64" className="w-[72%] h-[72%]" fill="none" aria-hidden>
        <defs>
          <linearGradient id="sbG" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop stopColor="#5EEAD4" />
            <stop offset="1" stopColor="#10B981" />
          </linearGradient>
        </defs>
        {/* brain outline */}
        <path
          d="M32 12c-4 0-7 2.5-8.5 5.5C21 15 17 16 15 19.5 12.5 23 13 28 15 31c-2 2-3 5-2 8 1 4 5 7 10 7h18c5 0 9-3 10-7 1-3 0-6-2-8 2-3 2.5-8 0-11.5C47 16 43 15 40.5 17.5 39 14.5 36 12 32 12z"
          stroke="url(#sbG)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M24 28c2 1 4 1 6 0M34 28c2 1 4 1 6 0M28 22v8M36 22v10M22 34c3 2 6 3 10 3s7-1 10-3" stroke="url(#sbG)" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="20" cy="24" r="1.4" fill="#34D399" />
        <circle cx="44" cy="24" r="1.4" fill="#34D399" />
        <circle cx="18" cy="36" r="1.2" fill="#34D399" />
        <circle cx="46" cy="36" r="1.2" fill="#34D399" />
        {/* check */}
        <path d="M24 34l6 6 12-14" stroke="url(#sbG)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
