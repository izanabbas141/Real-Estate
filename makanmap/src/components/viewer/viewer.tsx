"use client";
import dynamic from "next/dynamic";
import { RotateCcw } from "lucide-react";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import type { Manifest, Model, View, ViewerEnvelope } from "@/lib/types";
import { Dialog } from "../ui";
import type { SceneState } from "./scene";
const Scene = dynamic(() => import("./scene"), { ssr: false, loading: () => <div className="skeleton size-full" /> });
const VIEW: Record<View, string> = { exterior: "Exterior", interior: "Interior", isometric: "Cutaway", floor_plan: "From above", exploded_view: "Exploded" };
class Guard extends Component<{ children: ReactNode; onFail: () => void }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } componentDidCatch() { this.props.onFail(); } render() { return this.state.bad ? null : this.props.children; } }
export function FloorPlan({ model, floorId, roomId }: { model: Model; floorId: string; roomId?: string | null }) {
  const f = model.floors.find((x) => x.id === floorId)!, x0 = Math.min(...f.rooms.map((r) => r.x)), z0 = Math.min(...f.rooms.map((r) => r.z)), x1 = Math.max(...f.rooms.map((r) => r.x + r.w)), z1 = Math.max(...f.rooms.map((r) => r.z + r.d));
  return <svg viewBox={`${x0 - .3} ${z0 - .3} ${x1 - x0 + .6} ${z1 - z0 + .6}`} className="max-h-[70vh] w-full bg-white" role="img" aria-label={`Floor plan, ${f.label}: ${f.rooms.map((r) => r.name).join(", ")}`}>{f.rooms.map((r) => <g key={r.id}><rect x={r.x} y={r.z} width={r.w} height={r.d} fill={r.id === roomId ? "#ecdcbd" : r.kind === "outdoor" ? "#eef0ea" : "#fff"} stroke="#0d1614" strokeWidth=".09" strokeDasharray={r.kind === "outdoor" ? ".25 .15" : undefined} /><text textAnchor="middle" fontSize={Math.min(.42, r.w / r.name.length * 1.7)} fill="#0d1614" x={r.x + r.w / 2} y={r.z + r.d / 2}>{r.name}</text><text textAnchor="middle" fontSize=".28" fill="#56625c" x={r.x + r.w / 2} y={r.z + r.d / 2 + .45}>{r.w} × {r.d} m</text></g>)}</svg>;
}
export function Viewer({ scope, manifest, onModel }: { scope: string; manifest: Manifest; onModel?: (m: Model) => void }) {
  const init = manifest.models.find((m) => m.id === manifest.defaultModelId)!;
  const start = (m: Model): Omit<SceneState, "token"> => ({ model: m, floorId: m.floors[0].id, roomId: null, featureId: null, view: m.apartmentTypeId ? "isometric" : "exterior" });
  const [s, setS] = useState<SceneState>({ ...start(init), token: 0 }), [live, setLive] = useState(false), [dead, setDead] = useState(false), [plan, setPlan] = useState<string | null>(null), box = useRef<HTMLElement>(null), waits = useRef(new Map<number, (ok: boolean) => void>()), n = useRef(0), cur = useRef(s);
  const go = useCallback((p: Partial<SceneState>) => { const next = { ...cur.current, ...p, token: ++n.current }; cur.current = next; setS(next); setLive(true); if (p.model) onModel?.(p.model); return next.token; }, [onModel]);
  const arrive = useCallback((t: number) => { for (const [k, f] of waits.current) if (k <= t) { f(k === t); waits.current.delete(k); } }, []);
  useEffect(() => {
    // "waits" outlives renders on purpose: it holds one resolver per command until the camera arrives.
    const pending = waits.current;
    const exec = async (e: ViewerEnvelope) => {
      const no = (message: string) => ({ ok: false, message });
      if (e.scope !== scope || e.version !== manifest.version) return no("The page changed before the viewer could respond.");
      const model = manifest.models.find((m) => m.id === e.modelId), a = e.action; if (!model) return no("That model is not loaded.");
      if (dead && a.type !== "OPEN_FLOOR_PLAN") return no("3D is not available in this browser. The floor plan is shown instead.");
      const floor = (id: string) => model.floors.find((f) => f.id === id), base = model === cur.current.model ? {} : start(model);
      let p: Partial<SceneState>, msg: string;
      switch (a.type) {
        case "SELECT_FLOOR": { const f = floor(a.floorId); if (!f) return no("That floor is not in this model."); p = { ...base, floorId: f.id, roomId: null, featureId: null, view: "isometric" }; msg = `Showing the ${f.label.toLowerCase()}.`; break; }
        case "SELECT_ROOM": { const f = floor(a.floorId), r = f?.rooms.find((q) => q.id === a.roomId); if (!f || !r) return no("That room is not in this model."); p = { ...base, floorId: f.id, roomId: r.id, featureId: null, view: "isometric" }; msg = `Showing the ${r.name.toLowerCase()} on the ${f.label.toLowerCase()}.`; break; }
        case "SELECT_APARTMENT": if (model.apartmentTypeId !== a.apartmentTypeId) return no("That apartment layout is not loaded."); p = start(model); msg = `Showing the ${model.label.toLowerCase()} layout.`; break;
        case "CHANGE_VIEW": if (!manifest.views.includes(a.view)) return no("That view is not supported."); p = { view: a.view, featureId: null, ...(a.view === "exterior" || a.view === "exploded_view" ? { roomId: null } : {}) }; msg = `Switched to the ${VIEW[a.view].toLowerCase()} view.`; break;
        case "HIGHLIGHT_FEATURE": { const f = model.features.find((q) => q.id === a.featureId); if (!f) return no("That feature is not in this model."); p = { ...base, featureId: f.id, roomId: null, view: model.apartmentTypeId ? "isometric" : "exterior" }; msg = `Highlighted: ${f.label.toLowerCase()}.`; break; }
        case "RESET_CAMERA": p = start(cur.current.model); msg = "The camera is back at the starting view."; break;
        case "OPEN_FLOOR_PLAN": { const f = model.floors.find((q) => q.floorPlanId === a.floorPlanId); if (!f) return no("That floor plan is not available."); go({ ...base, floorId: f.id, roomId: null }); setPlan(f.id); return { ok: true, message: `Opened the ${f.label.toLowerCase()} plan.` }; }
        default: return no("Unknown viewer command.");
      }
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      box.current?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
      const t = go(p), ok = await new Promise<boolean>((res) => { pending.set(t, res); setTimeout(() => { if (pending.delete(t)) res(false); }, 7500); });
      return ok ? { ok, message: `${msg}${manifest.illustrative ? " This is an illustrative demo model." : ""}` } : no("The 3D scene did not finish that change.");
    };
    useApp.setState({ exec }); return () => { useApp.setState((x) => (x.exec === exec ? { exec: null } : x)); };
  }, [scope, manifest, dead, go]);
  useEffect(() => { useApp.setState((x) => ({ page: { ...x.page, viewer: { scope, modelId: s.model.id, floorId: s.floorId, roomId: s.roomId } } })); }, [scope, s]);
  useEffect(() => () => useApp.setState((x) => (x.page.viewer?.scope === scope ? { page: { ...x.page, viewer: undefined } } : x)), [scope]);
  const fail = () => { setDead(true); for (const f of waits.current.values()) f(false); waits.current.clear(); };
  const floor = s.model.floors.find((f) => f.id === s.floorId)!, tab = (on: boolean) => `min-h-10 border px-3 text-sm font-semibold ${on ? "border-emerald bg-emerald text-white" : "border-line bg-white hover:border-emerald"}`;
  return <section ref={box} aria-label="3D viewer" data-testid="viewer" data-floor={s.floorId} data-room={s.roomId ?? ""} data-view={s.view} data-model={s.model.id} data-feature={s.featureId ?? ""} className="border border-line bg-white">
    <div className="relative h-[min(68vh,620px)] bg-[#e9e8df]">{dead ? <div className="h-full overflow-auto p-4"><p className="mb-3 text-sm">3D is not available in this browser, so here is the floor plan.</p><FloorPlan model={s.model} floorId={s.floorId} roomId={s.roomId} /></div>
      : live ? <Guard onFail={fail}><Scene state={s} onArrive={arrive} onLost={fail} /></Guard> : <div className="grid h-full place-items-center p-6 text-center"><div><p className="font-serif text-4xl">Walk through the model</p><p className="mx-auto mt-2 max-w-sm text-muted">Choose floors and rooms, or ask MakanMap AI to take you there.</p><button onClick={() => { const g = document.createElement("canvas").getContext("webgl2"); if (!g) fail(); g?.getExtension("WEBGL_lose_context")?.loseContext(); go({}); }} className="btn btn-primary mt-5">Explore in 3D</button></div></div>}
      {manifest.illustrative && <p className="absolute left-3 top-3 max-w-[70%] bg-obsidian/85 px-2.5 py-1 text-xs text-white">{manifest.note}</p>}</div>
    <div className="flex flex-wrap items-end justify-between gap-4 p-4">
      <div className="space-y-3">{manifest.models.length > 1 && <div role="group" aria-label="Layout" className="flex flex-wrap gap-1.5">{manifest.models.map((m) => <button key={m.id} aria-pressed={m === s.model} className={tab(m === s.model)} onClick={() => go(start(m))}>{m.label}</button>)}</div>}
        <div role="group" aria-label="View" className="flex flex-wrap gap-1.5">{manifest.views.map((v) => <button key={v} aria-pressed={s.view === v} className={tab(s.view === v)} onClick={() => go({ view: v, featureId: null, ...(v === "exterior" || v === "exploded_view" ? { roomId: null } : {}) })}>{VIEW[v]}</button>)}<button className={`${tab(false)} inline-flex items-center gap-1.5`} onClick={() => go(start(s.model))}><RotateCcw size={14} />Reset</button></div></div>
      <div className="flex flex-wrap items-end gap-3"><label><span className="lbl">Floor</span><select className="field min-w-36" value={s.floorId} onChange={(e) => go({ floorId: e.target.value, roomId: null, featureId: null, view: s.view === "exterior" ? "isometric" : s.view })}>{s.model.floors.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        <label><span className="lbl">Room</span><select className="field min-w-40" value={s.roomId ?? ""} onChange={(e) => go({ roomId: e.target.value || null, featureId: null, view: s.view === "exterior" ? "isometric" : s.view })}><option value="">Whole floor</option>{floor.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button className="btn btn-line" onClick={() => setPlan(s.floorId)}>Floor plan</button></div></div>
    <Dialog open={!!plan} onClose={() => setPlan(null)} title={`${floor.label} plan`} wide><FloorPlan model={s.model} floorId={plan ?? s.floorId} roomId={s.roomId} /><p className="mt-3 text-sm text-muted">{manifest.note}</p></Dialog></section>;
}
