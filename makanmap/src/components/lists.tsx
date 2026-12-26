"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, toggleCompare, useApp } from "@/lib/store";
import type { Card, CompareResult } from "@/lib/types";
import { ListingCard } from "./listing-card";
import { Empty } from "./ui";
export function Wishlist() {
  const { me, ready, favorites } = useApp(), [items, setItems] = useState<Card[] | null>(null), [err, setErr] = useState(""), key = favorites.join(",");
  useEffect(() => { if (!ready || !me) return; let on = true; (key ? api<Card[]>(`/api/listings?ids=${key}`) : Promise.resolve([])).then((r) => on && setItems(r), (e) => on && setErr(e.message)); return () => { on = false; }; }, [key, me, ready]);
  if (ready && !me) return <Empty title="Sign in to see your wishlist"><p>Saved homes stay with your account on every device.</p><Link href="/login?next=/wishlist" className="btn btn-primary mt-5">Sign in</Link></Empty>;
  if (err) return <p role="alert" className="text-danger">{err}</p>;
  if (!items) return <div className="grid gap-6 sm:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-80" />)}</div>;
  if (!items.length) return <Empty title="Nothing saved yet"><p>Use the heart on any listing to keep it here.</p><Link href="/buy" className="btn btn-primary mt-5">Browse homes</Link></Empty>;
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((c) => <div key={c.id}>{c.status !== "active" && <p className="bg-obsidian px-4 py-2 text-sm text-white">No longer available</p>}<ListingCard c={c} /></div>)}</div>;
}
const PRI = [["Asking price", "Lower price"], ["Covered area", "More space"], ["Bedrooms", "More bedrooms"], ["Price per covered sq ft", "Lower price per sq ft"]] as const;
export function Compare({ r }: { r: CompareResult | null }) {
  const ids = useApp((s) => s.compare), router = useRouter(), [diff, setDiff] = useState(false), [pri, setPri] = useState<string>("");
  if (!r) return <Empty title="Choose at least two homes">{ids.length > 1 ? <Link href={`/compare?ids=${ids.join(",")}`} className="btn btn-primary mt-4">Compare the {ids.length} you picked</Link> : <><p>Use Compare on any listing card. You can compare up to four.</p><Link href="/buy" className="btn btn-primary mt-5">Browse homes</Link></>}</Empty>;
  const val = (c: Card): number | null => pri === "Asking price" ? c.price_pkr : pri === "Covered area" ? Number(c.covered_sqft) || null : pri === "Bedrooms" ? c.bedrooms : c.price_pkr && Number(c.covered_sqft) ? c.price_pkr / Number(c.covered_sqft) : null, up = pri === "Covered area" || pri === "Bedrooms";
  const vs = r.items.map(val), known = vs.filter((v) => v !== null), best = pri && known.length > 1 ? (up ? Math.max(...known) : Math.min(...known)) : null, lead = r.items.filter((_, i) => vs[i] === best);
  const remove = (id: number) => { if (ids.includes(id)) toggleCompare(id); const left = r.items.filter((x) => x.id !== id).map((x) => x.id); router.push(left.length > 1 ? `/compare?ids=${left.join(",")}` : "/compare"); };
  return <><div className="mb-5 flex flex-wrap items-end gap-6"><label><span className="lbl">What matters most to you?</span><select className="field min-w-56" value={pri} onChange={(e) => setPri(e.target.value)}><option value="">Choose a priority</option>{PRI.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-4.5 accent-emerald" checked={diff} onChange={(e) => setDiff(e.target.checked)} />Show differences only</label></div>
    {best !== null && <p role="status" className="mb-5 border-l-2 border-gold pl-4 text-lg">On {pri.toLowerCase()} alone, {lead.map((c) => `#${c.id}`).join(" and ")} {lead.length > 1 ? "lead" : "leads"}. Weigh that against location, condition and recorded checks.</p>}
    <div className="overflow-x-auto bg-white"><table className="w-full min-w-[44rem] border-collapse text-left"><thead><tr><td className="w-44" />{r.items.map((c) => <th key={c.id} scope="col" className="p-4 align-top font-normal"><div className="flex items-start justify-between gap-2"><Link href={`/property/${c.id}`} className="font-serif text-2xl leading-tight hover:text-emerald">{c.title}</Link><button aria-label={`Remove #${c.id}`} onClick={() => remove(c.id)} className="grid size-9 shrink-0 place-items-center"><X size={16} /></button></div><span className="text-sm text-muted">#{c.id}{c.status !== "active" && " · No longer available"}</span></th>)}</tr></thead>
      <tbody>{r.rows.filter((x) => !diff || x.differs).map((x) => <tr key={x.label} className="border-t border-line"><th scope="row" className="p-4 text-sm font-medium text-muted">{x.label}</th>{x.values.map((v, i) => <td key={i} className={`num p-4 align-top ${x.label === pri && vs[i] === best ? "bg-gold/25 font-bold" : x.differs ? "font-semibold" : "text-muted"}`}>{v ?? <span className="font-normal text-muted">Not published</span>}</td>)}</tr>)}</tbody></table></div><p className="mt-4 text-sm text-muted">{r.notes.join(" ")}</p></>;
}
