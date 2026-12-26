import { z } from "zod";
import { arv, calcSchemas, runCalc, type CalcName } from "@/lib/calc";
import { AppError } from "@/lib/errors";
import { filterSchema, type Filters } from "@/lib/filters";
import type { Block, Card, PageContext, StreamEvent } from "@/lib/types";
import { areaText, pkr } from "@/lib/units";
import { audit, type User } from "../services/auth";
import { actionSchemas, propose, type ActionName } from "../services/actions";
import { compareListings, getListing, rentComparables, saleComparables, searchListings } from "../services/listings";
import { getProject, projectFilter, searchProjects } from "../services/projects";
import { findAgents, searchHelp } from "../services/support";
import { sendToViewer, type ViewerAsk } from "../services/viewer";

export interface ChatState { filters?: Filters; resultIds?: number[]; comparedIds?: number[]; focusId?: number; projectId?: string; rent?: number; language?: "en" | "roman" | "ur" }
export interface Ctx { user: User | null; owner: string; conversationId: string | null; page: PageContext; state: ChatState; emit: (e: StreamEvent) => void }
export interface ToolOut { data: unknown; block?: Block }
interface Tool { description: string; schema: z.ZodType; run: (input: never, c: Ctx) => Promise<ToolOut> }
const tool = <S extends z.ZodType>(description: string, schema: S, run: (i: z.infer<S>, c: Ctx) => Promise<ToolOut>): Tool => ({ description, schema, run: run as Tool["run"] });

export const brief = (c: Card) => ({ property_id: c.id, title: c.title, asking_price: pkr(c.price_pkr) + (c.listing_type === "rent" && c.price_pkr ? ` per ${c.rent_period}` : ""), price_pkr: c.price_pkr, for: c.listing_type, type: c.property_type, location: `${c.area}, ${c.city}`, bedrooms: c.bedrooms, bathrooms: c.bathrooms, plot: areaText(c.plot_value, c.plot_unit), covered_sqft: c.covered_sqft, checks_recorded: c.verified, has_3d: c.has_3d, updated: c.updated_at.slice(0, 10), status: c.status, demo_fixture: c.is_fixture, link: `/property/${c.id}` });
const id = z.coerce.number().int().positive();
const calc = (name: CalcName, d: string) => tool(d, calcSchemas[name], async (i) => { const result = runCalc(name, i); return { data: { outputs: result.outputs, assumptions: result.assumptions }, block: { kind: "calculation", result } }; });
const viewer = (d: string, s: z.ZodObject, map: (i: Record<string, string>) => ViewerAsk) => tool(d, s, async (i, c) => {
  const v = c.page.viewer, message = await sendToViewer(map(i as Record<string, string>), v, c.owner, (envelope) => c.emit({ type: "viewer_action", envelope }));
  return { data: { viewer_reported: message, note: "Illustrative demo model" }, block: { kind: "viewer", ok: true, message } };
});
const action = (name: ActionName, d: string) => tool(`${d} This only PREPARES a confirmation card. Nothing happens until the user confirms it.`, actionSchemas[name], async (i, c) => {
  const pending = await propose(name, i, c.user, c.conversationId);
  return { data: { status: "awaiting_user_confirmation", summary: pending.lines }, block: { kind: "confirm", pending } };
});

export const TOOLS: Record<string, Tool> = {
  search_properties: tool("Search real MakanMap listings. Always use this before mentioning any listing. Defaults to homes for sale unless listing_type or category says otherwise. Constraints are never loosened automatically.", filterSchema, async (raw, c) => {
    // Match what the Buy, Rent and Commercial pages show, so counts agree. Both appear as visible filters.
    const category = raw.category ?? (["office", "shop", "warehouse"].includes(raw.property_type ?? "") ? "commercial" as const : "residential" as const), i = { ...raw, category, listing_type: raw.listing_type ?? (category === "residential" ? "sale" as const : undefined) };
    const result = await searchListings({ ...i, page_size: 6 });
    c.state.filters = i; c.state.resultIds = result.items.map((x) => x.id); delete c.state.focusId; delete c.state.comparedIds;
    return { data: { total: result.total, listings: result.items.map(brief), if_empty_offer: result.suggestions.map((s) => `${s.label} (${s.total})`) }, block: { kind: "listings", result } };
  }),
  get_property_details: tool("Get the full record for one listing.", z.object({ property_id: id }), async (i, c) => {
    const l = await getListing(i.property_id); c.state.focusId = l.id;
    return { data: { ...brief(l), description: l.description, furnished: l.furnished, possession: l.possession, condition: l.condition, amenities: l.amenities, verification: l.evidence.map((e) => ({ scope: e.scope, evidence: e.evidence })), agent: l.agent && { id: l.agent.id, name: l.agent.name, agency: l.agent.agency }, not_published: Object.entries(l).filter(([, v]) => v === null).map(([k]) => k) }, block: { kind: "property", card: l } };
  }),
  compare_properties: tool("Compare 2 to 4 listings by ID. Explain trade-offs, and ask for priorities before recommending one.", z.object({ property_ids: z.array(id).min(2).max(4) }), async (i, c) => {
    const result = await compareListings(i.property_ids); c.state.comparedIds = i.property_ids; return { data: { rows: result.rows, notes: result.notes, ids: i.property_ids }, block: { kind: "comparison", result } };
  }),
  get_rental_comparables: tool("Get recorded rents near a listing. Returns an empty list when there is no data.", z.object({ property_id: id }), async (i) => {
    const l = await getListing(i.property_id), rows = await rentComparables(l.city, l.area, l.property_type);
    return { data: { property_id: l.id, area: l.area, rents: rows.map((r) => ({ monthly_rent: pkr(r.price_pkr), bedrooms: r.bedrooms, source: r.source })), note: rows.length < 3 ? "Fewer than 3 records: too few for a reliable estimate" : undefined } };
  }),
  search_projects: tool("Search housing projects.", projectFilter, async (i) => { const r = await searchProjects(i); return { data: r, block: { kind: "projects", items: r } }; }),
  get_project_details: tool("Get units, published prices, payment plan, floors and approvals for one project.", z.object({ project_id: z.string().max(80) }), async (i, c) => { const p = await getProject(i.project_id); c.state.projectId = p.id; return { data: { ...p, approvals: p.approvals ?? "No verified approval on record" }, block: { kind: "projects", items: [p] } }; }),
  calculate_rental_yield: calc("rental_yield", "Calculate gross and net rental yield."),
  calculate_investment_roi: calc("investment_roi", "Calculate ROI, net profit and break-even."),
  calculate_mao: calc("mao", "Calculate the maximum allowable offer. Ask the user for the investor percentage."),
  calculate_construction_cost: calc("construction_cost", "Estimate construction cost from a rate the user supplies. Never supply a rate yourself."),
  calculate_area_conversion: calc("area_conversion", "Convert Marla, Kanal, sq ft, sq yd and acres."),
  calculate_mortgage: calc("mortgage", "Estimate a fixed-rate mortgage. Ask the user for the rate."),
  calculate_arv: tool("Estimate an after-repair value range from confirmed comparable sales.", z.object({ property_id: id, comparable_property_ids: z.array(z.string().max(40)).max(12).optional(), estimated_repair_cost: z.coerce.number().nonnegative().optional(), adjustment_percent: z.coerce.number().min(-30).max(30).optional() }), async (i) => {
    const l = await getListing(i.property_id); if (!Number(l.covered_sqft)) throw new AppError("INSUFFICIENT_DATA", "This listing has no covered area, so a value range cannot be calculated.");
    const result = arv(Number(l.covered_sqft), l.area, i.estimated_repair_cost, await saleComparables(l.city, l.area, l.property_type, i.comparable_property_ids), i.adjustment_percent);
    return { data: { outputs: result.outputs, inputs: result.inputs, limitations: result.limitations }, block: { kind: "calculation", result } };
  }),
  select_floor: viewer("Show a floor in the open 3D viewer.", z.object({ floor: z.string().max(60).describe("e.g. first floor") }), (i) => ({ type: "SELECT_FLOOR", floor: i.floor })),
  select_apartment_type: viewer("Load an apartment layout in the open project viewer.", z.object({ apartment: z.string().max(60).describe("e.g. studio, 2-bedroom") }), (i) => ({ type: "SELECT_APARTMENT", apartment: i.apartment })),
  select_room: viewer("Move the open 3D viewer to a room.", z.object({ room: z.string().max(60), floor: z.string().max(60).optional() }), (i) => ({ type: "SELECT_ROOM", room: i.room, floor: i.floor })),
  change_3d_view: viewer("Change the 3D view.", z.object({ view_type: z.enum(["exterior", "interior", "floor_plan", "exploded_view", "isometric"]) }), (i) => ({ type: "CHANGE_VIEW", view: i.view_type })),
  highlight_3d_feature: viewer("Highlight a feature such as pool, parking or balcony.", z.object({ feature: z.string().max(60) }), (i) => ({ type: "HIGHLIGHT_FEATURE", feature: i.feature })),
  reset_3d_camera: viewer("Reset the 3D camera.", z.object({}), () => ({ type: "RESET_CAMERA" })),
  open_floor_plan: viewer("Open the floor plan for a floor.", z.object({ floor: z.string().max(60).optional() }), (i) => ({ type: "OPEN_FLOOR_PLAN", floor: i.floor })),
  find_agents: tool("Find agents by city or name.", z.object({ city: z.string().max(60).optional(), name: z.string().max(80).optional() }), async (i) => { const r = await findAgents(i.city, i.name); return { data: r.map((a) => ({ id: a.id, name: a.name, agency: a.agency, city: a.city, checks: a.verification_scope ?? "No checks recorded" })), block: { kind: "agents", items: r } }; }),
  search_help: tool("Search the MakanMap Help Centre. Use before answering any question about how the platform works.", z.object({ query: z.string().min(2).max(200) }), async (i) => { const r = await searchHelp(i.query); return { data: r.length ? r : "No article found. Offer to create a support ticket.", ...(r.length ? { block: { kind: "articles" as const, items: r } } : {}) }; }),
  save_property: action("save_property", "Save a listing to the wishlist."),
  remove_saved_property: action("remove_saved_property", "Remove a listing from the wishlist."),
  save_search: action("save_search", "Save a search, optionally with a dashboard alert."),
  send_inquiry: action("send_inquiry", "Send an inquiry to the listing agent."),
  request_callback: action("request_callback", "Ask the listing agent to call."),
  schedule_visit: action("schedule_visit", "Request a property visit. The agent must confirm it."),
  submit_review: action("submit_review", "Submit a listing review."),
  update_profile: action("update_profile", "Update the user's own name or phone."),
  create_ticket: action("create_ticket", "Create a support ticket."),
  review_listing: action("review_listing", "Approve or reject a pending listing. Moderators only."),
};
export const toolSpecs = () => Object.entries(TOOLS).map(([name, t]) => { const { $schema: _, ...s } = z.toJSONSchema(t.schema, { io: "input", unrepresentable: "any" }) as Record<string, unknown>; void _; return { name, description: t.description, input_schema: { type: "object", ...s } }; });

/** Validates, times out, logs and normalises every tool call, whoever asks for it. */
export async function runTool(name: string, input: unknown, c: Ctx): Promise<ToolOut & { ok: boolean; code?: string }> {
  const t = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined, start = Date.now();
  c.emit({ type: "tool", name, status: "running" });
  try {
    if (!t) throw new AppError("NOT_FOUND", "Unknown tool.");
    const p = t.schema.safeParse(input ?? {});
    if (!p.success) throw new AppError("INVALID_INPUT", p.error.issues.map((i) => `${i.path.join(".").replace(/_/g, " ")}: ${i.message}`).join("; "));
    let timer: ReturnType<typeof setTimeout>;
    const out = await Promise.race([t.run(p.data as never, c), new Promise<never>((_, r) => { timer = setTimeout(() => r(new AppError("TIMEOUT", "That took too long. Please try again.")), 15000); })]).finally(() => clearTimeout(timer));
    c.emit({ type: "tool", name, status: "ok" });
    if (out.block) c.emit({ type: "block", block: out.block });
    return { ok: true, ...out };
  } catch (e) {
    const err = e instanceof AppError ? e : new AppError("INTERNAL", "Something went wrong. Nothing was changed.");
    if (!(e instanceof AppError)) console.error(JSON.stringify({ level: "error", tool: name, error: String(e) }));
    if (err.code === "FORBIDDEN") await audit(c.user?.id ?? null, "tool.denied", name);
    const block: Block = name.match(/^(select|change|highlight|reset|open)_/) && err.code !== "INVALID_INPUT" ? { kind: "viewer", ok: false, message: err.message } : { kind: "error", code: err.code, message: err.message, ...(err.code === "AUTH_REQUIRED" ? { href: `/login?next=${encodeURIComponent(c.page.path || "/")}` } : {}) };
    c.emit({ type: "tool", name, status: "error" });
    c.emit({ type: "block", block });
    return { ok: false, code: err.code, data: { error: err.code, message: err.message }, block };
  } finally {
    console.info(JSON.stringify({ level: "info", tool: name, ms: Date.now() - start, conversation: c.conversationId }));
  }
}
