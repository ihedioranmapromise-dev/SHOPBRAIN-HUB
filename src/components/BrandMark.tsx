/** ShopBrain mark — permanent brand icon (user-supplied sb icon 1.webp) */
const ICON_SRC =
  "data:image/png;base64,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";

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box =
    size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9" : "h-11 w-11";

  return (
    <div
      className={`${box} rounded-2xl bg-[#0f1a24] shadow-lg ring-2 ring-white/90 overflow-hidden flex items-center justify-center`}
      aria-label="ShopBrain"
      title="ShopBrain"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ICON_SRC}
        alt=""
        width={64}
        height={64}
        className="w-full h-full object-cover"
        draggable={false}
      />
    </div>
  );
}
