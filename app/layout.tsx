import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Mizania", template: "%s · Mizania" },
  description: "Snap a receipt. Mizania reads it, checks the math and taxes, and keeps your books ready for your accountant.",
  icons: { icon: "/icon.svg" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#2f2597", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
