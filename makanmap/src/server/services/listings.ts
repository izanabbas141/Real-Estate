import { AppError } from "@/lib/errors";
import { searchHref, type Filters } from "@/lib/filters";
import type { Card, CompareResult, SearchResult } from "@/lib/types";
import { areaText, pkr, toSqft } from "@/lib/units";
import { q } from "../db";
import { iso } from "../util";

const SELECT = `SELECT l.*, EXISTS(SELECT 1 FROM viewer_manifests v WHERE v.listing_id=l.id) has_3d,
  COALESCE((SELECT array_agg(e.scope ORDER BY e.scope) FROM verification_evidence e WHERE e.listing_id=l.id),'{}') verified,
  COALESCE((SELECT json_agg(json_build_object('url',m.url,'alt',m.alt,'illustrative',m.illustrative) ORDER BY m.position) FROM listing_media m WHERE m.listing_id=l.id AND m.kind='image'),'[]') images
  FROM listings l`;

/** Public shape. Coordinates are rounded to the precision the seller agreed to publish. */
function card(r: Record<string, unknown>): Card {
  const p = r.location_precision === "exact" ? 6 : r.location_precision === "street" ? 3 : 2;
  const c = (v: unknown) => (v === null ? null : Number(Number(v).toFixed(p)));
  const out = { ...r, lat: c(r.lat), lng: c(r.lng), listed_at: iso(r.listed_at), updated_at: iso(r.updated_at) } as unknown as Card & { signature?: boolean };
  delete out.signature;
  return out;
}

function where(f: Filters) {
  const w = ["l.status='active'"], p: unknown[] = [];
  const add = (sql: string, v: unknown) => { p.push(v); w.push(sql.replaceAll("?", `$${p.length}`)); };
  const like = (s: string) => `%${s.replace(/[%_\\]/g, "\\$&")}%`;
  if (f.listing_type) add("l.listing_type=?", f.listing_type);
  if (f.category) add("l.category=?", f.category);
  if (f.city) add("lower(l.city)=lower(?)", f.city);
  if (f.area) add("(l.area ILIKE ? OR l.society ILIKE ?)", like(f.area));
  if (f.society) add("(l.society ILIKE ? OR l.area ILIKE ?)", like(f.society));
  if (f.property_type) add("l.property_type=?", f.property_type);
  if (f.minimum_price !== undefined) add("l.price_pkr>=?", f.minimum_price);
  if (f.maximum_price !== undefined) add("l.price_pkr<=?", f.maximum_price);
  if (f.bedrooms !== undefined) add("l.bedrooms=?", f.bedrooms);
  if (f.bathrooms !== undefined) add("l.bathrooms>=?", f.bathrooms);
  // Marla and Kanal are compared in Marla so a "5 Marla" home matches under any local convention.
  const u = f.area_unit ?? "marla", local = u === "marla" || u === "kanal", k = u === "kanal" ? 20 : 1;
  const bound = (v: number, op: string) => local ? add(`l.plot_sqft/l.marla_sqft ${op} ?::numeric`, v * k + (op === ">=" ? -0.01 : 0.01)) : add(`l.plot_sqft ${op} ?::numeric`, toSqft(v, u).add(op === ">=" ? -0.5 : 0.5).toNumber());
  if (f.minimum_area !== undefined) bound(f.minimum_area, ">=");
  if (f.maximum_area !== undefined) bound(f.maximum_area, "<=");
  if (f.furnished) add("l.furnished=?", f.furnished);
  if (f.possession_status) add("l.possession=?", f.possession_status);
  if (f.verified_only) w.push("EXISTS(SELECT 1 FROM verification_evidence e WHERE e.listing_id=l.id)");
  if (f.has_3d_model) w.push("EXISTS(SELECT 1 FROM viewer_manifests v WHERE v.listing_id=l.id)");
  if (f.bounds) { const [s, we, n, e] = f.bounds.split(",").map(Number); add("l.lat>=?", s); add("l.lng>=?", we); add("l.lat<=?", n); add("l.lng<=?", e); }
  return { sql: w.join(" AND "), p };
}
const ORDER = { newest: "l.updated_at DESC", price_asc: "l.price_pkr ASC NULLS LAST", price_desc: "l.price_pkr DESC NULLS LAST", area_desc: "l.plot_sqft DESC NULLS LAST" };

async function count(f: Filters) {
  const { sql, p } = where(f);
  return Number((await q<{ n: number }>(`SELECT count(*)::int n FROM listings l WHERE ${sql}`, p))[0].n);
}
export async function searchListings(f: Filters): Promise<SearchResult> {
  const { sql, p } = where(f), size = f.page_size ?? 12, page = f.page ?? 1;
  const total = await count(f);
  const rows = await q(`${SELECT} WHERE ${sql} ORDER BY ${ORDER[f.sort_by ?? "newest"]}, l.id LIMIT ${size} OFFSET ${(page - 1) * size}`, p);
  const suggestions: SearchResult["suggestions"] = [];
  if (total === 0) {
    // Suggest one relaxation at a time. Nothing is applied until the person picks it.
    const tries: [string, (keyof Filters)[]][] = [["Search anywhere on the map", ["bounds"]], ["Remove the price limit", ["minimum_price", "maximum_price"]], ["Any plot size", ["minimum_area", "maximum_area", "area_unit"]], ["Any number of bedrooms", ["bedrooms"]], ["All areas in the city", ["area", "society"]], ["Any property type", ["property_type"]], ["Include unverified listings", ["verified_only"]], ["Include homes without 3D", ["has_3d_model"]], ["Any furnishing", ["furnished"]], ["All cities", ["city", "area", "society"]]];
    for (const [label, keys] of tries) {
      if (suggestions.length === 3 || !keys.some((k) => f[k] !== undefined)) continue;
      const g = { ...f, page: undefined }; for (const k of keys) delete g[k];
      const n = await count(g); if (n) suggestions.push({ label, filters: g, total: n });
    }
  }
  return { items: rows.map(card), total, page, pages: Math.max(1, Math.ceil(total / size)), filters: f, href: searchHref(f), suggestions };
}
export async function getListings(ids: number[]): Promise<Card[]> {
  if (!ids.length) return [];
  const rows = (await q(`${SELECT} WHERE l.id=ANY($1::int[]) AND l.status IN ('active','expired','archived')`, [ids])).map(card);
  return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}
export async function getListing(id: number) {
  const [c] = Number.isInteger(id) ? await getListings([id]) : [];
  if (!c) throw new AppError("NOT_FOUND", `Listing #${id} was not found.`);
  const [media, evidence, agent] = await Promise.all([
    q<{ kind: string; url: string; alt: string; illustrative: boolean }>("SELECT kind,url,alt,illustrative FROM listing_media WHERE listing_id=$1 AND kind<>'image' ORDER BY position", [id]),
    q<{ scope: string; evidence: string; checked_at: Date }>("SELECT scope,evidence,checked_at FROM verification_evidence WHERE listing_id=$1 ORDER BY scope", [id]),
    q<{ id: string; name: string; agency: string | null; whatsapp: string | null; verification_scope: string | null; city: string }>("SELECT id,name,agency,whatsapp,verification_scope,city FROM agents WHERE id=$1", [c.agent_id]),
  ]);
  return { ...c, media, evidence: evidence.map((e) => ({ ...e, checked_at: iso(e.checked_at) })), agent: agent[0] ?? null };
}
export async function similar(c: Card, n = 3) {
  const rows = await q(`${SELECT} WHERE l.status='active' AND l.id<>$1 AND l.listing_type=$2 AND l.category=$3 ORDER BY (l.city=$4) DESC, (l.property_type=$5) DESC, abs(COALESCE(l.price_pkr,0)-$6::bigint) LIMIT ${n}`, [c.id, c.listing_type, c.category, c.city, c.property_type, c.price_pkr ?? 0]);
  return rows.map(card);
}
export async function signature() { return (await q(`${SELECT} WHERE l.status='active' AND l.signature ORDER BY l.price_pkr DESC NULLS LAST LIMIT 6`)).map(card); }
export async function cityCounts() { return q<{ city: string; n: number }>("SELECT city, count(*)::int n FROM listings WHERE status='active' GROUP BY city"); }

export async function compareListings(ids: number[]): Promise<CompareResult> {
  const uniq = [...new Set(ids)];
  if (uniq.length < 2 || uniq.length > 4) throw new AppError("INVALID_INPUT", "Choose between 2 and 4 properties to compare.");
  const items = await getListings(uniq);
  if (items.length !== uniq.length) throw new AppError("NOT_FOUND", `Listing ${uniq.filter((i) => !items.some((x) => x.id === i)).map((i) => "#" + i).join(", ")} was not found.`);
  const row = (label: string, fn: (c: Card) => string | null) => { const values = items.map(fn); return { label, values, differs: new Set(values).size > 1 }; };
  const rate = (c: Card) => (c.price_pkr && Number(c.covered_sqft) > 0 ? `PKR ${Math.round(c.price_pkr / Number(c.covered_sqft)).toLocaleString("en-US")}` : null);
  return {
    items,
    rows: [
      row("Asking price", (c) => (c.price_pkr === null ? null : pkr(c.price_pkr) + (c.listing_type === "rent" ? ` / ${c.rent_period ?? "month"}` : ""))),
      row("Price per covered sq ft", rate),
      row("Plot size", (c) => areaText(c.plot_value, c.plot_unit)),
      row("Plot in sq ft", (c) => (c.plot_sqft ? Number(c.plot_sqft).toLocaleString("en-US") : null)),
      row("Covered area", (c) => (c.covered_sqft ? `${Number(c.covered_sqft).toLocaleString("en-US")} sq ft` : null)),
      row("Bedrooms", (c) => c.bedrooms?.toString() ?? null), row("Bathrooms", (c) => c.bathrooms?.toString() ?? null),
      row("Location", (c) => `${c.area}, ${c.city}`), row("Facilities", (c) => c.amenities.join(", ") || null), row("Condition", (c) => c.condition),
      row("Verified", (c) => c.verified.join(", ") || "No checks recorded"), row("Listed", (c) => `${Math.max(0, Math.floor((Date.now() - +new Date(c.listed_at)) / 864e5))} days ago`), row("3D model", (c) => (c.has_3d ? "Available" : "Not available")),
    ],
    notes: [...(new Set(items.map((i) => i.listing_type)).size > 1 ? ["This mixes sale and rental prices, so prices are not directly comparable."] : []), "Prices are asking prices, not confirmed sale prices."],
  };
}
export async function rentComparables(city: string, area: string, type: string) {
  return q<{ id: string; price_pkr: number; bedrooms: number | null; covered_sqft: string | null; source: string }>("SELECT id,price_pkr,bedrooms,covered_sqft,source FROM comparables WHERE kind='rent' AND city=$1 AND area=$2 AND property_type=$3 ORDER BY observed_on DESC LIMIT 10", [city, area, type]);
}
export async function saleComparables(city: string, area: string, type: string, ids?: string[]) {
  const r = await q("SELECT id,kind,price_pkr,covered_sqft,condition,area,observed_on,source FROM comparables WHERE kind<>'rent' AND city=$1 AND area=$2 AND property_type=$3 AND ($4::text[] IS NULL OR id=ANY($4)) ORDER BY observed_on DESC LIMIT 12", [city, area, type, ids?.length ? ids : null]);
  return r.map((c) => ({ ...c, observed_on: iso(c.observed_on).slice(0, 10) })) as never as import("@/lib/calc").Comp[];
}
