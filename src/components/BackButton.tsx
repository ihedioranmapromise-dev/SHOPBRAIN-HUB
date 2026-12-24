"use client";

import { useRouter } from "next/navigation";

export function BackButton({
  label = "Back",
  className = "",
  light = false,
}: {
  label?: string;
  className?: string;
  light?: boolean;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.back()}
      className={`inline-flex items-center gap-1 text-sm font-medium ${
        light ? "text-gray-300 hover:text-white" : "text-navy hover:text-gold"
      } ${className}`}
    >
      <span aria-hidden>←</span>
      {label}
    </button>
  );
}
