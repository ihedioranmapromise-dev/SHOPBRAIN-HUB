/** S · brain · B mark */
export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box =
    size === "lg"
      ? "h-16 w-16 text-base"
      : size === "sm"
        ? "h-9 w-9 text-[10px]"
        : "h-11 w-11 text-xs";
  const brain = size === "lg" ? "text-lg" : size === "sm" ? "text-sm" : "text-base";

  return (
    <div
      className={`${box} rounded-2xl bg-gradient-to-br from-navy via-[#243447] to-navy-dark text-gold flex items-center justify-center font-bold shadow-lg ring-1 ring-gold/40 relative overflow-hidden`}
      aria-label="ShopBrain"
      title="ShopBrain"
    >
      <span className="absolute inset-0 bg-gradient-to-t from-gold/10 to-transparent pointer-events-none" />
      <span className="relative flex items-center gap-0.5 tracking-tight">
        <span className="text-white/90">S</span>
        <span className={brain} aria-hidden>
          🧠
        </span>
        <span className="text-white/90">B</span>
      </span>
    </div>
  );
}
