import { expect, test } from "vitest";
import { arv, runCalc, type Comp } from "@/lib/calc";
import { convertArea, parsePkr, pkr } from "@/lib/units";

test("rental yield matches the acceptance figures", () => {
  const r = runCalc("rental_yield", { purchase_price: 20000000, monthly_rent: 80000, annual_expenses: 120000 });
  expect(r.raw).toEqual({ annual_gross_rent: 960000, gross_yield: 4.8, net_yield: 4.2 });
});
test("missing expenses are not treated as zero", () => {
  const r = runCalc("rental_yield", { purchase_price: 20000000, monthly_rent: 80000 });
  expect(r.raw.net_yield).toBeNull();
  expect(r.inputs.find((i) => i.label === "Annual expenses")!.value).toBe("Not provided");
  expect(runCalc("rental_yield", { purchase_price: 20000000, monthly_rent: 80000, annual_expenses: 0 }).raw.net_yield).toBe(4.8);
});
test("taxes and maintenance are counted once", () => expect(runCalc("rental_yield", { purchase_price: 20000000, monthly_rent: 80000, annual_expenses: 60000, property_taxes: 40000, maintenance_costs: 20000 }).raw.net_yield).toBe(4.2));
test("invalid denominators and negative costs are rejected", () => {
  expect(() => runCalc("rental_yield", { purchase_price: 0, monthly_rent: 1 })).toThrow();
  expect(() => runCalc("rental_yield", { purchase_price: 100, monthly_rent: 1, annual_expenses: -5 })).toThrow();
});
test("ROI", () => expect(runCalc("investment_roi", { purchase_price: 100, renovation_cost: 10, transaction_costs: 5, holding_costs: 3, other_expenses: 2, expected_resale_price: 150 }).raw).toEqual({ total_investment: 120, gross_gain: 50, net_profit: 30, roi: 25, break_even: 120 }));
test("MAO", () => expect(runCalc("mao", { after_repair_value: 1000, investor_percentage: 75, estimated_repair_cost: 100, assignment_fee: 50 }).raw).toEqual({ investor_mao: 650, seller_contract: 600 }));
test("mortgage, including zero interest", () => {
  expect(runCalc("mortgage", { price: 12000000, down_payment: 0, annual_rate: 0, term_years: 10 }).raw).toEqual({ loan: 12000000, monthly: 100000, total: 12000000, interest: 0 });
  expect(runCalc("mortgage", { price: 100000, down_payment: 0, annual_rate: 12, term_years: 1 }).raw.monthly).toBe(8884.88);
  expect(() => runCalc("mortgage", { price: 10, down_payment: 10, annual_rate: 5, term_years: 1 })).toThrow(/down payment/);
});
test("construction ignores floor count and needs a rate", () => {
  expect(runCalc("construction_cost", { covered_area: 3000, cost_per_sqft: 5000, number_of_floors: 2, additional_costs: 100 }).raw.total).toBe(15000100);
  expect(() => runCalc("construction_cost", { covered_area: 3000 })).toThrow(/rate/);
});
test("Marla conventions", () => {
  expect(convertArea(1, "kanal", "marla", 272.25).toNumber()).toBe(20);
  expect(convertArea(5, "marla", "sqft").toNumber()).toBe(1125);
  expect(convertArea(5, "marla", "sqft", 272.25).toNumber()).toBe(1361.25);
  expect(convertArea(1, "acre", "sqyd").toNumber()).toBe(4840);
});
test("ARV uses confirmed sales only and refuses thin data", () => {
  const c = (id: string, p: number, kind = "confirmed_sale"): Comp => ({ id, price_pkr: p, covered_sqft: "1000", condition: null, area: "X", observed_on: "2026-01-01", source: "t", kind });
  expect(() => arv(1000, "X", undefined, [c("a", 1e7), c("b", 1e7), c("d", 9e7, "asking")])).toThrow(/At least 3/);
  expect(arv(1000, "X", undefined, [c("a", 1e7), c("b", 1.1e7), c("e", 1.2e7), c("d", 9e7, "asking")]).raw).toEqual({ low: 1e7, high: 1.2e7, median: 1.1e7, count: 3 });
});
test("PKR formatting and parsing", () => {
  expect([pkr(20000000), pkr(165000), pkr(80000), pkr(null)]).toEqual(["PKR 2 Crore", "PKR 1.65 Lakh", "PKR 80,000", "Price not published"]);
  expect([parsePkr("1.5 crore"), parsePkr("80 lac"), parsePkr("80,000")]).toEqual([15000000, 8000000, 80000]);
});
