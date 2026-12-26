"use client";
import { useState } from "react";
import { AREA_UNITS, UNIT_LABEL } from "@/lib/units";
import { CalcForm, MORTGAGE, YIELD } from "./property";
const m = (k: string, label: string, req = false, hint?: string) => ({ k, label, req, hint });
const C = [
  { id: "rental_yield", t: "Rental yield", d: "What a year of rent returns on the purchase price.", f: YIELD },
  { id: "investment_roi", t: "Investment ROI", d: "Net profit after renovation, transaction and holding costs.", f: [m("purchase_price", "Purchase price (PKR)", true), m("expected_resale_price", "Expected resale price (PKR)", true), m("renovation_cost", "Renovation (PKR)"), m("transaction_costs", "Transaction costs (PKR)"), m("holding_costs", "Holding costs (PKR)"), m("other_expenses", "Other expenses (PKR)"), m("holding_months", "Holding period (months)")] },
  { id: "mortgage", t: "Mortgage", d: "Fixed-rate monthly payment. It does not indicate approval by a lender.", f: MORTGAGE },
  { id: "mao", t: "Maximum offer", d: "Screens a purchase against after-repair value. You choose the percentage.", f: [m("after_repair_value", "After-repair value (PKR)", true), m("investor_percentage", "Investor percentage (%)", true, "Your own screening assumption"), m("estimated_repair_cost", "Repairs (PKR)", true), m("other_costs", "Other investor costs (PKR)"), m("assignment_fee", "Assignment fee (PKR)"), m("wholesaling_costs", "Wholesaling costs (PKR)")] },
  { id: "construction_cost", t: "Construction cost", d: "Total covered area multiplied by your contractor's rate.", f: [m("covered_area", "Total covered sq ft, all floors", true), m("cost_per_sqft", "Rate per sq ft (PKR)", true, "MakanMap does not publish live rates"), m("number_of_floors", "Number of floors"), m("additional_costs", "Additional costs (PKR)")] },
  { id: "area_conversion", t: "Area conversion", d: "Marla, Kanal, square feet, square yards and acres.", f: [m("value", "Area", true), { k: "from_unit", label: "Unit", req: true, options: AREA_UNITS.map((u) => [u, UNIT_LABEL[u]] as [string, string]) }, { k: "marla_sqft", label: "Marla convention", req: true, options: [["225", "225 sq ft"], ["250", "250 sq ft"], ["272.25", "272.25 sq ft"]] as [string, string][] }] },
];
export function Calculators() {
  const [id, setId] = useState(C[0].id), c = C.find((x) => x.id === id)!;
  return <div className="mt-8 grid gap-10 lg:grid-cols-[260px_minmax(0,720px)]"><nav aria-label="Calculators" className="flex gap-x-5 overflow-x-auto border-b border-line lg:flex-col lg:border-b-0 lg:border-l">{C.map((x) => <button key={x.id} aria-current={x.id === id} onClick={() => setId(x.id)} className={`whitespace-nowrap py-2.5 text-left font-semibold lg:-ml-px lg:border-l-2 lg:pl-5 max-lg:border-b-2 ${x.id === id ? "border-emerald text-emerald" : "border-transparent text-muted hover:text-obsidian"}`}>{x.t}</button>)}</nav><section aria-label={c.t}><h2 className="text-4xl">{c.t}</h2><p className="mb-6 mt-2 text-muted">{c.d}</p><CalcForm key={c.id} name={c.id} fields={c.f} /></section></div>;
}
