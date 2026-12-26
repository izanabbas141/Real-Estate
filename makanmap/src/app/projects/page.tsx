import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Empty, SetContext } from "@/components/ui";
import { CITIES } from "@/lib/filters";
import { pkr } from "@/lib/units";
import { projectFilter, searchProjects } from "@/server/services/projects";
export const metadata: Metadata = { title: "New projects" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const raw = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => v)), p = projectFilter.safeParse(raw), f = p.success ? p.data : {}, items = await searchProjects(f);
  const sel = (n: string, l: string, o: [string, string][], v?: string | number) => <label><span className="lbl">{l}</span><select name={n} defaultValue={v ?? ""} className="field"><option value="">Any</option>{o.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></label>;
  return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "projects", path: "/projects" }} /><h1 className="h-page">New projects</h1><form className="mt-6 grid gap-3 border-y border-line py-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">{sel("city", "City", CITIES.map((c) => [c, c]), f.city)}{sel("project_status", "Status", [["planned", "Planned"], ["under_construction", "Under construction"], ["completed", "Completed"]], f.project_status)}{sel("bedrooms", "Bedrooms", [["0", "Studio"], ["1", "1"], ["2", "2"], ["3", "3"]], f.bedrooms)}<label><span className="lbl">Project name</span><input name="project_name" defaultValue={f.project_name} className="field" /></label><label><span className="lbl">Developer</span><input name="developer" defaultValue={f.developer} className="field" /></label><button className="btn btn-primary">Search</button></form>
    {items.length ? <div className="mt-10 grid gap-10 md:grid-cols-2">{items.map((x) => <article key={x.id}><Link href={`/projects/${x.id}`} className="group block"><div className="relative aspect-[4/3] overflow-hidden">{x.image && <Image src={x.image} alt={`Illustrative render for ${x.name}`} fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}<span className="absolute bottom-2 right-2 bg-obsidian/75 px-2 py-0.5 text-xs text-white">Illustrative render</span></div><h2 className="mt-4 text-4xl">{x.name}</h2></Link><p className="mt-1 text-muted">{x.developer} · {x.area}, {x.city}</p><p className="num mt-2 font-semibold">{x.from_price ? `From ${pkr(x.from_price)}` : "Prices not published"}</p></article>)}</div> : <div className="mt-10"><Empty title="No project matches those filters"><Link href="/projects" className="link">Show all projects</Link></Empty></div>}</div>;
}
