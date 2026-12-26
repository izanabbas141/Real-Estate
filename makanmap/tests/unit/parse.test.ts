import { expect, test } from "vitest";
import { language, mergeFilters, monthlyRent, normalise, visitWhen } from "@/server/ai/parse";
import { parseFilters, searchHref } from "@/lib/filters";
const p = (t: string, prev?: object) => mergeFilters(normalise(t), prev);
const five = { city: "Islamabad", property_type: "house", maximum_price: 20000000, minimum_area: 5, maximum_area: 5, area_unit: "marla", listing_type: "sale" };
test("Roman Urdu, English and Urdu script give the same filters", () => {
  expect(p("Islamabad mein 2 crore tak 5 Marla house find karo.")).toEqual(five);
  expect(p("Islamabad mein 2 crore tak 5 Marla ka ghar dikhao, 3 bedrooms ke saath.")).toEqual({ ...five, bedrooms: 3 });
  expect(p("اسلام آباد میں ۲ کروڑ تک ۵ مرلہ گھر دکھائیں")).toEqual(five);
});
test("DHA example", () => expect(p("Find me a 10 Marla house in DHA Lahore under 4 Crore with 4 bedrooms.")).toEqual({ city: "Lahore", area: "DHA", property_type: "house", listing_type: "sale", maximum_price: 40000000, minimum_area: 10, maximum_area: 10, area_unit: "marla", bedrooms: 4 }));
test("ranges, minimums, rent", () => {
  expect(p("apartment in karachi 1 to 2 crore")).toMatchObject({ minimum_price: 1e7, maximum_price: 2e7 });
  expect(p("house in lahore above 3 crore")).toMatchObject({ minimum_price: 3e7 });
  expect(p("flat for rent in islamabad under 200,000")).toMatchObject({ listing_type: "rent", maximum_price: 200000 });
});
test("follow-up refines the previous search", () => expect(p("only 4 bedrooms", five)).toEqual({ ...five, page: undefined, bedrooms: 4 }));
test("language", () => expect(["Find a house", "ghar dikhao", "گھر"].map(language)).toEqual(["en", "roman", "ur"]));
test("rent and visit phrases", () => {
  expect(monthlyRent("monthly rent 80,000 hai, rental yield calculate karo.")).toBe(80000);
  const now = Date.parse("2026-12-26T10:00:00Z");
  expect(visitWhen("#101 ki visit kal 5 baje", now)).toBe("2026-12-27T17:00");
  expect(visitWhen("visit tomorrow 10:30 am", now)).toBe("2026-12-27T10:30");
});
test("invalid URL filters are dropped, valid ones kept", () => {
  expect(parseFilters({ city: "Lahore", bedrooms: "abc", maximum_price: "4e7", bounds: "x" })).toEqual({ city: "Lahore", maximum_price: 4e7 });
  expect(searchHref({ listing_type: "rent", city: "Lahore" })).toBe("/rent?city=Lahore");
});
