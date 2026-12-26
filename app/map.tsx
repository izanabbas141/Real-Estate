import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { money } from "../lib/core";
export default function MapView({ rows, bounds, highlight, hover }: any) {
  let el = useRef<HTMLDivElement>(null),
    ref = useRef<any>(null),
    [bad, B] = useState(false);
  let ids = rows.map((p: any) => p.id).join();
  useEffect(() => {
    let m = (ref.current = L.map(el.current!, {
      scrollWheelZoom: false,
    }).setView([31, 71], 5));
    let observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(el.current!);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    })
      .addTo(m)
      .on("tileerror", () => B(true));
    let points = rows.filter((x: any) => x.lat != null && x.lng != null);
    if (points.length)
      m.fitBounds(
        points.map((p: any) => [p.lat, p.lng]),
        { padding: [65, 65], maxZoom: 14 },
      );
    let group = L.layerGroup().addTo(m);
    function draw() {
      group.clearLayers();
      let clusters: any[] = [];
      for (let p of points) {
        let pt = m.latLngToLayerPoint([p.lat, p.lng]),
          c = clusters.find(
            (g) => g.pt.distanceTo(pt) < 85 && m.getZoom() < 18,
          );
        if (c) c.items.push(p);
        else clusters.push({ pt, items: [p] });
      }
      for (let { items } of clusters) {
        let p = items[0],
          multi = items.length > 1,
          span = document.createElement("span");
        span.textContent = multi
          ? items.length + " homes"
          : money(p.price).replace("PKR ", "");
        span.dataset.ids = items.map((x: any) => x.id).join(",");
        let pin = L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            html: span,
            className: "marker",
            iconSize: [90, 32],
          }),
        }).addTo(group);
        if (multi)
          pin.on("click", () => m.setView([p.lat, p.lng], m.getZoom() + 2));
        else {
          let a = document.createElement("a");
          a.href = "/property/" + p.id;
          a.textContent = p.title + " · " + money(p.price) + " ↗";
          pin.bindPopup(a);
          pin
            .on("mouseover", () => highlight?.(p.id))
            .on("mouseout", () => highlight?.(""));
        }
      }
    }
    draw();
    m.on("zoomend", draw);
    return () => {
      observer.disconnect();
      m.remove();
    };
  }, [ids]);
  useEffect(() => {
    el.current
      ?.querySelectorAll<HTMLElement>("[data-ids]")
      .forEach((e) =>
        e.classList.toggle(
          "focusPin",
          e.dataset.ids!.split(",").includes(hover),
        ),
      );
  }, [hover]);
  return (
    <>
      <div ref={el} style={{ height: "100%" }} />
      {bounds && (
        <button
          className="btn area"
          onClick={() => bounds(ref.current.getBounds().toBBoxString())}
        >
          Search this area
        </button>
      )}
      {bad && <span className="bad">Map tiles unavailable · use the list</span>}
    </>
  );
}
