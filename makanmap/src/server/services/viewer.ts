import { AppError } from "@/lib/errors";
import type { Manifest, View, ViewerAction, ViewerEnvelope } from "@/lib/types";
import { q } from "../db";
import { newId } from "../util";
import { getManifest } from "./projects";

export interface ViewerAsk { type: ViewerAction["type"]; floor?: string; room?: string; apartment?: string; view?: string; feature?: string }
export interface ViewerState { scope: string; modelId?: string; floorId?: string | null }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ALIAS: Record<string, string> = { "bawarchi khana": "kitchen", "master bed": "master bedroom", "drawing room": "drawing", "tv lounge": "lounge", living: "lounge", "living room": "lounge", pool: "swimming pool", "car porch": "parking", garage: "parking", lawn: "garden", upstairs: "first floor", "2nd floor": "second floor", "1st floor": "first floor", ground: "ground floor", basement: "basement" };
function pick<T extends { id: string }>(list: T[], want: string, name: (t: T) => string): T | undefined {
  const w = ALIAS[norm(want)] ?? norm(want);
  return list.find((x) => norm(x.id) === w || norm(name(x)) === w) ?? list.find((x) => norm(name(x)).includes(w)) ?? list.find((x) => w.includes(norm(name(x))));
}
/** Resolves names to IDs that exist in the loaded manifest. Anything else is refused. */
export function resolveAction(m: Manifest, ask: ViewerAsk, state: ViewerState): { action: ViewerAction; modelId: string } {
  const model = m.models.find((x) => x.id === state.modelId) ?? m.models.find((x) => x.id === m.defaultModelId)!;
  const current = model.floors.find((f) => f.id === state.floorId) ?? model.floors[0];
  const no = (what: string, have: string[]) => new AppError("NOT_FOUND", `This 3D model has no ${what}. Available: ${have.join(", ") || "none"}.`);
  switch (ask.type) {
    case "SELECT_FLOOR": { const f = pick(model.floors, ask.floor ?? "", (x) => x.label); if (!f) throw no(`"${ask.floor}"`, model.floors.map((x) => x.label)); return { modelId: model.id, action: { type: "SELECT_FLOOR", floorId: f.id } }; }
    case "SELECT_ROOM": {
      const floors = ask.floor ? [pick(model.floors, ask.floor, (x) => x.label)].filter((x) => !!x) : [current, ...model.floors.filter((f) => f !== current)];
      for (const f of floors) { const r = pick(f.rooms, ask.room ?? "", (x) => x.name); if (r) return { modelId: model.id, action: { type: "SELECT_ROOM", floorId: f.id, roomId: r.id } }; }
      throw no(`room called "${ask.room}"`, [...new Set(model.floors.flatMap((f) => f.rooms.map((r) => r.name)))]);
    }
    case "SELECT_APARTMENT": {
      const apts = m.models.filter((x) => x.apartmentTypeId), beds = (ask.apartment ?? "").match(/(\d)\s*-?\s*bed/i)?.[1];
      const a = beds ? apts.find((x) => x.bedrooms === Number(beds)) : pick(apts, ask.apartment ?? "", (x) => x.label) ?? apts.find((x) => x.apartmentTypeId === ask.apartment);
      if (!a) throw no(`"${ask.apartment}" apartment layout`, apts.map((x) => x.label));
      return { modelId: a.id, action: { type: "SELECT_APARTMENT", apartmentTypeId: a.apartmentTypeId! } };
    }
    case "CHANGE_VIEW": if (!m.views.includes(ask.view as View)) throw no(`"${ask.view}" view`, m.views); return { modelId: model.id, action: { type: "CHANGE_VIEW", view: ask.view as View } };
    case "HIGHLIGHT_FEATURE": { const f = pick(model.features, ask.feature ?? "", (x) => x.label); if (!f) throw no(`feature called "${ask.feature}"`, model.features.map((x) => x.label)); return { modelId: model.id, action: { type: "HIGHLIGHT_FEATURE", featureId: f.id } }; }
    case "OPEN_FLOOR_PLAN": { const f = ask.floor ? pick(model.floors, ask.floor, (x) => x.label) : current; if (!f) throw no(`floor plan for "${ask.floor}"`, model.floors.map((x) => x.label)); return { modelId: model.id, action: { type: "OPEN_FLOOR_PLAN", floorPlanId: f.floorPlanId } }; }
    case "RESET_CAMERA": return { modelId: model.id, action: { type: "RESET_CAMERA" } };
  }
}
export async function sendToViewer(ask: ViewerAsk, state: ViewerState | undefined, owner: string, emit: (e: ViewerEnvelope) => void, timeoutMs = 9000): Promise<string> {
  if (!state) throw new AppError("UNAVAILABLE", "No 3D viewer is open. Open a property or project with a 3D model first.");
  const m = await getManifest(state.scope);
  if (!m) throw new AppError("NOT_FOUND", "This page has no 3D model.");
  const { action, modelId } = resolveAction(m, ask, state), id = newId("vw");
  await q("INSERT INTO viewer_requests(id,owner,action) VALUES ($1,$2,$3)", [id, owner, JSON.stringify(action)]);
  emit({ requestId: id, scope: state.scope, modelId, version: m.version, action });
  // The scene reports back through reportViewer. Success is never assumed.
  for (const end = Date.now() + timeoutMs; Date.now() < end; ) {
    const [r] = await q<{ status: string; message: string | null }>("SELECT status,message FROM viewer_requests WHERE id=$1", [id]);
    if (r.status === "ok") return r.message ?? "Done.";
    if (r.status === "error") throw new AppError("UNAVAILABLE", r.message ?? "The 3D viewer could not do that.");
    await new Promise((s) => setTimeout(s, 120));
  }
  await q("UPDATE viewer_requests SET status='error', message='timeout' WHERE id=$1 AND status='waiting'", [id]);
  throw new AppError("TIMEOUT", "The 3D viewer did not respond, so the change may not have happened.");
}
export async function reportViewer(id: string, owner: string, ok: boolean, message: string) {
  const r = await q("UPDATE viewer_requests SET status=$3, message=$4 WHERE id=$1 AND owner=$2 AND status='waiting' RETURNING id", [id, owner, ok ? "ok" : "error", message.slice(0, 200)]);
  if (!r.length) throw new AppError("NOT_FOUND", "That viewer request is no longer waiting.");
}
