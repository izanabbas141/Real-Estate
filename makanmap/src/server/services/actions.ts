import { z } from "zod";
import { AppError } from "@/lib/errors";
import { filterSchema, searchHref } from "@/lib/filters";
import type { PendingView } from "@/lib/types";
import { getDb, q } from "../db";
import { iso, newId } from "../util";
import { audit, need, type User } from "./auth";
import { getListing } from "./listings";

const listing = z.coerce.number().int().positive();
const phone = z.string().trim().regex(/^\+?[\d\s-]{10,16}$/, "Enter a valid phone number");
export const actionSchemas = {
  save_property: z.object({ property_id: listing }),
  remove_saved_property: z.object({ property_id: listing }),
  save_search: z.object({ name: z.string().trim().min(2).max(80), filters: filterSchema, alert: z.boolean().default(false) }),
  send_inquiry: z.object({ property_id: listing, message: z.string().trim().min(5, "Write a short message").max(1000), phone: phone.optional() }),
  request_callback: z.object({ property_id: listing, phone, message: z.string().trim().max(500).optional() }),
  schedule_visit: z.object({ property_id: listing, visit_at: z.string().describe("Local Pakistan time as YYYY-MM-DDTHH:mm"), message: z.string().trim().max(500).optional() }),
  submit_review: z.object({ property_id: listing, rating: z.coerce.number().int().min(1).max(5), body: z.string().trim().min(10, "Write at least 10 characters").max(1000) }),
  update_profile: z.object({ name: z.string().trim().min(2).max(80).optional(), phone: phone.optional() }),
  create_ticket: z.object({ subject: z.string().trim().min(3).max(120), body: z.string().trim().min(5).max(2000) }),
  review_listing: z.object({ property_id: listing, decision: z.enum(["active", "rejected"]) }),
};
export type ActionName = keyof typeof actionSchemas;
type Input<K extends ActionName> = z.infer<(typeof actionSchemas)[K]>;

/** Pakistan is UTC+5 all year. */
export function visitTime(local: string): Date {
  const m = local.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  const d = m ? new Date(`${m[1]}T${m[2]}:${m[3]}:00+05:00`) : new Date(NaN);
  if (isNaN(+d)) throw new AppError("INVALID_INPUT", "Choose a valid date and time.");
  if (+d < Date.now() + 36e5) throw new AppError("INVALID_INPUT", "Choose a time at least one hour from now.");
  if (+d > Date.now() + 90 * 864e5) throw new AppError("INVALID_INPUT", "Choose a time within the next 90 days.");
  const h = Number(m![2]);
  if (h < 9 || h >= 20) throw new AppError("INVALID_INPUT", "Visits can be requested between 9:00 AM and 8:00 PM Pakistan time.");
  return d;
}
export const pkTime = (d: Date | string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(d)) + " (Pakistan time)";

async function active(id: number) {
  const l = await getListing(id);
  if (l.status !== "active") throw new AppError("UNAVAILABLE", `Listing #${id} is no longer available.`);
  return l;
}
async function contactable(id: number) {
  const l = await active(id);
  if (!l.agent) throw new AppError("UNAVAILABLE", `Listing #${id} has no agent to contact.`);
  return { ...l, agent: l.agent };
}
function parse<K extends ActionName>(name: K, input: unknown): Input<K> {
  const r = actionSchemas[name].safeParse(input);
  if (!r.success) throw new AppError("INVALID_INPUT", r.error.issues.map((i) => i.message).join("; "));
  return r.data as Input<K>;
}
const roleFor = (n: ActionName): User["role"][] => (n === "review_listing" ? ["moderator", "admin"] : []);

/** The only write path. Forms and confirmed AI actions both end here. */
export async function runAction(name: ActionName, input: unknown, actor: User | null): Promise<{ message: string; id?: string }> {
  const u = need(actor, ...roleFor(name)), db = await getDb();
  switch (name) {
    case "save_property": {
      const i = parse(name, input), l = await active(i.property_id);
      await db.query("INSERT INTO favorites(user_id,listing_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [u.id, l.id]);
      return { message: `Saved #${l.id} to your wishlist.` };
    }
    case "remove_saved_property": {
      const i = parse(name, input);
      await db.query("DELETE FROM favorites WHERE user_id=$1 AND listing_id=$2", [u.id, i.property_id]);
      return { message: `Removed #${i.property_id} from your wishlist.` };
    }
    case "save_search": {
      const i = parse(name, input), id = newId("srch");
      await db.query("INSERT INTO saved_searches(id,user_id,name,filters,alert) VALUES ($1,$2,$3,$4,$5)", [id, u.id, i.name, JSON.stringify(i.filters), i.alert]);
      return { id, message: `Saved the search "${i.name}".${i.alert ? " New matches will show in your dashboard. Email alerts are not connected yet." : ""}` };
    }
    case "send_inquiry": case "request_callback": case "schedule_visit": {
      const i = parse(name, input) as Input<"send_inquiry"> & Partial<Input<"schedule_visit">>, l = await contactable(i.property_id);
      const kind = name === "send_inquiry" ? "inquiry" : name === "request_callback" ? "callback" : "visit", id = newId("req"), at = kind === "visit" ? visitTime(i.visit_at!) : null;
      const dup = await q("SELECT 1 FROM requests WHERE user_id=$1 AND listing_id=$2 AND kind=$3 AND message IS NOT DISTINCT FROM $4 AND visit_at IS NOT DISTINCT FROM $5 AND status IN ('submitted','confirmed') AND ($3='visit' OR created_at>now()-interval '10 minutes')", [u.id, l.id, kind, i.message ?? null, at]);
      if (dup.length) throw new AppError("CONFLICT", "You already sent this request. You can follow it in your dashboard.");
      await db.query("INSERT INTO requests(id,kind,user_id,listing_id,agent_id,message,phone,visit_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [id, kind, u.id, l.id, l.agent.id, i.message ?? null, i.phone ?? null, at]);
      await audit(u.id, `request.${kind}`, id, { listing: l.id });
      return { id, message: kind === "visit" ? `Visit request sent for ${pkTime(at!)}. It is not booked until ${l.agent.name} confirms.` : `${kind === "callback" ? "Callback request" : "Inquiry"} sent to ${l.agent.name}'s MakanMap inbox.` };
    }
    case "submit_review": {
      const i = parse(name, input), l = await active(i.property_id);
      const r = await db.query("INSERT INTO reviews(id,user_id,listing_id,rating,body) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id", [newId("rev"), u.id, l.id, i.rating, i.body]);
      if (!r.rows.length) throw new AppError("CONFLICT", "You already reviewed this listing.");
      return { message: "Review submitted. It appears after moderation." };
    }
    case "update_profile": {
      const i = parse(name, input);
      await db.query("UPDATE users SET name=COALESCE($2,name), phone=COALESCE($3,phone) WHERE id=$1", [u.id, i.name ?? null, i.phone ?? null]);
      return { message: "Profile updated." };
    }
    case "create_ticket": {
      const i = parse(name, input), id = newId("tkt");
      await db.query("INSERT INTO tickets(id,user_id,subject,body) VALUES ($1,$2,$3,$4)", [id, u.id, i.subject, i.body]);
      return { id, message: `Support ticket ${id} created.` };
    }
    case "review_listing": {
      const i = parse(name, input);
      const r = await db.query("UPDATE listings SET status=$2, updated_at=now() WHERE id=$1 AND status='pending' RETURNING id", [i.property_id, i.decision]);
      if (!r.rows.length) throw new AppError("CONFLICT", "That listing is not waiting for review.");
      await audit(u.id, `listing.${i.decision}`, String(i.property_id));
      return { message: `Listing #${i.property_id} is now ${i.decision}.` };
    }
  }
}

const TITLES: Record<ActionName, string> = { save_property: "Save this property", remove_saved_property: "Remove from wishlist", save_search: "Save this search", send_inquiry: "Send an inquiry", request_callback: "Request a callback", schedule_visit: "Request a visit", submit_review: "Submit a review", update_profile: "Update your profile", create_ticket: "Create a support ticket", review_listing: "Review a listing" };

async function summarise(name: ActionName, p: Record<string, unknown>, u: User): Promise<PendingView["lines"]> {
  const out: PendingView["lines"] = [];
  if (p.property_id && name !== "review_listing") {
    const contact = ["send_inquiry", "request_callback", "schedule_visit"].includes(name), l = contact ? await contactable(Number(p.property_id)) : name === "remove_saved_property" ? await getListing(Number(p.property_id)) : await active(Number(p.property_id));
    out.push({ label: "Property", value: `#${l.id} ${l.title}` });
    if (contact) out.push({ label: "Recipient", value: `${l.agent!.name}${l.agent!.agency ? `, ${l.agent!.agency}` : ""}` }, { label: "Shared with the agent", value: `Your name (${u.name}) and email (${u.email})${p.phone ? `, phone ${p.phone}` : ""}` });
  } else if (p.property_id) out.push({ label: "Listing", value: `#${p.property_id}` });
  if (p.visit_at) out.push({ label: "Time", value: pkTime(visitTime(String(p.visit_at))) });
  if (p.filters) out.push({ label: "Filters", value: decodeURIComponent(searchHref(p.filters as never)) });
  for (const k of ["name", "message", "subject", "body", "rating", "decision"]) if (p[k] !== undefined) out.push({ label: k[0].toUpperCase() + k.slice(1), value: String(p[k]) });
  if (name === "update_profile" && p.phone) out.push({ label: "Phone", value: String(p.phone) });
  if (p.alert) out.push({ label: "Alert", value: "Show new matches in the dashboard" });
  return out;
}
const view = (r: Record<string, unknown>): PendingView => ({ id: String(r.id), action: String(r.action), title: TITLES[r.action as ActionName], lines: (r.summary as PendingView["lines"]) ?? [], expires_at: iso(r.expires_at), status: String(r.status), ...(r.result ? { result: r.result as PendingView["result"] } : {}) });

/** Stores a proposal only. Nothing changes until the same person confirms it. */
export async function propose(name: ActionName, input: unknown, actor: User | null, conversationId: string | null): Promise<PendingView> {
  const u = need(actor, ...roleFor(name)), payload = parse(name, input) as Record<string, unknown>, lines = await summarise(name, payload, u);
  const [r] = await q("INSERT INTO pending_actions(id,user_id,conversation_id,action,payload,summary,expires_at) VALUES ($1,$2,$3,$4,$5,$6,now()+interval '15 minutes') RETURNING *", [newId("act"), u.id, conversationId, name, JSON.stringify(payload), JSON.stringify(lines)]);
  return view(r);
}
export async function resolvePending(id: string, confirm: boolean, actor: User | null): Promise<PendingView> {
  const u = need(actor);
  const [r] = await q("UPDATE pending_actions SET status=$3 WHERE id=$1 AND user_id=$2 AND status='pending' AND expires_at>now() RETURNING *", [id, u.id, confirm ? "running" : "cancelled"]);
  if (!r) {
    const [old] = await q("SELECT * FROM pending_actions WHERE id=$1 AND user_id=$2", [id, u.id]);
    if (!old) throw new AppError("NOT_FOUND", "That request was not found.");
    if (old.status === "pending") throw new AppError("EXPIRED", "This confirmation expired. Please ask again.");
    return view(old);
  }
  if (!confirm) return view(r);
  // Permissions and availability are checked again inside runAction.
  let result: { ok: boolean; message: string };
  try { result = { ok: true, message: (await runAction(r.action as ActionName, r.payload, u)).message }; }
  catch (e) { result = { ok: false, message: e instanceof AppError ? e.message : "Something went wrong and nothing was submitted." }; if (!(e instanceof AppError)) console.error(e); }
  const [done] = await q("UPDATE pending_actions SET status=$2, result=$3 WHERE id=$1 RETURNING *", [id, result.ok ? "done" : "failed", JSON.stringify(result)]);
  return view(done);
}
export async function openPending(conversationId: string, u: User | null) {
  return u ? (await q("SELECT * FROM pending_actions WHERE conversation_id=$1 AND user_id=$2 AND status='pending' AND expires_at>now() ORDER BY created_at DESC LIMIT 2", [conversationId, u.id])).map(view) : [];
}
export async function dashboard(u: User) {
  const [favorites, searches, requests, tickets, conversations] = await Promise.all([
    q<{ listing_id: number }>("SELECT listing_id FROM favorites WHERE user_id=$1 ORDER BY created_at DESC", [u.id]),
    q<{ id: string; name: string; filters: Record<string, unknown>; alert: boolean }>("SELECT id,name,filters,alert FROM saved_searches WHERE user_id=$1 ORDER BY created_at DESC", [u.id]),
    q<Req>("SELECT r.id,r.kind,r.listing_id,l.title,r.message,r.visit_at,r.status,r.created_at,a.name other FROM requests r JOIN listings l ON l.id=r.listing_id JOIN agents a ON a.id=r.agent_id WHERE r.user_id=$1 ORDER BY r.created_at DESC LIMIT 50", [u.id]),
    q<{ id: string; subject: string; status: string }>("SELECT id,subject,status FROM tickets WHERE user_id=$1 ORDER BY created_at DESC", [u.id]),
    q<{ id: string; preview: string }>("SELECT c.id,(SELECT text FROM messages m WHERE m.conversation_id=c.id AND role='user' ORDER BY m.id LIMIT 1) preview FROM conversations c WHERE c.user_id=$1 ORDER BY c.updated_at DESC LIMIT 20", [u.id]),
  ]);
  return { favorites: favorites.map((f) => f.listing_id), searches, requests, tickets, conversations: conversations.filter((c) => c.preview) };
}
export interface Req { id: string; kind: string; listing_id: number; title: string; message: string | null; phone?: string | null; email?: string; visit_at: Date | null; status: string; created_at: Date; other: string }
export async function agentInbox(u: User) {
  need(u, "agent");
  return q<Req>("SELECT r.id,r.kind,r.listing_id,l.title,r.message,r.phone,r.visit_at,r.status,r.created_at,c.name other,c.email FROM requests r JOIN agents a ON a.id=r.agent_id JOIN listings l ON l.id=r.listing_id JOIN users c ON c.id=r.user_id WHERE a.user_id=$1 ORDER BY r.created_at DESC LIMIT 100", [u.id]);
}
export async function setRequestStatus(id: string, status: string, actor: User | null) {
  const u = need(actor), s = z.enum(["confirmed", "declined", "closed", "cancelled"]).safeParse(status);
  if (!s.success) throw new AppError("INVALID_INPUT", "Unknown status.");
  const mine = s.data === "cancelled" ? "user_id=$3" : "agent_id IN (SELECT id FROM agents WHERE user_id=$3)";
  const r = await q(`UPDATE requests SET status=$2, updated_at=now() WHERE id=$1 AND ${mine} AND status IN ('submitted','confirmed') AND ($2<>'confirmed' OR kind='visit') RETURNING id`, [id, s.data, u.id]);
  if (!r.length) throw new AppError("NOT_FOUND", "That request was not found or can no longer be changed.");
  await audit(u.id, `request.${s.data}`, id);
}
