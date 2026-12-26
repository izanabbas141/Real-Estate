import type { Metadata } from "next";
import { Compare } from "@/components/lists";
import { SetContext } from "@/components/ui";
import { AppError } from "@/lib/errors";
import type { CompareResult } from "@/lib/types";
import { compareListings } from "@/server/services/listings";
export const metadata: Metadata = { title: "Compare properties", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const ids = ((await searchParams).ids ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0); let r: CompareResult | null = null, err = "";
  if (ids.length > 1) try { r = await compareListings(ids); } catch (e) { if (!(e instanceof AppError)) throw e; err = e.message; }
  return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "compare", path: "/compare" }} /><h1 className="h-page mb-8">Compare properties</h1>{err && <p role="alert" className="mb-6 text-danger">{err}</p>}<Compare r={r} /></div>;
}
