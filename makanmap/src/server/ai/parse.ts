import type { Filters } from "@/lib/filters";
import type { AreaUnit } from "@/lib/units";
import { parsePkr } from "@/lib/units";

export type Lang = "en" | "roman" | "ur";
const URDU: [RegExp, string][] = [[/اسلام\s?آباد/g, "islamabad"], [/لاہور/g, "lahore"], [/کراچی/g, "karachi"], [/راولپنڈی|پنڈی/g, "rawalpindi"], [/ملتان/g, "multan"], [/فیصل\s?آباد/g, "faisalabad"], [/پشاور/g, "peshawar"], [/مرلہ|مرلے/g, "marla"], [/کنال/g, "kanal"], [/کروڑ/g, "crore"], [/لاکھ/g, "lakh"], [/گھر|مکان/g, "house"], [/فلیٹ|اپارٹمنٹ/g, "apartment"], [/کرایہ|کرائے|کرایے/g, "rent"], [/تک|سے کم/g, "tak"], [/بیڈ\s?رومز?|کمرے|کمروں/g, "bedroom"], [/موازنہ|مقابلہ/g, "compare"], [/دکھائیں|دکھاؤ|دکھائے|تلاش/g, "find"], [/کچن|باورچی خانہ/g, "kitchen"], [/گراؤنڈ فلور/g, "ground floor"], [/پہلی منزل/g, "first floor"], [/دوسری منزل/g, "second floor"], [/محفوظ/g, "save"], [/دونوں/g, "dono"], [/دکان/g, "shop"], [/دفتر/g, "office"], [/قیمت/g, "price"], [/ماہانہ/g, "monthly"]];
export function normalise(t: string) {
  let s = t.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  for (const [r, w] of URDU) s = s.replace(r, ` ${w} `);
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}
export function language(t: string): Lang {
  if (/[\u0600-\u06FF]/.test(t)) return "ur";
  return /\b(mein|mai|ka|ki|ke|ko|hai|hain|karo|kar|dikhao|dikhaen|chahiye|tak|ghar|makan|kitn[aei]|kaunsa|aur|se|iski|iska|ye|yeh|dono|ab|batao|do|lo|mujhe|haan)\b/i.test(t.replace(/\b(do|se)\b(?= (i|you|we|they)\b)/gi, "")) ? "roman" : "en";
}
const TYPES: [RegExp, Filters["property_type"]][] = [[/\bpent ?house/, "penthouse"], [/\bfarm ?house/, "farmhouse"], [/\b(apartments?|flats?)\b/, "apartment"], [/\b(offices?|daftar)\b/, "office"], [/\b(shops?|dukan|dukaan)\b/, "shop"], [/\b(warehouse|godown)\b/, "warehouse"], [/\bplots?\b/, "plot"], [/\b(house|houses|home|homes|ghar|makan|makaan|villa|kothi)\b/, "house"]];
const CITY: [RegExp, string][] = [[/\b(islamabad|isb|isl)\b/, "Islamabad"], [/\b(lahore|lhr)\b/, "Lahore"], [/\b(karachi|khi)\b/, "Karachi"], [/\b(rawalpindi|pindi)\b/, "Rawalpindi"], [/\bmultan\b/, "Multan"], [/\b(faisalabad|fsd)\b/, "Faisalabad"], [/\b(peshawar|psh)\b/, "Peshawar"]];
const AREA = /\b((?:dha|defen[cs]e)(?: phase \d+)?|bahria town(?: phase \d+)?|johar town|gulberg|clifton|blue area|hayatabad|canal road|bedian road|cantt|[a-i]-?\d{1,2}(?:\/\d)?)\b/;
const N = String.raw`(\d[\d,]*(?:\.\d+)?)`, MONEY = String.raw`${N}\s*(crores?|karor|cr|lakhs?|lacs?|million)\b`;

export function extractFilters(t: string): Filters {
  const f: Filters = {};
  for (const [r, c] of CITY) if (r.test(t)) { f.city = c; break; }
  const a = t.match(AREA)?.[1];
  if (a) f.area = /^[a-i]-?\d/.test(a) ? a.toUpperCase().replace(/^([A-I])-?/, "$1-") : a.replace(/defen[cs]e/, "dha").replace(/\b\w/g, (c) => c.toUpperCase()).replace(/^Dha/, "DHA");
  for (const [r, ty] of TYPES) if (r.test(t)) { f.property_type = ty; break; }
  if (["office", "shop", "warehouse"].includes(f.property_type ?? "") || /\bcommercial\b/.test(t)) f.category = "commercial";
  if (/\b(rent|rental|kiraye|kiraya|kiraey|lease)\b/.test(t)) f.listing_type = "rent";
  else if (/\b(buy|sale|kharid\w*|purchase|bikau)\b/.test(t)) f.listing_type = "sale";
  const size = t.match(new RegExp(String.raw`${N}(?:\s*(?:-|to|se)\s*${N})?\s*(marla|kanal|sq\.? ?(?:ft|feet)|square (?:feet|foot|yards?)|sq\.? ?(?:yd|yards?)|gaz|acres?)\b`));
  if (size) {
    const u = size[3]; f.area_unit = (u === "marla" || u === "kanal" ? u : /acre/.test(u) ? "acre" : /y|gaz/.test(u) ? "sqyd" : "sqft") as AreaUnit;
    f.minimum_area = Number(size[1].replace(/,/g, "")); f.maximum_area = Number((size[2] ?? size[1]).replace(/,/g, ""));
  }
  const range = t.match(new RegExp(String.raw`${N}\s*(crores?|cr|lakhs?|lacs?)?\s*(?:-|to|and|se)\s*${MONEY}`));
  const one = [...t.matchAll(new RegExp(MONEY, "g"))];
  if (range) { f.minimum_price = parsePkr(`${range[1]} ${range[2] ?? range[4]}`)!; f.maximum_price = parsePkr(`${range[3]} ${range[4]}`)!; }
  else if (one.length) {
    const v = parsePkr(one[0][0])!, before = t.slice(0, one[0].index), after = t.slice(one[0].index! + one[0][0].length);
    if (/\b(above|over|minimum|at least|more than|from)\s*(rs\.?|pkr)?\s*$/.test(before) || /^\s*(se zyada|se upar|\+|plus)/.test(after)) f.minimum_price = v; else f.maximum_price = v;
  } else if (f.listing_type === "rent") { const r = t.match(/\b(?:under|below|max|tak)\s*(?:rs\.?|pkr)?\s*([\d,]{4,}|\d+\s*k)\b|\b([\d,]{4,}|\d+\s*k)\s*tak\b/); if (r) f.maximum_price = parsePkr(r[1] ?? r[2])!; }
  const b = t.match(/(\d+)\s*-?\s*(?:bed\w*|bhk|kamr\w+)/); if (b) f.bedrooms = Number(b[1]);
  const ba = t.match(/(\d+)\s*-?\s*(?:bath\w*|washrooms?)/); if (ba) f.bathrooms = Number(ba[1]);
  if (/semi[- ]?furnished/.test(t)) f.furnished = "semi"; else if (/unfurnished/.test(t)) f.furnished = "unfurnished"; else if (/\bfurnished/.test(t)) f.furnished = "furnished";
  if (/\bverified\b/.test(t)) f.verified_only = true;
  if (/\b(3d|walkthrough)\b/.test(t)) f.has_3d_model = true;
  if (/\bcheapest|sab se sast/.test(t)) f.sort_by = "price_asc";
  return f;
}
export interface Rough { filters: Filters; wantsNew: boolean }
/** A follow-up that names no place or type refines the previous search. */
export function mergeFilters(t: string, prev?: Filters): Filters {
  const f = extractFilters(t);
  if (prev && !f.city && !f.area && !f.property_type && Object.keys(f).length) {
    const base = { ...prev, page: undefined }; if (f.maximum_price !== undefined || f.minimum_price !== undefined) { delete base.maximum_price; delete base.minimum_price; }
    return { ...base, ...f };
  }
  return { ...f, listing_type: f.listing_type ?? "sale" };
}
export function monthlyRent(t: string): number | null {
  const m = t.match(new RegExp(String.raw`(?:rent|kiraya|kiraye)\D{0,14}${N}\s*(lakhs?|lacs?|k|hazar)?`)) ?? t.match(new RegExp(String.raw`${N}\s*(lakhs?|lacs?|k|hazar)?\s*(?:monthly|rent|kiraya|per month)`));
  return m ? parsePkr(`${m[1]} ${m[2] ?? ""}`) : null;
}
/** "tomorrow 5pm", "kal 5 baje", "2027-01-04 17:00" as Pakistan local time. */
export function visitWhen(t: string, now = Date.now()): string | null {
  const iso = t.match(/(\d{4}-\d{2}-\d{2})[ t]+(\d{1,2}):?(\d{2})?/);
  if (iso) return `${iso[1]}T${iso[2].padStart(2, "0")}:${iso[3] ?? "00"}`;
  const plus = /\b(tomorrow|kal)\b/.test(t) ? 1 : /\b(parson|parso)\b/.test(t) ? 2 : /\b(today|aaj)\b/.test(t) ? 0 : null;
  const h = t.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|bajay)/);
  if (plus === null || !h) return null;
  let hour = Number(h[1]); if ((h[3] === "pm" || (h[3].startsWith("baj") && hour < 9)) && hour < 12) hour += 12;
  return `${new Date(now + 5 * 36e5 + plus * 864e5).toISOString().slice(0, 10)}T${String(hour).padStart(2, "0")}:${h[2] ?? "00"}`;
}
