"use client";
import { useCallback, useState } from "react";
import type { Manifest, Model } from "@/lib/types";
import { pkr } from "@/lib/units";
import { Viewer } from "./viewer/viewer";
export function ProjectUnits({ id, units, manifest }: { id: string; manifest: Manifest | null; units: { id: string; label: string; bedrooms: number; covered_sqft: string; price_pkr: number | null; available: number | null }[] }) {
  const [beds, setBeds] = useState<number | null>(null), on = useCallback((m: Model) => setBeds(m.apartmentTypeId ? m.bedrooms ?? null : null), [setBeds]);
  return <><h2 className="text-4xl">Units and published prices</h2><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[34rem] text-left"><thead className="text-sm text-muted"><tr>{["Unit", "Bedrooms", "Covered area", "Price", "Available"].map((h) => <th key={h} scope="col" className="border-b border-obsidian py-2 font-medium">{h}</th>)}</tr></thead><tbody className="num">{units.map((u) => <tr key={u.id} className={`border-b border-line ${beds === u.bedrooms ? "bg-gold/20" : ""}`}><th scope="row" className="py-3 pl-2 font-semibold">{u.label}</th><td>{u.bedrooms || "Studio"}</td><td>{Number(u.covered_sqft).toLocaleString("en-US")} sq ft</td><td>{u.price_pkr ? pkr(u.price_pkr) : "Not published"}</td><td>{u.available ?? "Not published"}</td></tr>)}</tbody></table></div>
    {manifest && <div className="mt-12"><h2 className="mb-2 text-4xl">Explore in 3D</h2><p className="mb-5 text-muted">Choosing a layout highlights the matching unit above.</p><Viewer scope={`project:${id}`} manifest={manifest} onModel={on} /></div>}</>;
}
