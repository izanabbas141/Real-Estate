"use client";
import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import type { Floor, Model, Room, View } from "@/lib/types";

export interface SceneState { model: Model; floorId: string; roomId: string | null; featureId: string | null; view: View; token: number }
const H = 2.9, STEP = 3.2;
const TINT: Record<string, string> = { living: "#d8c7a8", bedroom: "#c9d2c6", kitchen: "#d9d9d2", bath: "#bfd0d2", hall: "#e4dfd2", outdoor: "#b9b2a2", gym: "#c7c3cf" };
function Box({ p, s, c, o, e }: { p: [number, number, number]; s: [number, number, number]; c: string; o?: number; e?: boolean }) {
  return <mesh position={p} castShadow={!o} receiveShadow><boxGeometry args={s} /><meshStandardMaterial color={c} roughness={.8} transparent={!!o} opacity={o ?? 1} emissive={e ? c : "#000"} emissiveIntensity={e ? .35 : 0} /></mesh>;
}
function Furniture({ r }: { r: Room }) {
  const x = r.x + r.w / 2, z = r.z + r.d / 2;
  if (r.kind === "bedroom") return <><Box p={[x, .28, r.z + 1.35]} s={[1.8, .4, 2.1]} c="#ece7da" /><Box p={[x, .5, r.z + 1.75]} s={[1.84, .1, 1.25]} c="#123d32" /><Box p={[x, .55, r.z + .22]} s={[2, 1.1, .12]} c="#7a5638" /></>;
  if (r.kind === "kitchen") return <><Box p={[x, .45, r.z + .45]} s={[r.w - .5, .9, .6]} c="#123d32" /><Box p={[x, .92, r.z + .45]} s={[r.w - .5, .05, .64]} c="#f3f0e8" /><Box p={[x, .45, z + .4]} s={[Math.min(1.8, r.w * .5), .9, .7]} c="#efeae0" /></>;
  if (r.kind === "living") return <><Box p={[x, .02, z]} s={[r.w * .6, .03, r.d * .5]} c="#efe9db" /><Box p={[x, .35, z + r.d * .25]} s={[Math.min(2.6, r.w * .6), .55, .85]} c="#8c8a7c" /><Box p={[x, .75, z + r.d * .25 + .38]} s={[Math.min(2.6, r.w * .6), .5, .2]} c="#8c8a7c" /><Box p={[x, .22, z - .2]} s={[1.1, .34, .6]} c="#7a5638" /></>;
  if (r.kind === "bath") return <><Box p={[x, .3, r.z + .6]} s={[Math.min(1.5, r.w - .4), .55, .75]} c="#ffffff" /></>;
  return null;
}
function RoomMesh({ r, wall, outer, on, label, glass, furnish, lit }: { r: Room; wall: number; outer: [number, number, number, number]; on: boolean; label: boolean; glass: boolean; furnish: boolean; lit?: boolean }) {
  const t = .12, open = r.kind === "outdoor", h = open ? 1 : wall, c = open ? "#9fb0a8" : "#f4f1ea", [x0, z0, x1, z1] = outer;
  const edges: { p: [number, number, number]; s: [number, number, number]; ext: boolean; ax: "x" | "z"; dir: number }[] = [
    { p: [r.x + r.w / 2, h / 2, r.z], s: [r.w, h, t], ext: r.z <= z0 + .01, ax: "z", dir: -1 }, { p: [r.x + r.w / 2, h / 2, r.z + r.d], s: [r.w, h, t], ext: r.z + r.d >= z1 - .01, ax: "z", dir: 1 },
    { p: [r.x, h / 2, r.z + r.d / 2], s: [t, h, r.d], ext: r.x <= x0 + .01, ax: "x", dir: -1 }, { p: [r.x + r.w, h / 2, r.z + r.d / 2], s: [t, h, r.d], ext: r.x + r.w >= x1 - .01, ax: "x", dir: 1 }];
  return <group><Box p={[r.x + r.w / 2, -.03, r.z + r.d / 2]} s={[r.w, .1, r.d]} c={on ? "#c9a66b" : TINT[r.kind] ?? "#ddd"} e={on} />
    {h > .05 && edges.filter((e) => !open || e.ext).map((e, i) => <group key={i}><Box p={e.p} s={e.s} c={c} o={open ? .45 : undefined} />
      {glass && e.ext && !open && r.kind !== "bath" && <><Box p={[e.p[0] + (e.ax === "x" ? e.dir * (lit ? -.04 : .04) : 0), 1.5, e.p[2] + (e.ax === "z" ? e.dir * (lit ? -.04 : .04) : 0)]} s={e.ax === "z" ? [r.w * .62, 1.7, t] : [t, 1.7, r.d * .62]} c={lit ? "#cfe3ea" : "#22343a"} e={lit} /></>}</group>)}
    {furnish && <Furniture r={r} />}
    {label && <Html position={[r.x + r.w / 2, .35, r.z + r.d / 2]} center zIndexRange={[5, 0]} pointerEvents="none"><span className={`whitespace-nowrap px-1.5 py-0.5 text-[11px] font-semibold ${on ? "bg-gold text-obsidian" : "bg-white/90 text-obsidian"}`}>{r.name}</span></Html>}</group>;
}
const bounds = (m: Model): [number, number, number, number] => { const r = m.floors.flatMap((f) => f.rooms); return [Math.min(...r.map((x) => x.x)), Math.min(...r.map((x) => x.z)), Math.max(...r.map((x) => x.x + x.w)), Math.max(...r.map((x) => x.z + x.d))]; };

function Building({ s }: { s: SceneState }) {
  const { model, view } = s, sel = model.floors.find((f) => f.id === s.floorId)!, b = bounds(model), whole = view === "exterior", ex = view === "exploded_view";
  return <>{model.floors.map((f: Floor) => {
    if (!whole && !ex && f.level > sel.level) return null;
    if (view === "floor_plan" && f !== sel) return null;
    const on = f === sel, y = f.level * (ex ? STEP * 1.9 : STEP), solid = whole || (!on && !ex);
    return <group key={f.id} position={[0, y, 0]}>{f.rooms.map((r) => <RoomMesh key={r.id} r={r} outer={b} wall={solid || (view === "interior" && on) ? H : 1.1} on={on && s.roomId === r.id} label={on && !whole && view !== "interior"} glass={solid || view === "interior"} lit={view === "interior"} furnish={!solid && (on || ex)} />)}
      {solid && f.rooms.filter((r) => r.kind !== "outdoor").map((r) => <Box key={r.id} p={[r.x + r.w / 2, H + .1, r.z + r.d / 2]} s={[r.w + .3, .2, r.d + .3]} c="#cfcabd" />)}</group>;
  })}
    {model.features.map((f) => { const on = s.featureId === f.id, base = { pool: "#2f7f8a", garden: "#6f8f5e", parking: "#a9a59a" }[f.kind]; if (!base && !on) return null; if (!base && ex) return null; if (!whole && f.y > sel.level * STEP + .1) return null;
      return <group key={f.id}><Box p={[f.x + f.w / 2, f.y + (base ? .02 : .15), f.z + f.d / 2]} s={[f.w, on && !base ? .2 : .08, f.d]} c={on ? "#c9a66b" : base!} e={on} o={on && !base ? .8 : undefined} />{on && <Html position={[f.x + f.w / 2, f.y + 1, f.z + f.d / 2]} center pointerEvents="none"><span className="whitespace-nowrap bg-gold px-2 py-1 text-xs font-bold text-obsidian">{f.label}</span></Html>}</group>; })}</>;
}
function Rig({ s, onArrive, still }: { s: SceneState; onArrive: (t: number) => void; still: boolean }) {
  const ctl = useRef<Controls>(null), goal = useRef<{ p: THREE.Vector3; t: THREE.Vector3; token: number } | null>(null), start = useRef(0), first = useRef(true);
  const target = useMemo(() => {
    const [x0, z0, x1, z1] = bounds(s.model), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, f = s.model.floors.find((q) => q.id === s.floorId)!, ex = s.view === "exploded_view", y = f.level * (ex ? STEP * 1.9 : STEP);
    const size = Math.max(x1 - x0, z1 - z0), top = s.model.floors.length * STEP, r = f.rooms.find((q) => q.id === s.roomId), ft = s.model.features.find((q) => q.id === s.featureId), V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
    if (ft) { const a = V(ft.x + ft.w / 2, ft.y, ft.z + ft.d / 2); return { t: a, p: a.clone().add(V(size * .35, size * .55 + 3, size * .8)) }; }
    if (s.view === "interior") { const q = r ?? f.rooms.find((k) => k.kind === "living") ?? f.rooms[0]; return { p: V(q.x + q.w - .45, y + 1.65, q.z + q.d - .45), t: V(q.x + q.w * .3, y + 1, q.z + q.d * .25) }; }
    if (r && s.view !== "exterior" && !ex) { const a = V(r.x + r.w / 2, y, r.z + r.d / 2); return { t: a, p: a.clone().add(V(2.5, 6.5, 6)) }; }
    if (s.view === "floor_plan") return { t: V(cx, y, cz), p: V(cx, y + size * 1.25 + 2, cz + .01) };
    if (ex) { const m = s.model.floors.length * STEP * .85; return { t: V(cx, m, cz), p: V(cx + size * 1.1, m + size * .75, cz + size * 1.5) }; }
    if (s.view === "exterior") return { t: V(cx, top * .42, cz), p: V(cx + size * .85, top * .55 + 3, cz + size * 1.35) };
    return { t: V(cx, y, cz), p: V(cx + size * .7, y + size * .95, cz + size * .95) };
  }, [s]);
  useEffect(() => { goal.current = { ...target, token: s.token }; start.current = performance.now(); }, [target, s.token]);
  useFrame(({ camera: cam }, dt) => {
    const pc = cam as THREE.PerspectiveCamera, fov = s.view === "interior" ? 68 : 42; if (pc.fov !== fov) { pc.fov = fov; pc.updateProjectionMatrix(); }
    const g = goal.current, c = ctl.current; if (!g || !c) return;
    const k = still || first.current || performance.now() - start.current > 1600 ? 1 : 1 - Math.exp(-Math.min(dt, .1) * 4.5); first.current = false;
    cam.position.lerp(g.p, k); c.target.lerp(g.t, k); c.update();
    if (cam.position.distanceTo(g.p) < .06) { goal.current = null; onArrive(g.token); }
  });
  return <OrbitControls ref={ctl as never} makeDefault enableDamping={false} minDistance={.5} maxDistance={70} maxPolarAngle={Math.PI / 2.02} onStart={() => { const g = goal.current; if (g) { goal.current = null; onArrive(g.token); } }} />;
}
export default function Scene({ state, onArrive, onLost }: { state: SceneState; onArrive: (t: number) => void; onLost: () => void }) {
  const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  return <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ fov: 42, position: [18, 14, 24], near: .1, far: 200 }} onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onLost)}>
    <color attach="background" args={["#e9e8df"]} /><hemisphereLight args={["#ffffff", "#a9ab9c", 2.5]} /><directionalLight position={[14, 24, 16]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={24} shadow-camera-bottom={-20} />
    <mesh rotation-x={-Math.PI / 2} position-y={-.09} receiveShadow><planeGeometry args={[160, 160]} /><meshStandardMaterial color="#d5d6c9" /></mesh>
    <Building s={state} /><Rig s={state} onArrive={onArrive} still={still} /></Canvas>;
}
