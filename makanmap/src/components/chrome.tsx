"use client";
import { Heart, Menu, Scale, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, refreshMe, toggleCompare, useApp } from "@/lib/store";
import { CITIES } from "@/lib/filters";
import { Wordmark } from "./ui";

const NAV = [["/buy", "Buy"], ["/rent", "Rent"], ["/commercial", "Commercial"], ["/projects", "New projects"], ["/calculators", "Calculators"], ["/about", "About"]] as const;
export function Header() {
  const path = usePathname(), over = path === "/", [solid, setSolid] = useState(false), [open, setOpen] = useState(false), me = useApp((s) => s.me), router = useRouter();
  useEffect(() => { const f = () => setSolid(window.scrollY > 40); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  const out = async () => { await api("/api/auth/logout", {}); useApp.setState({ me: null, favorites: [], messages: [], conversationId: null }); try { localStorage.removeItem("mm_chat"); } catch {} setOpen(false); router.push("/"); router.refresh(); void refreshMe(); };
  const account = me ? <><Link href={me.role === "agent" ? "/agent" : "/dashboard"} onClick={() => setOpen(false)} className="underline-grow">{me.role === "agent" ? "Agent desk" : "Dashboard"}</Link><button onClick={out} className="underline-grow">Sign out</button></> : <Link href={path === "/login" ? "/login" : `/login?next=${encodeURIComponent(path)}`} onClick={() => setOpen(false)} className="underline-grow">Sign in</Link>;
  return <header className={`${over ? "fixed" : "sticky"} inset-x-0 top-0 z-40 text-white transition-colors duration-300 ${over && !solid && !open ? "bg-gradient-to-b from-obsidian/60 to-transparent" : "bg-obsidian"}`}>
    <div className="wrap flex h-[4.6rem] items-center justify-between gap-8">
      <Link href="/" aria-label="MakanMap home" onClick={() => setOpen(false)}><Wordmark /></Link>
      <nav aria-label="Main" className="hidden items-center gap-7 text-[.92rem] xl:flex">{NAV.map(([h, l]) => <Link key={h} href={h} aria-current={path.startsWith(h) ? "page" : undefined} className="underline-grow">{l}</Link>)}</nav>
      <div className="hidden items-center gap-6 text-[.92rem] xl:flex"><Link href="/wishlist" className="underline-grow inline-flex items-center gap-2"><Heart size={16} aria-hidden />Wishlist</Link>{account}</div>
      <button className="grid size-11 place-items-center xl:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></div>
    {open && <div id="mobile-menu" className="absolute inset-x-0 top-full h-[calc(100dvh-4.6rem)] overflow-auto bg-obsidian xl:hidden"><nav aria-label="Mobile" className="wrap flex flex-col py-6">{[...NAV, ["/wishlist", "Wishlist"], ["/help", "Help Centre"]].map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="border-b border-white/15 py-3.5 font-serif text-3xl">{l}</Link>)}<div className="flex gap-8 py-6">{account}</div></nav></div>}
  </header>;
}
export function Footer() {
  const col = (t: string, l: readonly (readonly [string, string])[]) => <div><p className="mb-3 text-sm text-gold">{t}</p><ul className="space-y-2 text-[.95rem] text-white/80">{l.map(([h, x]) => <li key={h}><Link href={h} className="hover:text-white">{x}</Link></li>)}</ul></div>;
  return <footer className="bg-obsidian pb-28 pt-24 text-white"><div className="wrap">
    <p className="h-section max-w-3xl font-serif leading-none">Your next chapter <em>starts here.</em></p>
    <div className="mt-16 grid gap-10 border-t border-white/15 pt-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <div><Wordmark /><p className="mt-4 max-w-xs text-white/70">Search, compare and explore homes across Pakistan, with the evidence behind every listing in view.</p></div>
      {col("Explore", [["/buy", "Buy"], ["/rent", "Rent"], ["/commercial", "Commercial"], ["/projects", "New projects"], ["/agents", "Agents"]])}
      {col("Cities", CITIES.slice(0, 5).map((c) => [`/buy?city=${c}`, c] as const))}
      {col("Support", [["/help", "Help Centre"], ["/calculators", "Calculators"], ["/assistant", "MakanMap AI"], ["/about", "About and data use"]])}
    </div><p className="mt-14 text-sm text-white/60">© {new Date().getFullYear()} MakanMap Pakistan. Listings marked demo are sample records.</p></div></footer>;
}
export function CompareTray() {
  const ids = useApp((s) => s.compare), path = usePathname();
  if (!ids.length || path === "/compare" || path === "/assistant") return null;
  return <aside aria-label="Compare tray" className="fixed bottom-4 left-4 z-30 flex max-w-[calc(100vw-6.5rem)] items-center gap-3 bg-white py-2 pl-4 pr-2 text-sm shadow-soft ring-1 ring-line"><Scale size={16} className="shrink-0 max-sm:hidden" aria-hidden /><ul className="flex flex-wrap gap-1.5">{ids.map((i) => <li key={i}><button onClick={() => toggleCompare(i)} aria-label={`Remove ${i} from compare`} className="num inline-flex items-center gap-1 border border-line px-2 py-1">#{i}<X size={12} aria-hidden /></button></li>)}</ul>
    {ids.length > 1 ? <Link href={`/compare?ids=${ids.join(",")}`} className="btn btn-primary min-h-10 px-4">Compare</Link> : <span className="pr-2 text-muted">Add one more</span>}</aside>;
}
