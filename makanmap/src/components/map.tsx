"use client";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import L from "leaflet";
import "leaflet.markercluster";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import type { Card } from "@/lib/types";
import { pkr, shortPkr } from "@/lib/units";

const TILES = process.env.NEXT_PUBLIC_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", ATTR = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export default function ListingMap({ items, bounds, onArea, single }: { items: Card[]; bounds?: string; onArea?: (b: string) => void; single?: boolean }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null), layer = useRef<L.MarkerClusterGroup | null>(null), pins = useRef(new Map<number, L.Marker>()), fit = useRef<(() => void) | null>(null), [moved, setMoved] = useState(false), [noTiles, setNoTiles] = useState(false), hover = useApp((s) => s.hover);
  useEffect(() => {
    const m = L.map(el.current!, { scrollWheelZoom: !single, zoomControl: false }).setView([31.5, 72.5], 6); L.control.zoom({ position: "topright" }).addTo(m); map.current = m;
    let ok = false; L.tileLayer(TILES, { attribution: ATTR, maxZoom: 18 }).on("tileload", () => { ok = true; setNoTiles(false); }).on("tileerror", () => { if (!ok) setNoTiles(true); }).addTo(m);
    layer.current = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 44, iconCreateFunction: (c) => L.divIcon({ className: "pin group", html: String(c.getChildCount()) }) }).addTo(m);
    m.on("dragend zoomend", (e) => { if (e.type === "dragend" || (m as unknown as { _userZoom?: boolean })._userZoom) setMoved(true); }); m.getContainer().addEventListener("wheel", () => { (m as unknown as { _userZoom: boolean })._userZoom = true; }, { passive: true });
    const ro = new ResizeObserver(() => { const hidden = !m.getSize().x; m.invalidateSize(); if (hidden && m.getSize().x) fit.current?.(); }); ro.observe(el.current!);
    return () => { ro.disconnect(); m.remove(); map.current = null; };
  }, [single]);
  useEffect(() => {
    const g = layer.current!, m = map.current!; g.clearLayers(); pins.current.clear();
    for (const c of items) { if (c.lat === null || c.lng === null) continue;
      const k = L.marker([c.lat, c.lng], { title: c.title, alt: `${c.title}, ${pkr(c.price_pkr)}`, icon: L.divIcon({ className: "pin", html: shortPkr(c.price_pkr) }) });
      if (!single) { const d = document.createElement("a"); d.href = `/property/${c.id}`; d.className = "block w-52 p-3 !text-obsidian"; const add = (t: string, cls: string) => { const s = document.createElement("span"); s.className = "block " + cls; s.textContent = t; d.append(s); }; add(pkr(c.price_pkr), "num text-base font-bold"); add(c.title, "font-serif text-lg leading-tight"); add(`${c.area}, ${c.city}`, "text-xs"); k.bindPopup(d, { closeButton: false }); k.on("mouseover", () => useApp.setState({ hover: c.id })).on("mouseout", () => useApp.setState({ hover: null })).on("click", () => document.querySelector(`[data-listing="${c.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }
      pins.current.set(c.id, k); g.addLayer(k); }
    const pts = [...pins.current.values()].map((p) => p.getLatLng());
    // A hidden map (mobile list view) has no size, so the fit runs again when it opens.
    fit.current = () => { if (bounds) { const [s, w, n, e] = bounds.split(",").map(Number); m.fitBounds([[s, w], [n, e]], { animate: false }); } else if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 13, animate: false }); };
    fit.current();
  }, [items, bounds, single]);
  useEffect(() => { for (const [id, p] of pins.current) p.getElement()?.classList.toggle("on", id === hover); }, [hover]);
  return <div className="relative size-full"><div ref={el} className="size-full" role="region" aria-label="Map of listings" />
    {noTiles && <p className="absolute left-3 z-[1] max-w-[17rem] max-lg:top-3 lg:bottom-7 bg-white p-2.5 text-sm shadow-soft">Street map images could not load. Markers and the list still work.</p>}
    {onArea && moved && <button className="btn btn-primary absolute left-1/2 top-3 z-[1] -translate-x-1/2 shadow-soft" onClick={() => { const b = map.current!.getBounds(); setMoved(false); onArea([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((x) => x.toFixed(4)).join(",")); }}>Search this area</button>}</div>;
}
