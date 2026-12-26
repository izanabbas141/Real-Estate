import type { Metadata } from "next";
import { Ticket } from "@/components/desk";
import { SetContext } from "@/components/ui";
import { allHelp, searchHelp } from "@/server/services/support";
import { currentUser } from "@/server/http";
export const metadata: Metadata = { title: "Help Centre" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = ((await searchParams).q ?? "").slice(0, 200), [u, items] = await Promise.all([currentUser(), s ? searchHelp(s, 8) : allHelp()]);
  return <div className="wrap grid gap-14 pb-28 pt-12 lg:grid-cols-[1.6fr_1fr]"><SetContext ctx={{ page: "help", path: "/help" }} /><div><h1 className="h-page">Help Centre</h1><form className="mt-6 flex gap-2"><label className="flex-1"><span className="sr-only">Search help</span><input name="q" defaultValue={s} placeholder="Search help" className="field" /></label><button className="btn btn-primary">Search</button></form>{items.length ? <div className="mt-6 divide-y divide-line border-y border-line">{items.map((a) => <article key={a.slug} id={a.slug} className="py-6"><h2 className="text-3xl">{a.title}</h2><p className="mt-2 max-w-2xl">{a.body}</p></article>)}</div> : <p className="mt-6">Nothing matches &ldquo;{s}&rdquo;. Send a ticket and the team will answer.</p>}</div><section className="self-start border-t-2 border-emerald bg-white p-6 shadow-soft lg:sticky lg:top-24"><h2 className="text-3xl">Still need help?</h2><Ticket signedIn={!!u} /></section></div>;
}
