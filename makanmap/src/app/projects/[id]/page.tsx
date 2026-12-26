import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProjectUnits } from "@/components/project-units";
import { SetContext } from "@/components/ui";
import { AppError } from "@/lib/errors";
import { getManifest, getProject } from "@/server/services/projects";
type P = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => { try { return await getProject(id); } catch (e) { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; } });
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await load((await params).id); return { title: p.name, robots: p.is_fixture ? { index: false } : undefined }; }
export default async function Page({ params }: P) {
  const p = await load((await params).id), m = await getManifest(`project:${p.id}`);
  const facts = [["Developer", p.developer], ["Status", p.status.replace("_", " ")], ["Floors", p.floors ?? "Not published"], ["Progress", p.progress_pct === null ? "Not reported" : `${p.progress_pct}%, reported ${p.progress_date}`], ["Completion (estimate)", p.completion_estimate ?? "Not published"], ["Approvals", p.approvals ?? "No verified approval on record"], ["Amenities", p.amenities.join(", ")]];
  return <div className="pb-28"><SetContext ctx={{ page: "project", path: `/projects/${p.id}`, projectId: p.id, ...(m ? { viewer: { scope: `project:${p.id}`, modelId: m.defaultModelId, floorId: null, roomId: null } } : {}) }} /><div className="relative h-[min(60vh,560px)] bg-obsidian">{p.image && <Image src={p.image} alt={`Illustrative render for ${p.name}`} fill priority sizes="100vw" className="object-cover object-[50%_70%]" />}<span className="absolute bottom-3 right-3 bg-obsidian/80 px-2.5 py-1 text-xs text-white">Illustrative render</span></div>
    <div className="wrap mt-12 grid gap-12 lg:grid-cols-[1.2fr_1fr]"><div><h1 className="h-section">{p.name}</h1><p className="mt-2 text-muted">{p.area}, {p.city}</p><p className="mt-6 max-w-xl text-lg">{p.description}</p>{p.is_fixture && <p className="mt-4 text-sm text-muted">Demo project: a sample record, not a real development.</p>}</div><dl className="self-start border-t border-obsidian">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl></div>
    <div className="wrap mt-16"><ProjectUnits id={p.id} units={p.units} manifest={m} /><section className="mt-14"><h2 className="text-4xl">Payment plan</h2>{p.plan.length ? <ol className="mt-4 max-w-xl">{p.plan.map((x) => <li key={x.label} className="flex justify-between border-b border-line py-3"><span>{x.label}</span><span className="num font-semibold">{Number(x.percent)}%</span></li>)}</ol> : <p className="mt-3 text-muted">No payment plan has been published.</p>}</section></div></div>;
}
