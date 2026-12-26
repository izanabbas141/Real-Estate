"use client";
import { create } from "zustand";
import type { Block, PageContext, StreamEvent, ViewerEnvelope } from "./types";

export interface ChatMsg { key: string; id?: number; role: "user" | "assistant"; text: string; blocks: Block[]; tool?: string | null; error?: string; feedback?: number | null; streaming?: boolean }
type Exec = (e: ViewerEnvelope) => Promise<{ ok: boolean; message: string }>;
interface State {
  me: { name: string; email: string; role: string } | null; ready: boolean; favorites: number[]; compare: number[];
  chatOpen: boolean; messages: ChatMsg[]; conversationId: string | null; busy: boolean; mode: "ai" | "basic" | null; notice: string | null;
  page: PageContext; dropContext: boolean; exec: Exec | null; hover: number | null; toast: string | null;
}
export const useApp = create<State>(() => ({ me: null, ready: false, favorites: [], compare: [], chatOpen: false, messages: [], conversationId: null, busy: false, mode: null, notice: null, page: { page: "home", path: "/" }, dropContext: false, exec: null, hover: null, toast: null }));
const set = useApp.setState, get = useApp.getState;
const local = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} } };

export class ApiError extends Error { constructor(public code: string, message: string) { super(message); } }
export async function api<T>(url: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new ApiError("NETWORK", "Could not reach MakanMap. Check your connection and try again."); }
  const j = await r.json().catch(() => null);
  if (!j?.ok) throw new ApiError(j?.error?.code ?? "INTERNAL", j?.error?.message ?? "Something went wrong. Please try again.");
  return j.data as T;
}
let toastTimer: ReturnType<typeof setTimeout>;
export function toast(m: string) { set({ toast: m }); clearTimeout(toastTimer); toastTimer = setTimeout(() => set({ toast: null }), 5000); }
export async function refreshMe() { try { const r = await api<{ user: State["me"]; favorites: number[] }>("/api/me"); set({ me: r.user, favorites: r.favorites, ready: true }); } catch { set({ ready: true }); } }
export async function boot() {
  try { set({ compare: (JSON.parse(local.get("mm_compare") ?? "[]") as unknown[]).filter((x): x is number => Number.isInteger(x)).slice(0, 4) }); } catch {}
  void refreshMe();
  const id = local.get("mm_chat");
  if (id) try {
    const h = await api<{ id: number; role: "user" | "assistant"; text: string; blocks: Block[]; feedback: number | null }[]>(`/api/ai/conversations/${id}`);
    if (!get().messages.length) set({ conversationId: id, messages: h.map((m) => ({ ...m, key: `h${m.id}` })) });
  } catch (e) { if (e instanceof ApiError && e.code === "NOT_FOUND") local.set("mm_chat", null); }
}
export function toggleCompare(id: number) {
  const c = get().compare, next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
  if (next.length > 4) return toast("You can compare up to 4 properties. Remove one first.");
  set({ compare: next }); local.set("mm_compare", JSON.stringify(next));
}
export async function toggleFavorite(id: number): Promise<"login" | void> {
  if (!get().me) return "login";
  const on = get().favorites.includes(id);
  try { const r = await api<{ message: string }>(`/api/actions/${on ? "remove_saved_property" : "save_property"}`, { property_id: id }); set({ favorites: on ? get().favorites.filter((x) => x !== id) : [id, ...get().favorites] }); toast(r.message); }
  catch (e) { toast((e as Error).message); }
}
const TOOL_TEXT: Record<string, string> = { search_properties: "Searching listings", get_property_details: "Opening the listing record", compare_properties: "Comparing records", get_rental_comparables: "Checking recorded rents", search_projects: "Searching projects", get_project_details: "Opening the project record", search_help: "Checking the Help Centre", find_agents: "Finding agents" };
const patch = (key: string, f: (m: ChatMsg) => Partial<ChatMsg>) => set((s) => ({ messages: s.messages.map((m) => (m.key === key ? { ...m, ...f(m) } : m)) }));

async function runViewer(e: ViewerEnvelope) {
  const x = get().exec; let r = { ok: false, message: "The 3D viewer is no longer open." };
  if (x) try { r = await x(e); } catch { r = { ok: false, message: "The 3D viewer could not do that." }; }
  await api("/api/ai/viewer-result", { requestId: e.requestId, ...r }).catch(() => {});
}
export async function sendChat(text: string, opts: { regenerate?: boolean; onListings?: (href: string) => void } = {}) {
  if (get().busy || !text.trim()) return;
  const k = `m${Date.now()}`, reply: ChatMsg = { key: k + "a", role: "assistant", text: "", blocks: [], streaming: true };
  set((s) => ({ busy: true, messages: opts.regenerate ? [...s.messages.slice(0, -1), reply] : [...s.messages, { key: k, role: "user", text, blocks: [] }, reply] }));
  const { page, dropContext } = get(), ctx: PageContext = dropContext ? { page: page.page, path: page.path } : page;
  try {
    const r = await fetch("/api/ai/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId: get().conversationId, message: text, regenerate: opts.regenerate, page: ctx }) });
    if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error?.message ?? "The assistant could not be reached. Search and the map still work.");
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = "", done = false;
    for (;;) {
      const c = await rd.read(); if (c.done) break; buf += c.value;
      for (let i; (i = buf.indexOf("\n\n")) >= 0; buf = buf.slice(i + 2)) {
        const e = JSON.parse(buf.slice(6, i)) as StreamEvent;
        if (e.type === "start") { set({ conversationId: e.conversationId, mode: e.mode, notice: e.notice ?? null }); local.set("mm_chat", e.conversationId); }
        else if (e.type === "text") patch(reply.key, (m) => ({ text: m.text + e.text, tool: null }));
        else if (e.type === "tool") patch(reply.key, () => ({ tool: e.status === "running" ? /^(select|change|highlight|reset|open)_/.test(e.name) ? "Waiting for the 3D viewer" : /^calculate/.test(e.name) ? "Calculating" : TOOL_TEXT[e.name] ?? "Preparing" : null }));
        else if (e.type === "block") { patch(reply.key, (m) => ({ blocks: [...m.blocks, e.block] })); if (e.block.kind === "listings") opts.onListings?.(e.block.result.href); if (e.block.kind === "confirm" && e.block.pending.status === "done") void refreshMe(); }
        else if (e.type === "viewer_action") void runViewer(e.envelope);
        else if (e.type === "error") patch(reply.key, () => ({ error: e.message }));
        else if (e.type === "done") { done = true; patch(reply.key, () => ({ id: e.messageId })); }
      }
    }
    if (!done) patch(reply.key, (m) => ({ error: m.error ?? "The reply was interrupted. Please try again." }));
  } catch (e) { patch(reply.key, () => ({ error: (e as Error).message })); }
  finally { patch(reply.key, () => ({ streaming: false, tool: null })); set({ busy: false }); }
}
export async function clearChat() {
  const id = get().conversationId; if (id) await api(`/api/ai/conversations/${id}`, undefined, "DELETE");
  local.set("mm_chat", null); set({ messages: [], conversationId: null, notice: null });
}
export function settlePending(id: string, pending: Extract<Block, { kind: "confirm" }>["pending"]) { set((s) => ({ messages: s.messages.map((m) => ({ ...m, blocks: m.blocks.map((b) => (b.kind === "confirm" && b.pending.id === id ? { ...b, pending } : b)) })) })); }
