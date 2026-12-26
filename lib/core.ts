import D from "decimal.js";
import { z } from "zod";
export const cities = [
    "Islamabad",
    "Lahore",
    "Karachi",
    "Rawalpindi",
    "Multan",
    "Faisalabad",
    "Peshawar",
  ],
  types = [
    "House",
    "Apartment",
    "Villa",
    "Penthouse",
    "Farmhouse",
    "Office",
    "Shop",
    "Warehouse",
    "Plot",
  ];
export const units = (m = 225): Record<string, number> => ({
  Marla: m,
  Kanal: m * 20,
  "Sq ft": 1,
  "Sq yd": 9,
  Acre: 43560,
});
export const money = (n: number) =>
  "PKR " +
  (n >= 1e7
    ? +(n / 1e7).toFixed(4) + " Crore"
    : n >= 1e5
      ? +(n / 1e5).toFixed(3) + " Lac"
      : n.toLocaleString("en-US"));
export const calcs: Record<string, string[]> = {
  Yield: ["Purchase", "Monthly rent", "Annual expenses", "Tax", "Maintenance"],
  Mortgage: ["Purchase", "Down payment", "Annual rate", "Years"],
  ROI: [
    "Purchase",
    "Resale",
    "Renovation",
    "Transaction",
    "Holding",
    "Other",
    "Months",
  ],
  MAO: [
    "ARV",
    "Investor percent",
    "Repairs",
    "Other",
    "Assignment",
    "Wholesale",
  ],
  Construction: ["Total covered sqft", "Rate per sqft", "Extras", "Floors"],
  Area: ["Quantity", "Marla sqft"],
  ARV: ["Repairs", "Adjustment"],
};
export function arv(subject: any, comps: any[], values: any) {
  let filtered = comps.filter(
    (x) =>
      x.id !== subject.id &&
      x.city === subject.city &&
      x.area === subject.area &&
      x.type === subject.type &&
      x.sqft >= subject.sqft * 0.8 &&
      x.sqft <= subject.sqft * 1.2,
  );
  let confirmed = filtered.filter((x) => x.sale && x.evidence);
  let adjustment = new D(values.Adjustment || 0),
    repairs = new D(values.Repairs || 0);
  if (
    !adjustment.isFinite() ||
    !repairs.isFinite() ||
    repairs.lt(0) ||
    adjustment.lt(-100) ||
    adjustment.gt(100)
  )
    throw Error("Check repairs and adjustment percent");
  let prices = confirmed.map((x) =>
    new D(x.sale)
      .div(x.sqft)
      .mul(subject.sqft)
      .mul(adjustment.div(100).plus(1))
      .round(),
  );
  return {
    Subject:
      subject.title + " · " + subject.area + " · " + subject.sqft + " ft²",
    ...Object.fromEntries(
      filtered.map((x) => [
        "#" +
          x.id +
          " · " +
          x.sqft +
          " ft² · " +
          (x.condition || "condition unknown"),
        x.sale && x.evidence
          ? "Sold " + money(+x.sale)
          : "Ask " + money(x.price),
      ]),
    ),
    Method:
      "Same area and type, size within 20%. Sold price per ft² × subject area × (1 + adjustment %).",
    "Repairs (separate from ARV)": repairs.toNumber(),
    "Adjustment %": adjustment.toNumber(),
    "ARV range":
      prices.length < 3
        ? "Insufficient comparable sales. At least three documented sales required."
        : money(D.min(...prices).toNumber()) +
          " – " +
          money(D.max(...prices).toNumber()) +
          " · limited confidence, condition not independently assessed",
  };
}
export function calculate(k: string, b: any) {
  function val(key: string, optional = false) {
    let x = b[key];
    if (x == null || x === "") {
      if (optional) return new D(0);
      throw Error("Enter " + key);
    }
    if (!/^\d{1,15}(\.\d{1,8})?$/.test(String(x)))
      throw Error("Invalid " + key);
    return new D(x);
  }
  function pos(key: string) {
    let x = val(key);
    if (x.lte(0)) throw Error(key + " must exceed zero");
    return x;
  }
  const opt = (key: string) => val(key, true),
    out = (x: D) => x.toDecimalPlaces(2).toNumber();
  if (k === "Area") {
    let u = units(pos("Marla sqft").toNumber()),
      s = pos("Quantity").mul(u[b.unit || "Marla"]);
    return {
      "Quantity × unit factor → square feet": out(s),
      ...Object.fromEntries(
        Object.entries(u).map(([key, v]) => [key, out(s.div(v))]),
      ),
    };
  }
  if (k === "Construction")
    return {
      "Total covered sqft × rate + extras (PKR)": out(
        pos("Total covered sqft").mul(pos("Rate per sqft")).plus(opt("Extras")),
      ),
    };
  if (k === "MAO") {
    let f = val("Investor percent");
    if (f.gt(100)) throw Error("Percent exceeds 100");
    let m = pos("ARV")
      .mul(f)
      .div(100)
      .minus(val("Repairs"))
      .minus(opt("Other"));
    return {
      "Investor MAO = ARV × share − repairs − other": out(m),
      "Seller maximum = MAO − assignment − wholesale": out(
        m.minus(opt("Assignment")).minus(opt("Wholesale")),
      ),
    };
  }
  if (k === "ARV")
    return {
      "Comparable sales":
        "Insufficient confirmed sales for a reliable range. Asking prices are excluded.",
    };
  let p = pos("Purchase");
  if (k === "Yield") {
    let r = val("Monthly rent").mul(12),
      e = opt("Annual expenses").plus(opt("Tax")).plus(opt("Maintenance"));
    return {
      "Annual rent = monthly × 12": out(r),
      "Gross % = annual / purchase × 100": out(r.div(p).mul(100)),
      "Total costs": out(e),
      "Net % = (annual − costs) / purchase × 100": out(
        r.minus(e).div(p).mul(100),
      ),
    };
  }
  if (k === "ROI") {
    let r = val("Resale"),
      t = p
        .plus(opt("Renovation"))
        .plus(opt("Transaction"))
        .plus(opt("Holding"))
        .plus(opt("Other"));
    return {
      "Investment / break-even = purchase + costs": out(t),
      "Gross = resale − purchase": out(r.minus(p)),
      "Profit = resale − investment": out(r.minus(t)),
      "ROI % = profit / investment × 100": out(r.minus(t).div(t).mul(100)),
      Months: pos("Months").toNumber(),
    };
  }
  if (k !== "Mortgage") throw Error("Unknown calculator");
  let a = p.minus(val("Down payment")),
    r = val("Annual rate").div(1200),
    n = pos("Years").mul(12);
  if (a.lt(0) || !n.isInteger() || n.gt(1200))
    throw Error("Check term and down payment");
  let m = r.isZero()
    ? a.div(n)
    : a.mul(r).div(new D(1).minus(r.plus(1).pow(n.neg())));
  return {
    Principal: out(a),
    "Monthly = Pr / (1 − (1+r)^−n), or P/n": out(m),
    Repayments: out(m.mul(n)),
    "Financing cost excluding fees": out(m.mul(n).minus(a)),
  };
}
export const schema = z.object({
  title: z.string().trim().min(3).max(120),
  city: z.enum(cities),
  area: z.string().trim().min(2),
  type: z.enum(types),
  deal: z.enum(["Buy", "Rent"]),
  price: z.coerce.number().positive().max(1e14),
  sqft: z.coerce.number().positive(),
  beds: z.coerce.number().int().nonnegative(),
  baths: z.coerce.number().int().nonnegative(),
  description: z.string(),
  amenities: z.string(),
  furnished: z.enum(["Yes", "No"]),
  possession: z.enum(["Ready", "Planned"]),
  lat: z.number().min(23).max(38).optional(),
  lng: z.number().min(60).max(78).optional(),
  photo: z.uuid().optional(),
  plan: z.uuid().optional(),
  model: z.uuid().optional(),
  document: z.uuid().optional(),
});
export function search(rows: any[], f: any) {
  let factor = units(+f.marla || 225)[f.unit || "Marla"],
    eq = (p: any, k: string) => !f[k] || String(p[k]) === String(f[k]);
  let a = rows.filter(
    (p) =>
      [
        "city",
        "type",
        "deal",
        "beds",
        "baths",
        "furnished",
        "possession",
      ].every((k) => eq(p, k)) &&
      (!f.commercial || types.slice(5, 8).includes(p.type)) &&
      (!f.area || p.area.toLowerCase().includes(f.area.toLowerCase())) &&
      (!f.min || p.price >= +f.min) &&
      (!f.max || p.price <= +f.max) &&
      (!f.size || p.sqft >= +f.size * factor) &&
      (!f.to || p.sqft <= +f.to * factor) &&
      (!f.verified || p.verification) &&
      (!f.model || p.model) &&
      (!f.bounds || inside(p, f.bounds)),
  );
  return f.sort === "Lowest"
    ? a.sort((a, b) => a.price - b.price)
    : f.sort === "Highest"
      ? a.sort((a, b) => b.price - a.price)
      : a;
}
function inside(p: any, s: string) {
  let [w, b, e, n] = s.split(",").map(Number);
  return p.lat != null && p.lng >= w && p.lng <= e && p.lat >= b && p.lat <= n;
}
export function parse(input: string, prior: any = {}) {
  let t = input
    .toLowerCase()
    .replaceAll(",", "")
    .replace(/[۰-۹]/g, (x) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(x)));
  for (let [k, v] of Object.entries({
    "اسلام آباد": "islamabad",
    لاہور: "lahore",
    کراچی: "karachi",
    راولپنڈی: "rawalpindi",
    گھر: "house",
    کروڑ: "crore",
    مرلہ: "marla",
    لاکھ: "lac",
    کرایہ: "rent",
    بیڈروم: "bedroom",
    "ڈی ایچ اے": "dha",
  }))
    t = t.replaceAll(k, v);
  let f: any = { ...prior },
    city = cities.find((c) => t.includes(c.toLowerCase())),
    type = types.find((c) => t.includes(c.toLowerCase()));
  if (city) {
    if (city !== f.city) delete f.area;
    f.city = city;
  }
  if (type || /ghar|flat/.test(t))
    f.type = type || (/ghar/.test(t) ? "House" : "Apartment");
  if (/rent|kiray/.test(t)) f.deal = "Rent";
  else if (/buy|sale|khareed/.test(t)) f.deal = "Buy";
  let area = t.match(/dha(?: phase \d+)?|[fg]-\d+|bahria town|gulberg/)?.[0];
  if (area) f.area = area;
  for (let [_, num, u] of t.matchAll(
    /([\d.]+)\s*-?\s*(crore|cr\b|lac|lakh|bed|bhk|bath|marla|kanal|sq ft|sq yd|acre)/g,
  )) {
    if (/^(cr|la)/.test(u))
      f[/above|minimum/.test(t) ? "min" : "max"] = String(
        +num * (u.startsWith("cr") ? 1e7 : 1e5),
      );
    else if (/bed|bhk|bath/.test(u)) f[u === "bath" ? "baths" : "beds"] = num;
    else {
      f.unit = Object.keys(units()).find((x) => x.toLowerCase() === u);
      f.size = f.to = num;
    }
  }
  if (t.includes("3d")) f.model = "1";
  if (t.includes("verified")) f.verified = "1";
  if (t.includes("furnished"))
    f.furnished = t.includes("unfurnished") ? "No" : "Yes";
  if (t.includes("cheapest")) f.sort = "Lowest";
  return f;
}
export const manifest = {
  version: "1",
  floor: ["Ground", "First"],
  room: ["Kitchen", "Master bedroom", "Living room", "Balcony"],
  feature: ["Garden", "Parking"],
  unit: ["Studio", "2-bedroom"],
  view: [
    "Exterior",
    "Interior",
    "Floor plan",
    "Exploded",
    "Isometric",
    "Reset",
  ],
} as const;
export type Command = {
  [K in Exclude<keyof typeof manifest, "version">]: {
    kind: K;
    value: (typeof manifest)[K][number];
  };
}[Exclude<keyof typeof manifest, "version">];
export function command(t: string, project: boolean): Command | null {
  for (let kind of ["unit", "floor", "room", "feature", "view"] as const)
    for (let value of manifest[kind]) {
      if (kind === "unit" && !project) continue;
      if (
        t
          .toLowerCase()
          .replace("first floor", "first")
          .replace("2 bedroom", "2-bedroom")
          .replace("master bedroom", "master bedroom")
          .includes(value.toLowerCase()) &&
        (kind !== "floor" || /floor|ground/.test(t))
      )
        return { kind, value } as Command;
    }
  return null;
}
