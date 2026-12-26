import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useEffect, useRef, useState } from "react";
import { manifest, Command } from "../lib/core";
export default function Viewer({ p, event, unit, choose, ack }: any) {
  let ref = useRef<HTMLDivElement>(null),
    act = useRef<any>(null),
    [bad, B] = useState(false),
    [label, S] = useState("Exterior");
  useEffect(() => {
    let el = ref.current!,
      renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch {
      B(true);
      return;
    }
    el.appendChild(renderer.domElement);
    let scene = new T.Scene(),
      cam = new T.PerspectiveCamera(44, 1, 0.05, 500),
      controls = new OrbitControls(cam, renderer.domElement),
      alive = true;
    scene.background = new T.Color("#e1e4da");
    scene.add(new T.HemisphereLight(0xffffff, 0xb0a291, 2));
    let light = new T.DirectionalLight(0xfff5dc, 2.4);
    light.position.set(5, 10, 6);
    scene.add(light);
    let floors = [new T.Group(), new T.Group()];
    function box(
      g: T.Object3D,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
    ) {
      let obj = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({ color }),
      );
      obj.position.set(x, y, z);
      g.add(obj);
      return obj;
    }
    let mark = box(scene, 0, 0, 0, 1, 0.08, 1, "#cea649");
    mark.visible = false;
    if (p.model === "sample") {
      box(scene, 0, -0.21, 0, 13, 0.22, 10, "#849984");
      box(scene, 5, -0.08, 1, 2, 0.1, 5, "#b9b5aa");
      floors.forEach((g, i) => {
        scene.add(g);
        g.position.y = i * 2.5;
        box(g, 0, 0, 0, 8, 0.18, 6, "#d5bf9e");
        for (let [x, z, w, d] of [
          [0, -3, 8, 0.12],
          [-4, 0, 0.13, 6],
          [4, 0, 0.13, 6],
          [0, 3, 8, 0.14],
        ])
          box(g, x, 1, z, w, 2, d, "#faf6ec");
        if (unit !== "Studio") {
          box(g, 0, 1, -1, 0.12, 2, 4, "#fffdf5");
          box(g, 2.6, 1, 0, 2.8, 2, 0.1, "#fffdf5");
          box(g, 2, 0.3, -1.6, 2, 0.5, 2, "#f3f1e8");
          box(g, 2, 0.6, -2.2, 1.6, 0.15, 0.5, "#b6aaa0");
          if (unit) box(g, 2, 0.35, 1.5, 2, 0.5, 2, "#f7efe4");
        }
        box(g, -2, 0.55, -2.5, 3, 1, 0.7, "#28493e");
        box(g, -2, 0.5, 1, 2.6, 0.8, 0.8, "#b78556");
        box(g, -2, 0.25, 2, 1.6, 0.4, 0.6, "#efdfc8");
        box(g, 0, 0, 3.5, 4, 0.16, 1, "#e8dfc4");
        for (let x of [-3, -1, 1, 3])
          box(g, x, 1.2, 3.08, 1.55, 1.2, 0.05, "#416163");
      });
    } else
      new GLTFLoader().load(
        "/api?file=" + p.model,
        (g) => {
          if (!alive) return;
          let bounds = new T.Box3().setFromObject(g.scene),
            s = 9 / bounds.getSize(new T.Vector3()).length();
          g.scene.scale.multiplyScalar(s);
          g.scene.position.sub(
            bounds.getCenter(new T.Vector3()).multiplyScalar(s),
          );
          scene.add(g.scene);
        },
        undefined,
        () => B(true),
      );
    let floor = unit === "2-bedroom" ? 1 : 0,
      to = new T.Vector3(10, 10, 13),
      at = new T.Vector3(0, 1, 0),
      moving = true,
      finish: any;
    cam.position.copy(to);
    controls.addEventListener("start", () => {
      moving = false;
      finish?.(false);
      finish = null;
    });
    act.current = (c: Command, done?: any) => {
      let v: string = c.value;
      if (
        !(manifest[c.kind] as readonly string[])?.includes(v) ||
        (p.model !== "sample" && v !== "Reset") ||
        (unit === "Studio" && v === "Master bedroom")
      )
        return done?.(false);
      if (c.kind === "unit") {
        if (!choose || !p.units.some((x: any) => x.type === v))
          return done?.(false);
        choose(v);
        S(v);
        return requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            done?.(!!ref.current?.querySelector("canvas")),
          ),
        );
      }
      finish?.(false);
      finish = done;
      if (c.kind === "floor") floor = v === "First" ? 1 : 0;
      floors.forEach((g, i) => {
        g.visible =
          [
            "Exterior",
            "Reset",
            "Isometric",
            "Exploded",
            "Parking",
            "Garden",
          ].includes(v) || i === floor;
        g.position.y = v === "Exploded" ? i * 5 : i * 2.5;
      });
      let y = floor * 2.5,
        points: any = {
          Kitchen: [-2, -2],
          "Master bedroom": [2, -1.6],
          "Living room": [-2, 1],
          Balcony: [0, 3.5],
          Garden: [-5, 0],
          Parking: [5, 1],
        };
      mark.visible = !!points[v];
      at.set(0, y, 0);
      to.set(7, 11 + y, 9);
      if (points[v]) {
        let [x, z] = points[v];
        if (c.kind === "feature") y = 0;
        mark.position.set(x, y + 1.2, z);
        at.set(x, y + 1, z);
        to.set(x + 0.4, y + 5, z + 2);
      }
      if (v === "Floor plan") to.set(0, y + 12, 0.001);
      if (v === "Interior") {
        at.set(-2, y + 1, -2);
        to.set(-1, y + 1.6, 2);
      }
      if (["Reset", "Exterior", "Isometric", "Exploded"].includes(v)) {
        at.set(0, 2, 0);
        to.set(v === "Isometric" ? -11 : 11, 12, 13);
      }
      S(v);
      moving = true;
    };
    let observer = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      cam.aspect = el.clientWidth / el.clientHeight;
      cam.updateProjectionMatrix();
    });
    observer.observe(el);
    let speed = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : 0.15;
    renderer.setAnimationLoop(() => {
      if (moving) {
        cam.position.lerp(to, speed);
        controls.target.lerp(at, speed);
        if (cam.position.distanceTo(to) + controls.target.distanceTo(at) < 0.03)
          moving = false;
      }
      controls.update();
      renderer.render(scene, cam);
      if (!moving && finish) {
        finish(true);
        finish = null;
      }
    });
    return () => {
      alive = false;
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      scene.traverse((o: any) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      renderer.dispose();
      el.replaceChildren();
    };
  }, [p.id, unit]);
  useEffect(() => {
    if (!event) return;
    if (
      bad ||
      event.id !== p.id ||
      event.model !== p.model ||
      event.version !== manifest.version ||
      event.scope !== (p.units ? "project" : "property")
    )
      return void ack(event.request, false);
    ref.current?.scrollIntoView({
      block: innerWidth < 900 ? "start" : "center",
    });
    act.current(event, (ok: boolean) => ack(event.request, ok));
  }, [event]);
  return (
    <>
      {p.model === "sample" && (
        <p>
          Illustrative model · {unit} · {label}
        </p>
      )}
      <div ref={ref} className="canvas" />
      {bad ? (
        <>
          <p>3D unavailable</p>
          {(p.plan || p.image != null) && (
            <img
              alt="Alternate view"
              src={p.plan ? "/api?file=" + p.plan : "/" + p.image + ".webp"}
            />
          )}
        </>
      ) : (
        Object.entries(manifest).map(
          ([kind, values]) =>
            kind !== "unit" &&
            typeof values !== "string" && (
              <div key={kind}>
                {values
                  .filter((v) => p.model === "sample" || v === "Reset")
                  .map((value) => (
                    <button
                      key={value}
                      className="chip"
                      onClick={() => act.current({ kind, value })}
                    >
                      {value}
                    </button>
                  ))}
              </div>
            ),
        )
      )}
    </>
  );
}
