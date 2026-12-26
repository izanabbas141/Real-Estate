import { BadgeCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ListingCard, Specs } from "@/components/listing-card";
import { CalcForm, Contact, Gallery, MiniMap, MORTGAGE, YIELD } from "@/components/property";
import { SetContext } from "@/components/ui";
import { Viewer } from "@/components/viewer/viewer";
import { AppError } from "@/lib/errors";
import { ago, areaText, pkr } from "@/lib/units";
import { getListing, similar } from "@/server/services/listings";
import { getManifest } from "@/server/services/projects";
type P = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => { try { return await getListing(Number(id)); } catch (e) { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; } });
export async function generateMetadata({ params }: P): Promise<Metadata> { const c = await load((await params).id); return { title: `${c.title}, ${c.city}`, description: c.description.slice(0, 155), alternates: { canonical: `/property/${c.id}` }, robots: c.is_fixture || c.status !== "active" ? { index: false } : undefined }; }
export default async function Page({ params }: P) {
  const c = await load((await params).id), [more, manifest] = await Promise.all([similar(c), getManifest(`listing:${c.id}`)]), sale = c.listing_type === "sale" && c.price_pkr;
  const facts: [string, string | null][] = [["Type", c.property_type[0].toUpperCase() + c.property_type.slice(1)], ["Plot", areaText(c.plot_value, c.plot_unit)], ["Plot in sq ft", c.plot_sqft ? `${Number(c.plot_sqft).toLocaleString("en-US")}${["marla", "kanal"].includes(c.plot_unit ?? "") ? ` (1 Marla = ${c.marla_sqft} sq ft)` : ""}` : null], ["Covered area", c.covered_sqft ? `${Number(c.covered_sqft).toLocaleString("en-US")} sq ft` : null], ["Price per covered sq ft", sale && Number(c.covered_sqft) ? pkr(Math.round(c.price_pkr! / Number(c.covered_sqft))) : null], ["Furnishing", { furnished: "Furnished", semi: "Semi-furnished", unfurnished: "Unfurnished" }[c.furnished ?? ""] ?? null], ["Possession", { ready: "Ready to move", under_construction: "Under construction" }[c.possession ?? ""] ?? null], ["Condition", c.condition]];
  const H = "text-4xl", S = "mt-14 border-t border-line pt-8";
  return <div className="pb-28"><SetContext ctx={{ page: "property", path: `/property/${c.id}`, propertyId: c.id, ...(manifest ? { viewer: { scope: `listing:${c.id}`, modelId: manifest.defaultModelId, floorId: null, roomId: null } } : {}) }} />
    <Gallery c={c} /><div className="wrap mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]"><div className="min-w-0"><p className="text-muted">{c.area}, {c.city} · For {c.listing_type}</p><h1 className="mt-2 text-[clamp(2.6rem,5vw,4.6rem)]">{c.title}</h1><div className="mt-4"><Specs c={c} /></div>
      <p className="mt-3 text-sm text-muted">Property ID #{c.id} · updated {ago(c.updated_at)}{c.is_fixture && " · Demo listing: a sample record, not a real home for sale"}</p><p className="mt-7 max-w-2xl text-lg">{c.description}</p>
      <section className={S}><h2 className={H}>Specifications</h2><dl className="mt-4 grid gap-x-10 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5"><dt className="text-muted">{k}</dt><dd className={`num text-right ${v ? "font-semibold" : "text-muted"}`}>{v ?? "Not published"}</dd></div>)}</dl>{c.amenities.length > 0 && <p className="mt-5"><span className="font-semibold">Amenities: </span>{c.amenities.join(", ")}</p>}</section>
      <section className={S}><h2 className={H}>What was checked</h2>{c.evidence.length ? <ul className="mt-4 divide-y divide-line">{c.evidence.map((e) => <li key={e.scope} className="flex gap-3 py-3"><BadgeCheck className="mt-0.5 shrink-0 text-emerald" size={20} aria-hidden /><div><p className="font-semibold">{e.scope}</p><p className="text-sm text-muted">{e.evidence} Recorded {e.checked_at.slice(0, 10)}.</p></div></li>)}</ul> : <p className="mt-3 text-muted">No checks are recorded for this listing.</p>}<p className="mt-3 text-sm">These checks do not prove ownership. Have a lawyer review the title documents.</p></section>
      {manifest && <section className={S} id="viewer"><h2 className={`${H} mb-5`}>Explore in 3D</h2><Viewer scope={`listing:${c.id}`} manifest={manifest} /></section>}
      <section className={S}><h2 className={H}>Location</h2>{c.lat !== null ? <><p className="mb-4 mt-2 text-sm text-muted">{c.location_precision === "exact" ? "Exact location published by the seller." : "Approximate location. The agent shares the exact address."}</p><MiniMap c={c} /></> : <p className="mt-3 text-muted">The seller has not published a map location.</p>}</section>
      {sale && <section className={S}><h2 className={H}>Rental yield</h2><p className="mb-5 mt-2 text-muted">Uses this listing&rsquo;s asking price. Enter the rent you expect.</p><CalcForm name="rental_yield" fields={YIELD} preset={{ purchase_price: c.price_pkr! }} /></section>}
      {sale && <section className={S}><h2 className={H}>Mortgage estimate</h2><p className="mb-5 mt-2 text-muted">For planning only. It does not indicate approval by a lender.</p><CalcForm name="mortgage" fields={MORTGAGE} preset={{ price: c.price_pkr! }} /></section>}
    </div><div><Contact c={c} agent={c.agent} /></div></div>
    {more.length > 0 && <section className="wrap mt-24"><h2 className="h-page">Similar listings</h2><div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{more.map((x) => <ListingCard key={x.id} c={x} />)}</div></section>}</div>;
}
