import type { Filters } from "@/lib/filters";
import { pkr, UNIT_LABEL } from "@/lib/units";
export function filterChips(f: Filters): { key: string; label: string; clears: (keyof Filters)[] }[] {
  const o: ReturnType<typeof filterChips> = [], add = (key: string, label: string, ...clears: (keyof Filters)[]) => o.push({ key, label, clears: clears.length ? clears : [key as keyof Filters] });
  const u = UNIT_LABEL[f.area_unit ?? "marla"];
  if (f.listing_type) add("listing_type", f.listing_type === "rent" ? "For rent" : "For sale");
  if (f.city) add("city", f.city); if (f.area) add("area", f.area); if (f.society) add("society", f.society);
  if (f.property_type) add("property_type", f.property_type[0].toUpperCase() + f.property_type.slice(1));
  if (f.minimum_price !== undefined && f.maximum_price !== undefined) add("price", `${pkr(f.minimum_price)} to ${pkr(f.maximum_price)}`, "minimum_price", "maximum_price");
  else if (f.maximum_price !== undefined) add("maximum_price", `Up to ${pkr(f.maximum_price)}`); else if (f.minimum_price !== undefined) add("minimum_price", `From ${pkr(f.minimum_price)}`);
  const a = f.minimum_area, b = f.maximum_area;
  if (a !== undefined || b !== undefined) add("size", a === b ? `${a} ${u}` : a === undefined ? `Up to ${b} ${u}` : b === undefined ? `${a}+ ${u}` : `${a} to ${b} ${u}`, "minimum_area", "maximum_area", "area_unit");
  if (f.bedrooms !== undefined) add("bedrooms", `${f.bedrooms} bedrooms`); if (f.bathrooms !== undefined) add("bathrooms", `${f.bathrooms}+ bathrooms`);
  if (f.furnished) add("furnished", { furnished: "Furnished", semi: "Semi-furnished", unfurnished: "Unfurnished" }[f.furnished]);
  if (f.possession_status) add("possession_status", f.possession_status === "ready" ? "Ready to move" : "Under construction");
  if (f.verified_only) add("verified_only", "Checks recorded"); if (f.has_3d_model) add("has_3d_model", "3D model"); if (f.bounds) add("bounds", "Map area");
  return o;
}
