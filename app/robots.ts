import type { MetadataRoute } from "next";

/** The demo can be found by search engines; the real books can't. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: ["/demo", "/login"], disallow: ["/"] }] };
}
