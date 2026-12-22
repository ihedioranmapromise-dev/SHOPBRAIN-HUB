export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box =
    size === "lg" ? "h-14 w-14 text-2xl" : size === "sm" ? "h-8 w-8 text-sm" : "h-10 w-10 text-lg";
  return (
    <div
      className={`${box} rounded-xl bg-navy text-gold flex items-center justify-center font-bold shadow-sm`}
      aria-label="ShopBrain"
    >
      SB
    </div>
  );
}
