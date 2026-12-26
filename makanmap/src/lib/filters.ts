import { z } from "zod";
import { AREA_UNITS } from "./units";

export const CITIES = ["Islamabad", "Lahore", "Karachi", "Rawalpindi", "Multan", "Faisalabad", "Peshawar"] as const;
export const PROPERTY_TYPES = ["house", "apartment", "penthouse", "farmhouse", "plot", "office", "shop", "warehouse"] as const;
export const COMMERCIAL_TYPES = ["office", "shop", "warehouse"] as const;
export const SORTS = ["newest", "price_asc", "price_desc", "area_desc"] as const;
export const SORT_LABEL: Record<(typeof SORTS)[number], string> = { newest: "Recently updated", price_asc: "Price: low to high", price_desc: "Price: high to low", area_desc: "Plot: largest first" };

const num = z.coerce.number().finite().nonnegative().optional();
const flag = z.union([z.boolean(), z.enum(["true", "false", "1"]).transform((v) => v !== "false")]).optional();
/** One filter schema for the URL, search form, map, saved searches and AI tool. */
export const filterSchema = z.object({
  listing_type: z.enum(["sale", "rent"]).optional().describe("sale or rent"),
  category: z.enum(["residential", "commercial"]).optional(),
  city: z.string().trim().max(60).optional().describe("City name in English, e.g. Islamabad"),
  area: z.string().trim().max(80).optional().describe("Sector, phase or neighbourhood, e.g. DHA Phase 6, F-7"),
  society: z.string().trim().max(80).optional().describe("Housing society, e.g. DHA, Bahria Town"),
  property_type: z.enum(PROPERTY_TYPES).optional(),
  minimum_price: num.describe("PKR. 1 lakh = 100000, 1 crore = 10000000"),
  maximum_price: num.describe("PKR. 1 lakh = 100000, 1 crore = 10000000"),
  bedrooms: num.describe("Exact bedroom count"),
  bathrooms: num.describe("Minimum bathroom count"),
  minimum_area: num.describe("Plot size in area_unit. For an exact size set minimum and maximum to the same value"),
  maximum_area: num,
  area_unit: z.enum(AREA_UNITS).optional(),
  furnished: z.enum(["furnished", "semi", "unfurnished"]).optional(),
  possession_status: z.enum(["ready", "under_construction"]).optional(),
  verified_only: flag,
  has_3d_model: flag,
  bounds: z.string().regex(/^-?[\d.]+(,-?[\d.]+){3}$/).optional().describe("Map bounds south,west,north,east"),
  sort_by: z.enum(SORTS).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  page_size: z.coerce.number().int().min(1).max(50).optional(),
});
export type Filters = z.infer<typeof filterSchema>;

export function parseFilters(input: Record<string, unknown>): Filters {
  const clean = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== "" && v !== undefined && v !== null));
  const r = filterSchema.safeParse(clean);
  if (r.success) return r.data;
  for (const i of r.error.issues) delete clean[String(i.path[0])];
  return filterSchema.parse(clean);
}
export function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== false && k !== "page_size" && !(k === "page" && v === 1)) p.set(k, String(v));
  return p.toString();
}
/** Page that owns a filter set: Buy, Rent or Commercial. */
export function searchHref(f: Filters): string {
  const { listing_type, category, ...rest } = f;
  if (category === "commercial") { const s = toQuery({ listing_type, ...rest }); return "/commercial" + (s ? `?${s}` : ""); }
  const s = toQuery(rest);
  return (listing_type === "rent" ? "/rent" : "/buy") + (s ? `?${s}` : "");
}
