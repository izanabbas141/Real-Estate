import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Profile, Requests } from "@/components/desk";
import { SetContext } from "@/components/ui";
import { searchHref } from "@/lib/filters";
import { dashboard, pkTime } from "@/server/services/actions";
import { currentUser } from "@/server/http";
export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };
export default async function Page() {
  const u = await currentUser(); if (!u) redirect("/login?next=/dashboard");
  const d = await dashboard(u), H = "text-3xl";
  return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "dashboard", path: "/dashboard" }} /><h1 className="h-page">Hello, {u.name}</h1><div className="mt-10 grid gap-14 lg:grid-cols-[1.7fr_1fr]"><div className="space-y-12"><section><h2 className={H}>Visits and inquiries</h2><Requests rows={d.requests.map(({ visit_at, created_at: _, ...r }) => { void _; return { ...r, when: visit_at && pkTime(visit_at) }; })} /></section>
    <section><h2 className={H}>Saved searches</h2>{d.searches.length ? <ul className="mt-3 divide-y divide-line border-y border-line">{d.searches.map((s) => <li key={s.id} className="py-3"><Link className="link font-semibold" href={searchHref(s.filters)}>{s.name}</Link></li>)}</ul> : <p className="mt-3 text-muted">Use Save search on any results page.</p>}</section><section><h2 className={H}>Support tickets</h2>{d.tickets.length ? <ul className="mt-3 divide-y divide-line border-y border-line">{d.tickets.map((t) => <li key={t.id} className="flex justify-between gap-4 py-3"><span>{t.subject}</span><span className="text-sm text-muted">{t.id} · {t.status}</span></li>)}</ul> : <p className="mt-3 text-muted">No tickets. <Link href="/help" className="link">Open the Help Centre</Link></p>}</section></div>
    <div className="space-y-12"><section><h2 className={H}>Wishlist</h2><p className="mt-3"><Link href="/wishlist" className="link font-semibold">{d.favorites.length} saved {d.favorites.length === 1 ? "home" : "homes"}</Link></p></section><section><h2 className={H}>Profile</h2><p className="mt-2 text-sm text-muted">{u.email}</p><Profile name={u.name} phone={u.phone} /></section></div></div></div>;
}
