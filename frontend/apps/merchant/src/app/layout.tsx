import type { Metadata, Viewport } from "next";
import { archivo, jakarta } from "@/lib/fonts";
import { SURFACE } from "@cfc/tokens";
import { Toaster } from "@cfc/ui";
import "@cfc/ui/styles.css";
// Scoped to this app; Pro/Admin get their own copy. See brand.css.
import "./brand.css";

export const metadata: Metadata = {
  title: "CFC Merchant",
  description: "Material supply portal for City Family Care partners.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  // Mirrors --color-surface. A meta tag cannot read a CSS custom property, so
  // the two are kept in step by hand.
  themeColor: SURFACE,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${archivo.variable} ${jakarta.variable}`}>
      {/* Extensions inject attributes onto <body> before hydration, which
          differs the server and client markup by one attribute for reasons
          unrelated to this app. Scoped here so genuine mismatches inside the
          component tree are still reported. */}
      <body suppressHydrationWarning className="bg-canvas text-ink antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
