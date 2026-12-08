import type { MetadataRoute } from "next";

/** Lets phones install Mizania to the home screen, where it opens full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mizania",
    short_name: "Mizania",
    description: "Snap a receipt. Mizania reads it, checks it, and keeps your books ready.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f6f8",
    theme_color: "#ffffff",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Scan a receipt", short_name: "Scan", url: "/app/scan", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Receipts", url: "/app/receipts", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
