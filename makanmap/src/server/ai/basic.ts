import type { Card, SearchResult } from "@/lib/types";
import { pkr } from "@/lib/units";
import { getListings } from "../services/listings";
import { language, mergeFilters, monthlyRent, normalise, extractFilters, visitWhen, type Lang } from "./parse";
import { runTool, type Ctx } from "./tools";

const ORD: Record<string, string> = { ground: "ground floor", first: "first floor", "1st": "first floor", pehl: "first floor", second: "second floor", "2nd": "second floor", dus: "second floor", doos: "second floor", third: "third floor", "3rd": "third floor", tees: "third floor", fourth: "fourth floor", "4th": "fourth floor", fifth: "fifth floor", "5th": "fifth floor", roof: "rooftop" };
const ROOM = /\b(master bed ?room|master bath ?room|second bedroom|third bedroom|guest bedroom|guest bathroom|bed ?room|kitchen|bawarchi khana|balcony|lounge|living room|drawing room|bath ?room|study|terrace|entrance hall|store room|landing|studio room)\b/;
const FEATURE = /\b(swimming pool|pool|parking|garage|gym|garden|lawn|rooftop|lobby|balcony)\b/;

/** Works out which listings "this", "both" or "the cheaper one" refers to. */
export async function resolveRefs(t: string, c: Ctx): Promise<number[]> {
  const explicit = [...t.matchAll(/(?:#|\bproperty (?:id )?#?|\blisting #?|\bid )(\d{3,7})\b/g)].map((m) => Number(m[1]));
  if (explicit.length) return explicit;
  const list = c.state.resultIds ?? [];
  if (/\b(cheaper|cheapest|sast[aei]|sab se kam)\b/.test(t)) {
    const l = (await getListings(c.state.comparedIds ?? list)).filter((x) => x.price_pkr !== null).sort((a, b) => a.price_pkr! - b.price_pkr!);
    return l.length ? [l[0].id] : [];
  }
  const n = /\b(first two|both|dono|donon|these two|2 properties|pehli do)\b/.test(t) ? 2 : /\b(first three|teeno|teenon|these three|3 properties|all three)\b/.test(t) ? 3 : 0;
  if (n) return list.slice(0, n);
  const o = t.match(/\b(first|pehl[aei]|second|d[uo]+sr[aei]|third|tees?r[aei]|last|akhri)\b(?! floor| manzil| bed)/)?.[1];
  if (o && list.length) return [list[/^(first|pehl)/.test(o) ? 0 : /^(last|akh)/.test(o) ? list.length - 1 : /^(sec|d)/.test(o) ? 1 : 2]].filter((x) => x !== undefined);
  const one = c.page.propertyId ?? c.state.focusId ?? (list.length === 1 ? list[0] : undefined);
  return one ? [one] : [];
}
/** Rule-based assistant used when no AI model is connected. It calls exactly the same tools. */
export async function basicReply(raw: string, c: Ctx): Promise<string> {
  const t = normalise(raw), lang = language(raw); c.state.language = lang;
  const say = (en: string, roman: string, ur: string) => ({ en, roman, ur })[lang as Lang];
  const has = (r: RegExp) => r.test(t), run = (n: string, i: unknown) => runTool(n, i, c);
  const fail = (r: { data: unknown }) => (r.data as { message: string }).message;
  const which = say("Which property do you mean? Open a listing or give its ID, for example #101.", "Kaunsi property? Listing kholein ya ID likhein, misaal #101.", "کون سی پراپرٹی؟ لسٹنگ کھولیں یا آئی ڈی لکھیں، مثلاً \u2066#101\u2069۔");
  const prepared = say("Please check the details and confirm below. Nothing has been sent or saved yet.", "Neeche details dekh kar confirm karein. Abhi kuch send ya save nahi hua.", "نیچے تفصیل دیکھ کر تصدیق کریں۔ ابھی کچھ بھیجا یا محفوظ نہیں ہوا۔");

  // 3D viewer
  const fl = t.match(/\b(ground|first|1st|pehl\w*|second|2nd|d[uo]+sr\w*|third|3rd|tees?r\w*|fourth|4th|fifth|5th|roof)\s*(?:floor|manzil)/)?.[1];
  const floor = fl && (ORD[fl] ?? ORD[Object.keys(ORD).find((k) => fl.startsWith(k)) ?? ""]);
  const listingWords = has(/\b(marla|kanal|crore|lakh|lac|find|search|dhund\w*|buy|rent|sale)\b/), open = !!c.page.viewer;
  const nav = has(/\b(take me|go to|where is|show|dikhao|dikhaen|le jao|le chalo|kahan|open|switch|highlight|jao)\b/);
  if (!listingWords) {
    const v = async (n: string, i: unknown) => { const r = await run(n, i); return r.ok ? (r.block as { message: string }).message : fail(r); };
    if (has(/\breset\b/) && (open || has(/camera|view/))) return v("reset_3d_camera", {});
    if (has(/floor ?plan|naksha/) && (open || nav) && !has(/upload/)) return v("open_floor_plan", { floor });
    const apt = t.match(/\bstudio\b/)?.[0] ?? t.match(/\d\s*-?\s*bed\w*(?= ?(?:room)? ?(?:apartment|flat))/)?.[0];
    if (apt && has(/apartment|flat|studio/) && open) return v("select_apartment_type", { apartment: apt });
    const view = has(/explod/) ? "exploded_view" : has(/isometric/) ? "isometric" : has(/\b(exterior|outside|bahar)\b/) ? "exterior" : has(/\b(interior|inside|andar)\b/) ? "interior" : null;
    if (view && (open || has(/view/))) return v("change_3d_view", { view_type: view });
    if (has(/highlight/) && t.match(FEATURE)) return v("highlight_3d_feature", { feature: t.match(FEATURE)![0] });
    const room = t.match(ROOM)?.[0];
    if (room && !has(/\d\s*-?\s*bed/) && (open || nav)) return v("select_room", { room, floor });
    if (floor && (open || nav)) return v("select_floor", { floor });
    if (open && nav && t.match(FEATURE)) return v("highlight_3d_feature", { feature: t.match(FEATURE)![0] });
  }
  // Moderation goes through the same permission check as everything else
  if (has(/\b(approve|reject)\b/) && has(/listing|property|#\d/)) {
    const id = t.match(/\d{3,7}/)?.[0]; if (!id) return which;
    const r = await run("review_listing", { property_id: id, decision: has(/approve/) ? "active" : "rejected" }); return r.ok ? prepared : fail(r);
  }
  const conv = has(/\b(convert|kitne|how many|equals?|barabar)\b/) && t.match(/(\d+(?:\.\d+)?)\s*(marla|kanal|acres?|sq\.? ?ft|square feet|gaz|square yards?)/);
  if (conv) { const r = await run("calculate_area_conversion", { value: conv[1], from_unit: /^(marla|kanal)$/.test(conv[2]) ? conv[2] : /acre/.test(conv[2]) ? "acre" : /yard|gaz/.test(conv[2]) ? "sqyd" : "sqft" }); return r.ok ? say("Here is the conversion. Marla size varies, so check your title documents.", "Yeh conversion hai. Marla ka size alag ho sakta hai, apne documents check karein.", "یہ تبدیلی ہے۔ مرلے کا سائز مختلف ہو سکتا ہے، اپنے کاغذات دیکھیں۔") : fail(r); }

  const ids = await resolveRefs(t, c);
  if (has(/\b(compare|comparison|muqabla|mawazna|moazna|versus|vs|best option|behtar|better)\b/)) {
    let pick = ids.length > 1 ? ids : (c.state.resultIds ?? []).slice(0, has(/\b3\b|three|teen/) ? 3 : 2);
    if (ids.length === 1 && c.page.propertyId && ids[0] !== c.page.propertyId) pick = [c.page.propertyId, ids[0]];
    if (pick.length < 2) return say("Search first, or give me two or more property IDs, for example: compare #101 and #102.", "Pehle search karein, ya do property IDs dein, misaal: #101 aur #102 compare karo.", "پہلے تلاش کریں یا دو پراپرٹی آئی ڈیز دیں۔");
    const r = await run("compare_properties", { property_ids: pick });
    return r.ok ? say(`Here are ${pick.map((i) => "#" + i).join(" and ")} side by side. Which matters most to you: price, space, location or condition?`, `${pick.map((i) => "#" + i).join(" aur ")} ka muqabla yeh hai. Aap ke liye sab se zaroori kya hai: price, space, location ya condition?`, "موازنہ یہ ہے۔ آپ کے لیے سب سے اہم کیا ہے: قیمت، جگہ، مقام یا حالت؟") : fail(r);
  }
  if (has(/\byield\b|rental income|kiraya kitna|kitna kiraya|monthly rental/)) {
    if (!ids.length) return which;
    const rent = monthlyRent(t) ?? c.state.rent;
    if (!rent) {
      const r = await run("get_rental_comparables", { property_id: ids[0] }); if (!r.ok) return fail(r);
      const rows = (r.data as { rents: { monthly_rent: string }[] }).rents.map((x) => x.monthly_rent);
      return rows.length ? say(`For #${ids[0]} I found ${rows.length} recorded rents nearby: ${rows.join(", ")}. That is too few for a reliable estimate. Tell me a monthly rent to use and I will calculate the yield.`, `#${ids[0]} ke qareeb ${rows.length} recorded rents mile: ${rows.join(", ")}. Reliable estimate ke liye yeh kam hain. Monthly rent batayein, main yield calculate kar deta hoon.`, `قریب ${rows.length} کرائے ریکارڈ میں ہیں: \u2066${rows.join(", ")}\u2069۔ قابلِ اعتماد اندازے کے لیے یہ کم ہیں۔ ماہانہ کرایہ بتائیں۔`) : say(`There is no recorded rent data near #${ids[0]}. Tell me a monthly rent to use and I will calculate the yield.`, `#${ids[0]} ke qareeb rent ka data nahi hai. Monthly rent batayein, main yield calculate kar deta hoon.`, "قریب کرائے کا ڈیٹا موجود نہیں۔ ماہانہ کرایہ بتائیں۔");
    }
    const [l] = await getListings([ids[0]]);
    if (!l?.price_pkr || l.listing_type === "rent") return say(`Listing #${ids[0]} has no published sale price, so I cannot calculate a yield.`, `Listing #${ids[0]} ki sale price published nahi, is liye yield calculate nahi ho sakti.`, "اس لسٹنگ کی فروخت کی قیمت شائع نہیں، اس لیے حساب ممکن نہیں۔");
    c.state.rent = rent; c.state.focusId = l.id;
    const r = await run("calculate_rental_yield", { purchase_price: l.price_pkr, monthly_rent: rent });
    return r.ok ? say(`This uses the asking price of #${l.id} (${pkr(l.price_pkr)}) and your rent of ${pkr(rent)} a month. Add yearly expenses to see the net yield.`, `Is mein #${l.id} ki asking price (${pkr(l.price_pkr)}) aur aap ka diya hua rent (${pkr(rent)} per month) use hua hai. Net yield ke liye annual expenses bata dein.`, `اس میں \u2066#${l.id}\u2069 کی مانگی گئی قیمت اور آپ کا بتایا ہوا کرایہ استعمال ہوا ہے۔`) : fail(r);
  }
  if (has(/\b(arv|after repair)\b/)) { if (!ids.length) return which; const r = await run("calculate_arv", { property_id: ids[0] }); return r.ok ? say("This range uses confirmed sales only. Treat it as a screening estimate, not a valuation.", "Yeh range sirf confirmed sales se bani hai. Isay valuation na samjhein, sirf estimate hai.", "یہ حد صرف تصدیق شدہ فروخت سے بنی ہے۔ یہ صرف اندازہ ہے۔") : fail(r); }
  if (has(/\b(roi|mortgage|qist|installment calculator|mao|construction cost|tameer)\b/)) return say("Open Calculators from the menu for ROI, mortgage, maximum offer and construction cost. Each one shows its formula.", "ROI, mortgage, maximum offer aur construction cost ke liye menu se Calculators kholein. Har result ke saath formula hota hai.", "مینو سے کیلکولیٹرز کھولیں۔ ہر نتیجے کے ساتھ فارمولا موجود ہے۔");
  if (has(/\b(save|favou?rite|wishlist|remove)\b/) && !has(/search|how|kaise/)) { if (!ids.length) return which; const r = await run(has(/remove|hata/) ? "remove_saved_property" : "save_property", { property_id: ids[0] }); return r.ok ? prepared : fail(r); }
  if (has(/save.*search|search.*save/) && c.state.filters) { const r = await run("save_search", { name: `${c.state.filters.city ?? "Pakistan"} search`, filters: c.state.filters, alert: has(/alert/) }); return r.ok ? prepared : fail(r); }
  if (has(/\b(visit|appointment|mulaqat|viewing)\b/) && !has(/how|kaise/)) {
    if (!ids.length) return which; const when = visitWhen(t);
    if (!when) return say("Tell me a day and time, for example: visit #101 tomorrow 5 pm. You can also use Request a visit on the listing.", "Din aur waqt batayein, misaal: #101 ki visit kal 5 baje. Listing par Request a visit se bhi kar sakte hain.", "دن اور وقت بتائیں، مثلاً کل 5 بجے۔");
    const r = await run("schedule_visit", { property_id: ids[0], visit_at: when }); return r.ok ? prepared : fail(r);
  }
  if (has(/\b(inquiry|enquiry|contact (the )?agent|agent se (baat|rabta))\b/) && !has(/how|kaise/)) { if (!ids.length) return which; const r = await run("send_inquiry", { property_id: ids[0], message: `I am interested in listing #${ids[0]}. Please share more details.` }); return r.ok ? prepared : fail(r); }
  if (has(/\b(create|open|submit|raise).*ticket/)) { const r = await run("create_ticket", { subject: "Help request from chat", body: raw }); return r.ok ? prepared : fail(r); }
  if (has(/\b(projects?|payment plans?|developer)\b/)) { const id = c.page.projectId; const r = id ? await run("get_project_details", { project_id: id }) : await run("search_projects", { city: extractFilters(t).city }); return r.ok ? say("These are the published project records. Approvals are shown only when we hold evidence.", "Yeh published project records hain. Approval tab hi dikhaya jata hai jab evidence ho.", "یہ شائع شدہ پراجیکٹ ریکارڈ ہیں۔") : fail(r); }
  if (has(/\b(find|show|list|dhund\w*)\b.*\bagents?\b|\bagents? (in|mein)\b/)) { const r = await run("find_agents", { city: extractFilters(t).city }); return r.ok ? say("Here are the agents on record.", "Yeh agents record mein hain.", "یہ ایجنٹس ریکارڈ میں ہیں۔") : fail(r); }
  const how = has(/\b(how (do|to|can)|kaise|kese|help|madad|policy|account|password|upload)\b/);
  if (!how && ids.length && (has(/\b(details?|information|maloomat|price|qeemat|tell me about|kitne ki|bare)\b/)) && !extractFilters(t).city) {
    const r = await run("get_property_details", { property_id: ids[0] }); if (!r.ok) return fail(r);
    const l = (r.block as { card: Card }).card;
    if (l.price_pkr === null) return say(`The seller of #${l.id} has not published a price, so that information is unavailable. You can ask the agent through an inquiry.`, `#${l.id} ke seller ne price publish nahi ki, is liye yeh maloomat available nahi. Aap agent ko inquiry bhej sakte hain.`, "فروخت کنندہ نے قیمت شائع نہیں کی، اس لیے یہ معلومات دستیاب نہیں۔");
    return `${l.description} ${say(`Asking price: ${pkr(l.price_pkr)}. Recorded checks: ${l.verified.join(", ") || "none"}.`, `Asking price: ${pkr(l.price_pkr)}. Recorded checks: ${l.verified.join(", ") || "koi nahi"}.`, `مانگی گئی قیمت: \u2066${pkr(l.price_pkr)}\u2069۔`)}`;
  }
  const f = extractFilters(t);
  if (!how && (Object.keys(f).length || has(/\b(find|search|dhund\w*|properties)\b/))) {
    const r = await run("search_properties", mergeFilters(t, c.state.filters)); if (!r.ok) return fail(r);
    const s = (r.block as { result: SearchResult }).result;
    if (!s.total) return s.suggestions.length ? say(`No listing matches all of that. I have not changed your filters. You could try: ${s.suggestions.map((x) => `${x.label.toLowerCase()} (${x.total})`).join(", ")}.`, `In sab filters par koi listing nahi mili. Filters maine change nahi kiye. Yeh try kar sakte hain: ${s.suggestions.map((x) => `${x.label.toLowerCase()} (${x.total})`).join(", ")}.`, "ان شرائط پر کوئی لسٹنگ نہیں ملی۔ فلٹرز تبدیل نہیں کیے گئے۔") : say("No matching records were found.", "Koi matching record nahi mila.", "کوئی ریکارڈ نہیں ملا۔");
    return say(`I found ${s.total} matching ${s.total === 1 ? "listing" : "listings"}. Prices are asking prices.`, `${s.total} matching ${s.total === 1 ? "listing mili" : "listings mili hain"}. Prices asking prices hain.`, `${s.total} لسٹنگز ملیں۔ قیمتیں مانگی گئی قیمتیں ہیں۔`);
  }
  const h = await run("search_help", { query: t.length < 2 ? "help" : t.slice(0, 200) });
  if (h.ok && h.block) return (h.data as { body: string }[])[0].body;
  return say("I could not find an answer to that. You can search listings, compare homes, calculate rental yield, or say \"create a support ticket\".", "Is ka jawab nahi mila. Aap listings search, compare, rental yield calculate kar sakte hain, ya kahein \"create a support ticket\".", "اس کا جواب نہیں ملا۔ آپ لسٹنگز تلاش یا موازنہ کر سکتے ہیں۔");
}
