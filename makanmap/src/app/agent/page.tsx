import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Requests } from "@/components/desk";
import { Empty, SetContext } from "@/components/ui";
import { agentInbox, pkTime } from "@/server/services/actions";
import { currentUser } from "@/server/http";
export const metadata: Metadata = { title: "Agent desk", robots: { index: false } };
export default async function Page() {
  const u = await currentUser(); if (!u) redirect("/login?next=/agent");
  return <div className="wrap pb-28 pt-12"><SetContext ctx={{ page: "agent", path: "/agent" }} /><h1 className="h-page mb-8">Agent desk</h1>{u.role !== "agent" ? <Empty title="This page is for agents"><p>Your account does not have agent access.</p></Empty> : <><p className="max-w-xl text-muted">A visit is booked only when you confirm it. The visitor sees the change in their dashboard. Email and SMS are not connected yet.</p><Requests agent rows={(await agentInbox(u)).map(({ visit_at, created_at: _, ...r }) => { void _; return { ...r, when: visit_at && pkTime(visit_at) }; })} /></>}</div>;
}
