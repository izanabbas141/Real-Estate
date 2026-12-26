import type { Metadata } from "next";
import { SearchView } from "@/components/search";
import { SetContext } from "@/components/ui";
import { parseFilters } from "@/lib/filters";
import { searchListings } from "@/server/services/listings";
export const metadata: Metadata = { title: "Homes for rent", alternates: { canonical: "/rent" } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const r = await searchListings({ ...parseFilters(await searchParams), listing_type: "rent", category: "residential" });
  const title = r.filters.city ? `Homes for rent in ${r.filters.city}` : "Homes for rent", shown = { ...r, filters: { ...r.filters, category: undefined } };
  return <><SetContext ctx={{ page: "search", path: r.href, filters: r.filters }} /><SearchView r={shown} title={title} path="/rent" /></>;
}
