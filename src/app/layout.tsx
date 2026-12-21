import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShopBrain",
  description: "Lite accounting for high-stock retail — phone + desk",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
