import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LoreKeeper — Zero-Manual Story Consistency",
  description:
    "LoreKeeper tracks injuries, item ownership, secret identities and timeline across episodes, and catches plot holes in new drafts — no manual wiki entry.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-[var(--color-night)] text-stone-100 antialiased">
        {children}
      </body>
    </html>
  );
}
