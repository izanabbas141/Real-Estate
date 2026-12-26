"use client";
import { ArrowUp, Box, Check, CircleAlert, Copy, Maximize2, MessageSquareText, Mic, RotateCcw, ThumbsDown, ThumbsUp, Trash2, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, clearChat, refreshMe, sendChat, settlePending, toast, useApp, type ChatMsg } from "@/lib/store";
import type { Block, PendingView } from "@/lib/types";
import { searchHref } from "@/lib/filters";
import { pkr } from "@/lib/units";
import { filterChips } from "./filter-chips";
import { ListingCard } from "./listing-card";
import { CalcView } from "./ui";

const SUGGEST = ["Find a house in Islamabad under Rs. 2 Crore", "Islamabad mein 2 crore tak 5 Marla ka ghar dikhao", "لاہور میں ۴ کروڑ تک گھر دکھائیں", "How do I request a visit?"];
const rtl = (t: string) => /[\u0600-\u06FF]/.test(t);

function Confirm({ p }: { p: PendingView }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const go = async (confirm: boolean) => { setBusy(true); setErr(""); try { settlePending(p.id, await api<PendingView>(`/api/pending/${p.id}`, { confirm })); if (confirm) void refreshMe(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <div className="border border-gold bg-white p-4" data-testid="confirm"><p className="font-serif text-xl">{p.title}</p>
    <dl className="mt-2 space-y-1.5 text-sm">{p.lines.map((l) => <div key={l.label}><dt className="text-muted">{l.label}</dt><dd className="break-words font-medium" dir="auto">{l.value}</dd></div>)}</dl>
    {p.status === "pending" ? <div className="mt-4 flex gap-2"><button disabled={busy} onClick={() => go(true)} className="btn btn-primary min-h-10 flex-1">{busy ? "Working…" : "Confirm"}</button><button disabled={busy} onClick={() => go(false)} className="btn btn-line min-h-10">Cancel</button></div>
      : <p className={`mt-3 flex gap-2 text-sm font-medium ${p.status === "failed" ? "text-danger" : "text-emerald"}`}>{p.status === "done" ? <Check size={18} className="shrink-0" /> : <CircleAlert size={18} className="shrink-0" />}{p.result?.message ?? (p.status === "cancelled" ? "Cancelled. Nothing was changed." : "In progress")}</p>}
    {err && <p role="alert" className="mt-2 text-sm text-danger">{err}</p>}</div>;
}
export function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case "listings": return <div className="space-y-2"><ul className="flex flex-wrap gap-1.5 text-xs">{filterChips(b.result.filters).map((c) => <li key={c.key} className="border border-line bg-white px-2 py-1">{c.label}</li>)}</ul>
      {b.result.items.map((c) => <ListingCard key={c.id} c={c} compact />)}
      {b.result.total > 0 ? <Link href={b.result.href} className="link inline-block text-sm font-semibold">Open {b.result.total === 1 ? "this result" : `all ${b.result.total}`} in search and map</Link>
        : b.result.suggestions.map((s) => <Link key={s.label} href={searchHref(s.filters)} className="link mr-4 text-sm font-semibold">{s.label} ({s.total})</Link>)}</div>;
    case "property": return <ListingCard c={b.card} compact />;
    case "comparison": return <div className="overflow-x-auto border border-line bg-white"><table className="w-full text-left text-sm"><thead><tr><td className="p-2.5" />{b.result.items.map((i) => <th key={i.id} scope="col" className="min-w-32 p-2.5 align-top"><Link href={`/property/${i.id}`} className="link">#{i.id} {i.title}</Link></th>)}</tr></thead><tbody>{b.result.rows.filter((r) => r.differs).map((r) => <tr key={r.label} className="border-t border-line"><th scope="row" className="p-2.5 font-medium text-muted">{r.label}</th>{r.values.map((v, i) => <td key={i} className="num p-2.5">{v ?? "Not published"}</td>)}</tr>)}</tbody></table><p className="border-t border-line p-2.5 text-xs text-muted">Showing differences only. {b.result.notes.join(" ")} <Link className="link" href={`/compare?ids=${b.result.items.map((i) => i.id).join(",")}`}>Full comparison</Link></p></div>;
    case "calculation": return <CalcView r={b.result} />;
    case "projects": return <ul className="divide-y divide-line border border-line bg-white">{b.items.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className="block p-3 hover:bg-ivory"><span className="font-serif text-lg">{p.name}</span><span className="block text-sm text-muted">{p.developer} · {p.area}, {p.city} · {p.from_price ? `from ${pkr(p.from_price)}` : "Prices not published"}</span></Link></li>)}</ul>;
    case "agents": return <ul className="divide-y divide-line border border-line bg-white">{b.items.map((a) => <li key={a.id} className="p-3"><Link href={`/agents#${a.id}`} className="font-semibold">{a.name}</Link><span className="block text-sm text-muted">{a.agency}, {a.city}. {a.verification_scope ?? "No checks recorded"}</span></li>)}</ul>;
    case "articles": return <p className="text-sm">From the Help Centre: {b.items.map((a, i) => <span key={a.slug}>{i > 0 && ", "}<Link className="link" href={`/help#${a.slug}`}>{a.title}</Link></span>)}</p>;
    case "viewer": return <p className={`flex gap-2 border bg-white p-3 text-sm ${b.ok ? "border-line text-emerald" : "border-danger/40 text-danger"}`}><Box size={17} className="mt-0.5 shrink-0" aria-hidden />{b.ok ? "Viewer confirmed" : "Viewer did not change"}</p>;
    case "confirm": return <Confirm p={b.pending} />;
    case "error": return <p className="flex gap-2 border border-danger/40 bg-white p-3 text-sm text-danger"><CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden /><span>{b.message}{b.href && <> <Link href={b.href} className="link font-semibold">Sign in</Link></>}</span></p>;
  }
}
function Message({ m, last }: { m: ChatMsg; last: boolean }) {
  const all = useApp((s) => s.messages), fb = async (v: number) => { if (!m.id) return; try { await api("/api/ai/feedback", { messageId: m.id, value: v }); useApp.setState((s) => ({ messages: s.messages.map((x) => (x.key === m.key ? { ...x, feedback: v } : x)) })); } catch (e) { toast((e as Error).message); } };
  if (m.role === "user") return <div className="flex justify-end"><p dir="auto" className="max-w-[85%] whitespace-pre-wrap break-words bg-emerald px-4 py-2.5 text-white">{m.text}</p></div>;
  const ic = "grid size-9 place-items-center text-muted hover:text-emerald";
  return <div className="space-y-3">{m.error && <p role="alert" className="border border-danger/40 bg-white p-3 text-sm text-danger">{m.error}</p>}
    {m.text && <p dir={rtl(m.text) ? "rtl" : "ltr"} className="whitespace-pre-wrap break-words" data-testid="reply">{m.text}</p>}
    {m.blocks.map((b, i) => <BlockView key={i} b={b} />)}
    {m.streaming && <p className="flex items-center gap-2 text-sm text-muted"><span className="size-2 rounded-full bg-gold" style={{ animation: "dot 1s infinite" }} />{m.tool ?? "Thinking"}</p>}
    {!m.streaming && m.text && <div className="-ml-2 flex"><button className={ic} aria-label="Copy reply" onClick={() => navigator.clipboard.writeText(m.text).then(() => toast("Copied"), () => toast("Copying is blocked in this browser."))}><Copy size={15} /></button><button className={`${ic} ${m.feedback === 1 ? "text-emerald" : ""}`} aria-pressed={m.feedback === 1} aria-label="Good reply" onClick={() => fb(1)}><ThumbsUp size={15} /></button><button className={`${ic} ${m.feedback === -1 ? "text-emerald" : ""}`} aria-pressed={m.feedback === -1} aria-label="Poor reply" onClick={() => fb(-1)}><ThumbsDown size={15} /></button>
      {last && <button className={ic} aria-label="Regenerate reply" onClick={() => { const u = all.at(-2); if (u) void sendChat(u.text, { regenerate: true }); }}><RotateCcw size={15} /></button>}</div>}</div>;
}
interface Speech { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void }
export function Thread({ full }: { full?: boolean }) {
  const { messages, busy, page, dropContext, mode, notice } = useApp(), [text, setText] = useState(""), [rec, setRec] = useState<Speech | null>(null), [canTalk, setCanTalk] = useState(false), router = useRouter(), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages]);
  useEffect(() => { const t = setTimeout(() => setCanTalk("SpeechRecognition" in window || "webkitSpeechRecognition" in window)); return () => clearTimeout(t); }, []);
  const send = (t: string) => { setText(""); void sendChat(t, { onListings: (h) => { if (page.page === "search") router.push(h, { scroll: false }); } }); };
  const talk = () => { if (rec) { rec.stop(); return; } const W = window as unknown as Record<string, new () => Speech>, r = new (W.SpeechRecognition ?? W.webkitSpeechRecognition)(); r.lang = messages.some((m) => m.role === "user" && rtl(m.text)) ? "ur-PK" : "en-PK"; r.interimResults = false; r.onresult = (e) => setText(e.results[0][0].transcript); r.onend = () => setRec(null); r.onerror = () => { setRec(null); toast("Voice input did not work. Please type instead."); }; setRec(r); r.start(); };
  const chip = dropContext ? null : page.propertyId ? `Property #${page.propertyId}` : page.projectId ? "This project" : null;
  return <div className="flex h-full min-h-0 flex-col bg-ivory text-obsidian">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent><div className={`space-y-5 p-4 sm:p-5 ${full ? "mx-auto max-w-3xl" : ""}`} aria-live="polite" aria-busy={busy}>
      {!messages.length && <div><p className="font-serif text-3xl leading-tight">Assalam-o-Alaikum. I&apos;m MakanMap AI.</p><p className="mt-2 text-muted">I search real listings, compare homes, run calculations and move the 3D viewer. Write in English, Urdu or Roman Urdu.</p><ul className="mt-5 divide-y divide-line border-y border-line">{SUGGEST.map((s) => <li key={s}><button dir="auto" onClick={() => send(s)} className="w-full py-3 text-start hover:text-emerald">{s}</button></li>)}</ul></div>}
      {messages.map((m, i) => <Message key={m.key} m={m} last={i === messages.length - 1} />)}<div ref={end} /></div></div>
    <form className={`border-t border-line bg-white p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] ${full ? "mx-auto w-full max-w-3xl" : ""}`} onSubmit={(e) => { e.preventDefault(); send(text); }}>
      {notice && <p className="mb-2 text-sm">{notice}</p>}{mode === "basic" && !notice && <p className="mb-2 text-xs text-muted">Basic mode: no AI model is connected, so replies follow fixed rules. Results are still live records.</p>}
      {chip && <p className="mb-2 inline-flex items-center gap-1.5 border border-line px-2 py-1 text-xs font-semibold">{chip}<button type="button" aria-label="Stop using this page as context" onClick={() => useApp.setState({ dropContext: true })}><X size={13} /></button></p>}
      <div className="flex items-end gap-2"><label className="sr-only" htmlFor={full ? "chat-full" : "chat-panel"}>Message MakanMap AI</label><textarea id={full ? "chat-full" : "chat-panel"} dir="auto" rows={1} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) send(text); } }} placeholder="Ask in any language" className="field max-h-32 resize-none" />
        {canTalk && <button type="button" onClick={talk} aria-pressed={!!rec} aria-label={rec ? "Stop voice input" : "Voice input"} className={`btn btn-line size-[2.9rem] shrink-0 p-0 ${rec ? "text-danger" : ""}`}><Mic size={18} /></button>}
        <button disabled={busy || !text.trim()} aria-label="Send" className="btn btn-primary size-[2.9rem] shrink-0 p-0"><ArrowUp size={19} /></button></div></form></div>;
}
export function ClearButton() { const n = useApp((s) => s.messages.length); return <button disabled={!n} aria-label="Delete chat history" className="grid size-10 place-items-center disabled:opacity-40" onClick={async () => { if (!confirm("Delete this chat history? This cannot be undone.")) return; try { await clearChat(); toast("Chat history deleted."); } catch (e) { toast((e as Error).message); } }}><Trash2 size={17} /></button>; }
export function ChatPanel() {
  const open = useApp((s) => s.chatOpen), path = usePathname(), launch = useRef<HTMLButtonElement>(null), panel = useRef<HTMLElement>(null);
  const close = () => { useApp.setState({ chatOpen: false }); requestAnimationFrame(() => launch.current?.focus()); };
  useEffect(() => { if (open) panel.current?.querySelector("textarea")?.focus({ preventScroll: true }); }, [open]);
  if (path === "/assistant") return null;
  return <>{!open && <button ref={launch} onClick={() => useApp.setState({ chatOpen: true })} className="btn btn-primary fixed bottom-4 right-4 z-30 min-h-13 shadow-soft ring-1 ring-gold/60 max-sm:size-13 max-sm:p-0" aria-label="Open MakanMap AI"><MessageSquareText size={19} aria-hidden /><span className="max-sm:hidden">Ask MakanMap AI</span></button>}
    {open && <aside ref={panel} role="dialog" aria-label="MakanMap AI" onKeyDown={(e) => { if (e.key === "Escape") close(); }} className="fixed bottom-0 right-0 z-50 flex h-dvh w-full flex-col bg-ivory shadow-soft sm:w-[430px] sm:border-l sm:border-line">
      <div className="flex items-center justify-between bg-emerald py-2 pl-5 pr-2 text-white"><p className="font-serif text-xl">MakanMap AI</p><div className="flex"><ClearButton /><Link href="/assistant" aria-label="Open full page" onClick={() => useApp.setState({ chatOpen: false })} className="grid size-10 place-items-center"><Maximize2 size={16} /></Link><button onClick={close} aria-label="Close chat" className="grid size-10 place-items-center"><X size={19} /></button></div></div>
      <div className="min-h-0 flex-1"><Thread /></div></aside>}</>;
}
