"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, refreshMe, toast } from "@/lib/store";
export interface Row { id: string; kind: string; listing_id: number; title: string; message: string | null; phone?: string | null; email?: string; when: string | null; status: string; other: string }
const KIND: Record<string, string> = { visit: "Visit request", inquiry: "Inquiry", callback: "Callback request" };
const STATUS = (r: Row) => ({ submitted: r.kind === "visit" ? "Waiting for the agent" : "Sent", confirmed: "Confirmed by the agent", declined: "Declined", cancelled: "Cancelled", closed: "Closed" })[r.status] ?? r.status;
export function Requests({ rows, agent }: { rows: Row[]; agent?: boolean }) {
  const router = useRouter(), [busy, setBusy] = useState("");
  const set = async (id: string, status: string) => { setBusy(id); try { await api(`/api/requests/${id}`, { status }); toast("Updated."); router.refresh(); } catch (e) { toast((e as Error).message); } setBusy(""); };
  if (!rows.length) return <p className="mt-3 text-muted">{agent ? "No requests yet. New inquiries and visits appear here." : "No requests yet. Request a visit from any listing."}</p>;
  return <ul className="mt-3 divide-y divide-line border-y border-line">{rows.map((r) => <li key={r.id} data-request={r.id} className="flex flex-wrap items-start justify-between gap-4 py-4"><div className="min-w-0"><p className="font-semibold">{KIND[r.kind]}: <Link className="link" href={`/property/${r.listing_id}`}>#{r.listing_id} {r.title}</Link></p>{r.when && <p className="num">{r.when}</p>}<p className="text-sm text-muted">{agent ? <>From {r.other}, {r.email}{r.phone && `, ${r.phone}`}</> : `With ${r.other}`}</p>{r.message && <p dir="auto" className="mt-1 text-sm">{r.message}</p>}</div>
    <div className="flex items-center gap-3"><span className={`text-sm font-semibold ${r.status === "confirmed" ? "text-emerald" : r.status === "declined" ? "text-danger" : ""}`}>{STATUS(r)}</span>{agent && r.status === "submitted" && <>{r.kind === "visit" && <button disabled={busy === r.id} onClick={() => set(r.id, "confirmed")} className="btn btn-primary min-h-10 px-4">Confirm visit</button>}<button disabled={busy === r.id} onClick={() => set(r.id, r.kind === "visit" ? "declined" : "closed")} className="btn btn-line min-h-10 px-4">{r.kind === "visit" ? "Decline" : "Mark handled"}</button></>}{!agent && ["submitted", "confirmed"].includes(r.status) && <button disabled={busy === r.id} onClick={() => set(r.id, "cancelled")} className="link text-sm">Cancel</button>}</div></li>)}</ul>;
}
export function Profile({ name, phone }: { name: string; phone: string | null }) {
  const save = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const d = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => String(v).trim())); try { toast((await api<{ message: string }>("/api/actions/update_profile", d)).message); void refreshMe(); } catch (x) { toast((x as Error).message); } };
  return <form onSubmit={save} className="mt-3 grid gap-3"><label><span className="lbl">Name</span><input name="name" defaultValue={name} required className="field" /></label><label><span className="lbl">Phone (optional)</span><input name="phone" type="tel" defaultValue={phone ?? ""} className="field num" /></label><button className="btn btn-line">Save profile</button></form>;
}
export function Ticket({ signedIn }: { signedIn: boolean }) {
  const [done, setDone] = useState(""), [err, setErr] = useState("");
  if (!signedIn) return <p className="mt-3"><Link href="/login?next=/help" className="link font-semibold">Sign in</Link> to open a support ticket and follow its status.</p>;
  if (done) return <p role="status" className="mt-3 text-lg text-emerald">{done}</p>;
  return <form className="mt-4 grid gap-3" onSubmit={async (e) => { e.preventDefault(); setErr(""); try { setDone((await api<{ message: string }>("/api/actions/create_ticket", Object.fromEntries(new FormData(e.currentTarget)))).message); } catch (x) { setErr((x as Error).message); } }}><label><span className="lbl">Subject</span><input name="subject" required minLength={3} maxLength={120} className="field" /></label><label><span className="lbl">What do you need help with?</span><textarea name="body" dir="auto" required minLength={5} maxLength={2000} rows={4} className="field" /></label>{err && <p role="alert" className="text-danger">{err}</p>}<button className="btn btn-primary">Send ticket</button></form>;
}
