import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { RegisterSW } from "@/components/pwa";

export const metadata: Metadata = {
  title: { default: "Mizania", template: "%s · Mizania" },
  description: "Snap a receipt. Mizania reads it, checks the math and taxes, and keeps your books ready for your accountant.",
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Mizania", statusBarStyle: "default" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
