import Decimal from "decimal.js";
import { z } from "zod";
import { AppError } from "./errors";
import type { CalcResult } from "./types";
import { AREA_UNITS, DEFAULT_MARLA, UNIT_LABEL, convertArea, pkrFull } from "./units";

const D = (v: Decimal.Value) => new Decimal(v);
const pos = z.coerce.number().finite().positive();
const cost = z.coerce.number().finite().nonnegative();
const marla = z.coerce.number().min(200).max(300).optional().describe("Square feet per Marla (225, 250 or 272.25)");
const pct = (d: Decimal) => `${d.toDecimalPlaces(2).toString()}%`;
const line = (label: string, v: number | undefined) => ({ label, value: v === undefined ? "Not provided" : pkrFull(v) });

export const calcSchemas = {
  rental_yield: z.object({
    purchase_price: pos, monthly_rent: pos,
    annual_expenses: cost.optional().describe("Total yearly expenses EXCLUDING the separate tax and maintenance fields"),
    property_taxes: cost.optional(), maintenance_costs: cost.optional(),
  }),
  investment_roi: z.object({
    purchase_price: pos, renovation_cost: cost.optional(), transaction_costs: cost.optional(), expected_resale_price: pos,
    holding_costs: cost.optional(), other_expenses: cost.optional(), holding_months: cost.optional(),
  }),
  mao: z.object({
    after_repair_value: pos, investor_percentage: z.coerce.number().positive().max(100).describe("Percent of ARV, chosen by the user"),
    estimated_repair_cost: cost, assignment_fee: cost.optional(), other_costs: cost.optional(), wholesaling_costs: cost.optional(),
  }),
  construction_cost: z.object({
    covered_area: pos.describe("TOTAL covered square feet across all floors"), cost_per_sqft: cost.optional().describe("PKR per covered sq ft, supplied by the user"),
    number_of_floors: z.coerce.number().int().positive().optional(), construction_quality: z.string().max(40).optional(), city: z.string().max(60).optional(),
    plot_area: pos.optional(), area_unit: z.enum(AREA_UNITS).optional(), additional_costs: cost.optional(),
  }),
  area_conversion: z.object({ value: pos, from_unit: z.enum(AREA_UNITS), marla_sqft: marla }),
  mortgage: z.object({ price: pos, down_payment: cost, annual_rate: z.coerce.number().min(0).max(100).describe("Annual nominal rate in percent"), term_years: pos.max(50) }),
};
export type CalcName = keyof typeof calcSchemas;

export function rentalYield(i: z.infer<typeof calcSchemas.rental_yield>): CalcResult {
  const gross = D(i.monthly_rent).mul(12), grossY = gross.div(i.purchase_price).mul(100);
  const parts = [i.annual_expenses, i.property_taxes, i.maintenance_costs], known = parts.some((p) => p !== undefined);
  const exp = parts.reduce<Decimal>((a, b) => a.add(b ?? 0), D(0)), net = gross.sub(exp), netY = net.div(i.purchase_price).mul(100);
  return {
    name: "Rental yield",
    formula: ["Annual gross rent = monthly rent × 12", "Gross yield = annual gross rent ÷ purchase price × 100", "Net yield = (annual gross rent − annual expenses) ÷ purchase price × 100"],
    inputs: [line("Purchase price", i.purchase_price), line("Monthly rent", i.monthly_rent), line("Annual expenses", i.annual_expenses), line("Property taxes", i.property_taxes), line("Maintenance", i.maintenance_costs)],
    outputs: [{ label: "Annual gross rent", value: pkrFull(gross.toNumber()) }, { label: "Gross yield", value: pct(grossY), strong: true },
      ...(known ? [{ label: "Total annual expenses", value: pkrFull(exp.toNumber()) }, { label: "Net yield", value: pct(netY), strong: true }] : [{ label: "Net yield", value: "Add expenses to calculate" }])],
    assumptions: ["Rent is received for all 12 months.", "Taxes and maintenance are added to annual expenses once, so leave them out of the annual figure."],
    limitations: ["Excludes vacancy, financing, income tax and price changes. This is an estimate, not a promised return."],
    raw: { annual_gross_rent: gross.toNumber(), gross_yield: grossY.toDecimalPlaces(4).toNumber(), net_yield: known ? netY.toDecimalPlaces(4).toNumber() : null },
  };
}
export function investmentRoi(i: z.infer<typeof calcSchemas.investment_roi>): CalcResult {
  const total = [i.purchase_price, i.renovation_cost, i.transaction_costs, i.holding_costs, i.other_expenses].reduce<Decimal>((a, b) => a.add(b ?? 0), D(0));
  const gain = D(i.expected_resale_price).sub(i.purchase_price), net = D(i.expected_resale_price).sub(total), roi = net.div(total).mul(100);
  return {
    name: "Investment ROI",
    formula: ["Total investment = purchase + renovation + transaction + holding + other", "Gross price gain = resale − purchase", "Net profit = resale − total investment", "ROI = net profit ÷ total investment × 100"],
    inputs: [line("Purchase price", i.purchase_price), line("Renovation", i.renovation_cost), line("Transaction costs", i.transaction_costs), line("Holding costs", i.holding_costs), line("Other expenses", i.other_expenses), line("Expected resale price", i.expected_resale_price)],
    outputs: [{ label: "Total investment", value: pkrFull(total.toNumber()) }, { label: "Gross price gain", value: pkrFull(gain.toNumber()) }, { label: "Estimated net profit", value: pkrFull(net.toNumber()), strong: true }, { label: "ROI", value: pct(roi), strong: true }, { label: "Break-even resale", value: pkrFull(total.toNumber()) }],
    assumptions: [i.holding_months ? `ROI covers a ${i.holding_months}-month holding period and is not annualised.` : "Holding period not provided. ROI covers the whole period and is not annualised.", "The resale price is your assumption. Costs you left blank count as zero.", "Break-even assumes every cost is fixed."],
    limitations: ["Resale prices are uncertain. This does not predict or guarantee a profit."],
    raw: { total_investment: total.toNumber(), gross_gain: gain.toNumber(), net_profit: net.toNumber(), roi: roi.toDecimalPlaces(4).toNumber(), break_even: total.toNumber() },
  };
}
export function mao(i: z.infer<typeof calcSchemas.mao>): CalcResult {
  const inv = D(i.after_repair_value).mul(i.investor_percentage).div(100).sub(i.estimated_repair_cost).sub(i.other_costs ?? 0);
  const seller = inv.sub(i.assignment_fee ?? 0).sub(i.wholesaling_costs ?? 0);
  return {
    name: "Maximum allowable offer",
    formula: ["Investor MAO = ARV × investor % − repairs − other investor costs", "Maximum seller contract = investor MAO − assignment fee − wholesaling costs"],
    inputs: [line("After-repair value", i.after_repair_value), { label: "Investor percentage", value: `${i.investor_percentage}%` }, line("Repairs", i.estimated_repair_cost), line("Other investor costs", i.other_costs), line("Assignment fee", i.assignment_fee), line("Wholesaling costs", i.wholesaling_costs)],
    outputs: [{ label: "Investor MAO", value: pkrFull(inv.toNumber()), strong: true }, { label: "Maximum seller contract", value: pkrFull(seller.toNumber()), strong: true }],
    assumptions: ["The investor percentage is a screening assumption you control. No single percentage suits every market."],
    limitations: [inv.isNegative() || seller.isNegative() ? "The result is negative: these costs leave no room for an offer." : "The result is only as reliable as the ARV and repair estimate."],
    raw: { investor_mao: inv.toNumber(), seller_contract: seller.toNumber() },
  };
}
export function constructionCost(i: z.infer<typeof calcSchemas.construction_cost>): CalcResult {
  if (i.cost_per_sqft === undefined) throw new AppError("INVALID_INPUT", "No verified construction rate is configured. Please enter a rate per square foot from your contractor.");
  const base = D(i.covered_area).mul(i.cost_per_sqft), total = base.add(i.additional_costs ?? 0);
  return {
    name: "Construction cost",
    formula: ["Base cost = total covered sq ft × rate per sq ft", "Total = base cost + additional costs"],
    inputs: [{ label: "Total covered area", value: `${D(i.covered_area).toNumber().toLocaleString("en-US")} sq ft` }, { label: "Rate", value: `${pkrFull(i.cost_per_sqft)} per sq ft` }, { label: "Floors", value: i.number_of_floors ? String(i.number_of_floors) : "Not provided" }, { label: "Finish", value: i.construction_quality || "Not provided" }, line("Additional costs", i.additional_costs)],
    outputs: [{ label: "Base cost", value: pkrFull(base.toNumber()) }, { label: "Estimated total", value: pkrFull(total.toNumber()), strong: true }],
    assumptions: ["The rate is your figure, not a live market rate.", "Covered area already includes every floor, so it is not multiplied by the floor count."],
    limitations: ["Excludes land, approvals, design fees and price escalation unless you add them."],
    raw: { base: base.toNumber(), total: total.toNumber() },
  };
}
export function areaConversion(i: z.infer<typeof calcSchemas.area_conversion>): CalcResult {
  const m = i.marla_sqft ?? DEFAULT_MARLA, outs = AREA_UNITS.map((u) => [u, convertArea(i.value, i.from_unit, u, m)] as const);
  return {
    name: "Area conversion", formula: [`1 Marla = ${m} sq ft, 1 Kanal = 20 Marla`, "1 sq yd = 9 sq ft, 1 Acre = 43,560 sq ft"],
    inputs: [{ label: "Area", value: `${i.value} ${UNIT_LABEL[i.from_unit]}` }, { label: "Marla convention", value: `${m} sq ft` }],
    outputs: outs.map(([u, v]) => ({ label: UNIT_LABEL[u], value: v.toDecimalPlaces(4).toNumber().toLocaleString("en-US", { maximumFractionDigits: 4 }), strong: u !== i.from_unit })),
    assumptions: ["Marla size differs by authority. Confirm which one your title documents use."], limitations: [],
    raw: Object.fromEntries(outs.map(([u, v]) => [u, v.toDecimalPlaces(6).toNumber()])),
  };
}
export function mortgage(i: z.infer<typeof calcSchemas.mortgage>): CalcResult {
  const p = D(i.price).sub(i.down_payment);
  if (p.lte(0)) throw new AppError("INVALID_INPUT", "The down payment must be less than the price.");
  const n = D(i.term_years).mul(12).round(), r = D(i.annual_rate).div(1200);
  const m = r.isZero() ? p.div(n) : p.mul(r).div(D(1).sub(D(1).add(r).pow(n.neg())));
  const total = m.mul(n);
  return {
    name: "Mortgage estimate", formula: ["Monthly payment = P × r ÷ (1 − (1 + r)^−n)", "At a zero rate: P ÷ n"],
    inputs: [line("Price", i.price), line("Down payment", i.down_payment), { label: "Annual rate", value: `${i.annual_rate}%` }, { label: "Payments", value: `${n} months` }],
    outputs: [{ label: "Loan amount", value: pkrFull(p.toNumber()) }, { label: "Monthly payment", value: pkrFull(m.toNumber()), strong: true }, { label: "Total repayments", value: pkrFull(total.toNumber()) }, { label: "Financing cost", value: pkrFull(total.sub(p).toNumber()) }],
    assumptions: ["Fixed rate for the whole term. The rate is your figure, not a current bank rate."],
    limitations: ["Excludes processing fees, insurance, valuation and taxes. This does not indicate lender approval."],
    raw: { loan: p.toNumber(), monthly: m.toDecimalPlaces(2).toNumber(), total: total.toDecimalPlaces(2).toNumber(), interest: total.sub(p).toDecimalPlaces(2).toNumber() },
  };
}
const fns = { rental_yield: rentalYield, investment_roi: investmentRoi, mao, construction_cost: constructionCost, area_conversion: areaConversion, mortgage } as const;
export function runCalc(name: CalcName, input: unknown): CalcResult {
  const r = calcSchemas[name].safeParse(input);
  if (!r.success) throw new AppError("INVALID_INPUT", r.error.issues.map((i) => `${String(i.path[0]).replace(/_/g, " ")}: ${i.message}`).join("; "));
  return (fns[name] as (i: unknown) => CalcResult)(r.data);
}
export interface Comp { id: string; price_pkr: number; covered_sqft: string | null; condition: string | null; area: string; observed_on: string; source: string; kind: string }
/** Range from confirmed sales only. Asking prices are shown separately and never averaged in. */
export function arv(coveredSqft: number, area: string, repair: number | undefined, comps: Comp[], adjustmentPct = 0): CalcResult {
  const sold = comps.filter((c) => c.kind === "confirmed_sale" && Number(c.covered_sqft) > 0);
  if (sold.length < 3) throw new AppError("INSUFFICIENT_DATA", `Only ${sold.length} confirmed comparable sale${sold.length === 1 ? "" : "s"} on record for ${area}. At least 3 are needed for a range, so no valuation is shown.`);
  const rates = sold.map((c) => D(c.price_pkr).div(c.covered_sqft!)).sort((a, b) => a.cmp(b)), k = D(100).add(adjustmentPct).div(100);
  const at = (r: Decimal) => r.mul(coveredSqft).mul(k), mid = rates[Math.floor((rates.length - 1) / 2)].add(rates[Math.ceil((rates.length - 1) / 2)]).div(2);
  const round = (d: Decimal) => d.div(1e5).round().mul(1e5).toNumber(), low = round(at(rates[0])), high = round(at(rates[rates.length - 1])), median = round(at(mid));
  return {
    name: "After-repair value (range)", formula: ["Rate = confirmed sale price ÷ covered sq ft", "ARV range = lowest to highest rate × subject covered sq ft × (1 + adjustment)"],
    inputs: [{ label: "Subject covered area", value: `${coveredSqft} sq ft` }, { label: "Adjustment", value: `${adjustmentPct}%` }, line("Estimated repairs", repair),
      ...sold.map((c) => ({ label: `Confirmed sale ${c.id}`, value: `${pkrFull(c.price_pkr)} · ${Number(c.covered_sqft)} sq ft (${D(c.covered_sqft!).sub(coveredSqft).div(coveredSqft).mul(100).round()}% size difference) · ${c.condition ?? "condition unknown"} · ${c.observed_on}` }))],
    outputs: [{ label: "Estimated range", value: `${pkrFull(low)} to ${pkrFull(high)}`, strong: true }, { label: "Median estimate", value: pkrFull(median) }, { label: "Data confidence", value: sold.length >= 6 ? "Moderate" : "Low" }],
    assumptions: [`All sales are in ${area}. Condition is listed but not adjusted unless you set an adjustment.`, "Rounded to the nearest lakh."],
    limitations: ["Not a formal valuation. Asking prices are excluded from the range."], raw: { low, high, median, count: sold.length },
  };
}
