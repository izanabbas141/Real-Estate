import type { Metadata } from "next";
import { Empty, SetContext } from "@/components/ui";
import { CITIES } from "@/lib/filters";
import { findAgents } from "@/server/services/support";
export const metadata: Metadata = { title: "Agents" };
export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string; name?: string }> }) {
  const f = await searchParams, a = await findAgents(f.city, f.name);
  return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "agents", path: "/agents" }} /><h1 className="h-page">Agents</h1><form className="mt-6 grid gap-3 border-y border-line py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label><span className="lbl">City</span><select name="city" className="field" defaultValue={f.city ?? ""}><option value="">All cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label><label><span className="lbl">Name or agency</span><input name="name" className="field" defaultValue={f.name} /></label><button className="btn btn-primary">Search</button></form>
    {a.length ? <ul className="mt-6 grid gap-x-10 md:grid-cols-2">{a.map((x) => <li key={x.id} id={x.id} className="border-b border-line py-6"><h2 className="text-3xl">{x.name}</h2><p className="text-muted">{x.agency}, {x.city}</p>{x.bio && <p className="mt-2">{x.bio}</p>}<p className="mt-2 text-sm">{x.verification_scope ?? "No checks recorded"} · {x.listings} active {x.listings === 1 ? "listing" : "listings"}{x.is_fixture && " · Demo profile"}</p></li>)}</ul> : <Empty title="No agent matches that search" />}</div>;
}
