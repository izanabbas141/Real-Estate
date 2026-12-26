import test from "node:test";
import assert from "node:assert/strict";
import { calculate, parse, search, command, arv } from "../lib/core";
const calc = (tool: string, b: any) => Object.values(calculate(tool, b));
test("yield costs once", () => {
  let b = { Purchase: 20000000, "Monthly rent": 80000 };
  assert.deepEqual(calc("Yield", b), [960000, 4.8, 0, 4.8]);
  assert.deepEqual(
    calc("Yield", { ...b, "Annual expenses": 120000 }),
    [960000, 4.8, 120000, 4.2],
  );
  assert.throws(() => calc("Yield", { ...b, Tax: -1 }));
  assert.throws(() => calc("Yield", { ...b, Purchase: 0 }));
});
test("mortgage zero and missing rate", () => {
  let b = { Purchase: 1200000, "Down payment": 0, Years: 10 };
  assert.deepEqual(
    calc("Mortgage", { ...b, "Annual rate": 0 }),
    [1200000, 10000, 1200000, 0],
  );
  assert.throws(() => calc("Mortgage", b));
});
test("ROI, MAO, construction", () => {
  assert.deepEqual(
    calc("ROI", { Purchase: 80, Resale: 120, Other: 20, Months: 5 }),
    [100, 40, 20, 20, 5],
  );
  assert.deepEqual(
    calc("MAO", {
      ARV: 100,
      "Investor percent": 80,
      Repairs: 10,
      Assignment: 5,
    }),
    [70, 65],
  );
  assert.deepEqual(
    calc("Construction", {
      "Total covered sqft": 2000,
      "Rate per sqft": 10,
      Floors: 2,
    }),
    [20000],
  );
});
test("area convention", () => {
  for (let n of [225, 272.25])
    assert.equal(
      calc("Area", { Quantity: 1, unit: "Kanal", "Marla sqft": n })[0],
      20 * n,
    );
});
test("Urdu and Roman Urdu", () => {
  let a = parse("Islamabad mein 2 crore tak 5 Marla house find karo");
  assert.deepEqual(a, parse("اسلام آباد ۲ کروڑ ۵ مرلہ گھر"));
  assert.equal(
    search(
      [{ city: "Islamabad", type: "House", price: 20000000, sqft: 1125 }],
      a,
    ).length,
    1,
  );
  assert.equal(search([], { city: "Lahore" }).length, 0);
});
test("viewer manifest", () => {
  assert.equal(command("gym", false), null);
  assert.equal(command("show first floor", false)?.value, "First");
  assert.equal(command("2-bedroom apartment", true)?.value, "2-bedroom");
});
test("ARV ignores asks and requires documented comparables", () => {
  let subject = {
    id: "1",
    title: "Test",
    city: "Multan",
    type: "House",
    area: "Park",
    sqft: 1000,
  };
  let records = [2, 3, 4].map((i) => ({
    ...subject,
    id: String(i),
    sale: i * 1000000,
    evidence: "confirmed",
  }));
  assert.match(arv(subject, records.slice(1), {})["ARV range"], /Insufficient/);
  assert.match(
    arv(subject, records, { Adjustment: 10 })["ARV range"],
    /22 Lac/,
  );
});
