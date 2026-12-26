"use client";
import { BadgeCheck, Bath, BedDouble, Box, ChevronLeft, ChevronRight, Heart, Maximize2, Scale } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toggleCompare, toggleFavorite, useApp } from "@/lib/store";
import type { Card } from "@/lib/types";
import { ago, areaText, pkr } from "@/lib/units";

export function Price({ c, className = "" }: { c: Pick<Card, "price_pkr" | "listing_type" | "rent_period">; className?: string }) {
  return <span className={`num font-bold ${className}`} dir="ltr">{pkr(c.price_pkr)}{c.listing_type === "rent" && c.price_pkr ? <span className="text-[.72em] font-medium"> per {c.rent_period}</span> : null}</span>;
}
export function Specs({ c }: { c: Card }) {
  const i = [c.bedrooms !== null && [BedDouble, `${c.bedrooms} bed`], c.bathrooms !== null && [Bath, `${c.bathrooms} bath`], [Maximize2, areaText(c.plot_value, c.plot_unit) ?? (c.covered_sqft ? `${Number(c.covered_sqft).toLocaleString("en-US")} sq ft` : null)]].filter((x) => x && x[1]) as [typeof Bath, string][];
  return <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{i.map(([I, t]) => <li key={t} className="inline-flex items-center gap-1.5"><I size={15} strokeWidth={1.5} aria-hidden />{t}</li>)}</ul>;
}
export function SaveButton({ id, className = "", label }: { id: number; className?: string; label?: boolean }) {
  const on = useApp((s) => s.favorites.includes(id)), router = useRouter();
  return <button aria-pressed={on} aria-label={on ? `Remove listing ${id} from wishlist` : `Save listing ${id} to wishlist`} onClick={async () => { if ((await toggleFavorite(id)) === "login") router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`); }} className={className}><Heart size={18} strokeWidth={1.6} fill={on ? "currentColor" : "none"} aria-hidden />{label && (on ? "Saved" : "Save")}</button>;
}
export function CompareButton({ id, className = "" }: { id: number; className?: string }) {
  const on = useApp((s) => s.compare.includes(id));
  return <button aria-pressed={on} onClick={() => toggleCompare(id)} className={`inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold ${on ? "text-emerald" : ""} ${className}`}><Scale size={16} strokeWidth={1.6} aria-hidden />{on ? "Comparing" : "Compare"}</button>;
}
export function Photo({ c, sizes, priority, controls }: { c: Card; sizes: string; priority?: boolean; controls?: boolean }) {
  const [i, setI] = useState(0), im = c.images[i];
  if (!im) return <div className="grid h-full place-items-center bg-[#e6e6dd] p-4 text-center text-sm text-muted">No photos published yet</div>;
  const go = (d: number) => setI((i + d + c.images.length) % c.images.length);
  return <><Image src={im.url} alt={im.alt} fill sizes={sizes} priority={priority} className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
    {im.illustrative && <span className="absolute bottom-2 right-2 bg-obsidian/75 px-2 py-0.5 text-[11px] text-white">{controls ? "Illustrative image" : "Render"}</span>}
    {controls && c.images.length > 1 && <div className="absolute bottom-2 left-2 flex bg-white/95">{([[-1, ChevronLeft, "Previous photo"], [1, ChevronRight, "Next photo"]] as const).map(([d, I, l]) => <button key={l} aria-label={`${l} of listing ${c.id}`} onClick={() => go(d)} className="grid size-9 place-items-center hover:bg-ivory"><I size={16} /></button>)}</div>}</>;
}
export function ListingCard({ c, compact, sizes = "(min-width:1024px) 30vw, (min-width:640px) 50vw, 100vw" }: { c: Card; compact?: boolean; sizes?: string }) {
  const hot = useApp((s) => s.hover === c.id), h = (v: number | null) => useApp.setState({ hover: v });
  return <article data-listing={c.id} onMouseEnter={() => h(c.id)} onMouseLeave={() => h(null)} onFocus={() => h(c.id)} onBlur={() => h(null)} className={`group relative bg-white transition-shadow duration-300 hover:shadow-soft ${hot ? "ring-1 ring-gold" : ""} ${compact ? "flex" : "flex flex-col"}`}>
    <div className={`relative overflow-hidden ${compact ? "w-28 shrink-0" : "aspect-[4/3]"}`}><Photo c={c} sizes={compact ? "112px" : sizes} controls={!compact} />
      {!compact && <SaveButton id={c.id} className="absolute right-2 top-2 grid size-10 place-items-center bg-white/95 text-emerald" />}</div>
    <div className={`flex min-w-0 flex-1 flex-col ${compact ? "gap-1 p-3" : "gap-2 p-5"}`}>
      <Price c={c} className={compact ? "text-base" : "text-xl"} />
      <h3 className={compact ? "text-lg" : "text-[1.55rem]"}><Link href={`/property/${c.id}`} className="hover:text-emerald">{c.title}</Link></h3>
      <p className="text-sm text-muted">{c.area}, {c.city}</p>
      <Specs c={c} />
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">{c.verified.length > 0 && <span className="inline-flex items-center gap-1 text-emerald" title={c.verified.join(", ")}><BadgeCheck size={14} aria-hidden />{c.verified.length} {c.verified.length === 1 ? "check" : "checks"} recorded</span>}{c.has_3d && <span className="inline-flex items-center gap-1 text-emerald"><Box size={13} aria-hidden />3D model</span>}{c.is_fixture && <span>Demo listing</span>}</p>
      {!compact && <div className="mt-auto flex items-center justify-between border-t border-line pt-2 text-xs text-muted"><span suppressHydrationWarning>#{c.id} · updated {ago(c.updated_at)}</span><CompareButton id={c.id} /></div>}
      {compact && <span className="text-xs text-muted">#{c.id}</span>}
    </div></article>;
}
