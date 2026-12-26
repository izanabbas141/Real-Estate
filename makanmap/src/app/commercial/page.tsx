import type { Metadata } from "next";
import { SearchView } from "@/components/search";
import { SetContext } from "@/components/ui";
import { parseFilters } from "@/lib/filters";
import { searchListings } from "@/server/services/listings";
export const metadata: Metadata = { title: "Commercial property", alternates: { canonical: "/commercial" } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const r = await searchListings({ ...parseFilters(await searchParams), category: "commercial" });
  const title = r.filters.city ? `Commercial property in ${r.filters.city}` : "Commercial property", shown = { ...r, filters: { ...r.filters, category: "commercial" as const } };
  return <><SetContext ctx={{ page: "search", path: r.href, filters: r.filters }} /><SearchView r={shown} title={title} path="/commercial" /></>;
}
