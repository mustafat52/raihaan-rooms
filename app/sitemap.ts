import type { MetadataRoute } from "next";
import { ROOMS } from "@/lib/rooms";

// Set NEXT_PUBLIC_SITE_URL (e.g. https://raihanrooms.example) in the hosting
// settings so search engines get absolute URLs. Without it, no sitemap rows.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (!base) return [];
  const pages = ["", "/rooms", "/book", "/about", "/nearby", "/contact"];
  return [
    ...pages.map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const })),
    ...ROOMS.map((r) => ({ url: `${base}/rooms/${r.id}`, changeFrequency: "weekly" as const })),
  ];
}
