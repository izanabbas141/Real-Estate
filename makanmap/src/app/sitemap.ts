import type { MetadataRoute } from "next";
import { q } from "@/server/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const b = process.env.SITE_URL || "http://localhost:3000", l = await q<{ id: number; updated_at: Date }>("SELECT id,updated_at FROM listings WHERE status='active' AND NOT is_fixture ORDER BY id LIMIT 40000");
  return [...["", "/buy", "/rent", "/commercial", "/projects", "/agents", "/calculators", "/help", "/about"].map((p) => ({ url: b + p })), ...l.map((x) => ({ url: `${b}/property/${x.id}`, lastModified: x.updated_at }))];
}
