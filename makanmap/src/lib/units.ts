import Decimal from "decimal.js";
export const AREA_UNITS = ["marla", "kanal", "sqft", "sqyd", "acre"] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];
export const UNIT_LABEL: Record<AreaUnit, string> = { marla: "Marla", kanal: "Kanal", sqft: "sq ft", sqyd: "sq yd", acre: "Acre" };
/** Marla size varies by authority. 1 Kanal = 20 Marla in every convention. */
export const MARLA_CONVENTIONS = [225, 250, 272.25] as const;
export const DEFAULT_MARLA = 225;

export function sqftPer(unit: AreaUnit, marla = DEFAULT_MARLA): Decimal {
  return new Decimal({ marla, kanal: marla * 20, sqft: 1, sqyd: 9, acre: 43560 }[unit]);
}
export const toSqft = (value: Decimal.Value, unit: AreaUnit, marla = DEFAULT_MARLA) => new Decimal(value).mul(sqftPer(unit, marla));
export const convertArea = (value: Decimal.Value, from: AreaUnit, to: AreaUnit, marla = DEFAULT_MARLA) => toSqft(value, from, marla).div(sqftPer(to, marla));

const trim = (d: Decimal) => d.toDecimalPlaces(2).toString();
/** PKR in the units people in Pakistan actually use. */
export function pkr(n: number | string | null | undefined): string {
  if (n === null || n === undefined) return "Price not published";
  const d = new Decimal(n), a = d.abs(), s = d.isNegative() ? "-" : "";
  if (a.gte(1e7)) return `${s}PKR ${trim(a.div(1e7))} Crore`;
  if (a.gte(1e5)) return `${s}PKR ${trim(a.div(1e5))} Lakh`;
  return `${s}PKR ${a.toDecimalPlaces(0).toNumber().toLocaleString("en-US")}`;
}
export const pkrFull = (n: number | string) => `PKR ${new Decimal(n).toDecimalPlaces(0).toNumber().toLocaleString("en-US")}`;
export const shortPkr = (n: number | null) => (n === null ? "Ask" : pkr(n).replace("PKR ", "").replace(" Crore", " Cr").replace(" Lakh", " Lac"));
export const areaText = (v: number | string | null, u: AreaUnit | null) => (v === null || !u ? null : `${new Decimal(v).toString()} ${UNIT_LABEL[u]}`);
/** "4 crore", "80 lac", "2.5cr", "80,000" → rupees */
export function parsePkr(text: string): number | null {
  const m = text.toLowerCase().replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(crores?|karor|cr|lakhs?|lacs?|million|k|hazar)?\b/);
  if (!m) return null;
  const u = m[2] ?? "";
  const mult = /^(cr|karor)/.test(u) ? 1e7 : /^la/.test(u) ? 1e5 : u === "million" ? 1e6 : u === "k" || u === "hazar" ? 1e3 : 1;
  return new Decimal(m[1]).mul(mult).toDecimalPlaces(0).toNumber();
}
export const ago = (d: string) => { const n = Math.floor((Date.now() - +new Date(d)) / 864e5); return n < 1 ? "today" : n === 1 ? "yesterday" : `${n} days ago`; };
