"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { CalcResult, PageContext } from "@/lib/types";
import { boot, useApp } from "@/lib/store";

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-2.5 font-serif text-[1.6rem] font-semibold tracking-tight ${className}`}><svg width="22" height="26" viewBox="0 0 22 26" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M1.5 25V11L11 1.8 20.5 11v14" /><path d="M7 25v-7.5a4 4 0 0 1 8 0V25" stroke="#C9A66B" /></svg>MakanMap</span>;
}
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title} className={`m-auto max-h-[92dvh] w-[min(94vw,${wide ? "1200px" : "560px"})] overflow-auto rounded-sm bg-ivory p-0 text-obsidian shadow-soft backdrop:bg-obsidian/70 max-sm:mb-0 max-sm:w-full max-sm:max-w-none`} style={{ width: wide ? "min(94vw,1200px)" : "min(94vw,560px)" }}>
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-ivory px-5 py-3"><h2 className="text-2xl">{title}</h2><button onClick={onClose} aria-label="Close" className="grid size-10 place-items-center"><X size={20} /></button></div>
    <div className="p-5">{open && children}</div></dialog>;
}
export function CalcView({ r }: { r: CalcResult }) {
  return <div className="border border-line bg-white" data-testid="calc-result">
    <dl className="divide-y divide-line">{r.outputs.map((o) => <div key={o.label} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2.5"><dt className="text-sm text-muted">{o.label}</dt><dd className={`num ${o.strong ? "text-lg font-bold text-emerald" : "font-semibold"}`}>{o.value}</dd></div>)}</dl>
    <details className="border-t border-line px-4 py-2.5 text-sm"><summary className="font-semibold">Formula, inputs and assumptions</summary>
      <ul className="mt-2 space-y-1">{r.formula.map((f) => <li key={f}>{f}</li>)}</ul>
      <dl className="mt-3 grid gap-1">{r.inputs.map((i) => <div key={i.label} className="flex justify-between gap-4"><dt className="text-muted">{i.label}</dt><dd className="num text-right">{i.value}</dd></div>)}</dl>
      <ul className="mt-3 list-disc space-y-1 pl-4 text-muted">{[...r.assumptions, ...r.limitations].map((a) => <li key={a}>{a}</li>)}</ul></details></div>;
}
/** Tells the assistant what the visitor is looking at. */
export function SetContext({ ctx }: { ctx: PageContext }) {
  const s = JSON.stringify(ctx);
  useEffect(() => { useApp.setState((p) => { const c = JSON.parse(s) as PageContext; return { page: { ...c, viewer: c.viewer ?? (p.page.viewer && p.page.path === c.path ? p.page.viewer : undefined) }, dropContext: false }; }); }, [s]);
  return null;
}
export function Boot() {
  const toast = useApp((s) => s.toast);
  useEffect(() => { void boot(); }, []);
  return <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-24 z-[70] flex justify-center px-4">{toast && <p className="rounded-sm bg-obsidian px-5 py-3 text-sm text-white shadow-soft">{toast}</p>}</div>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) { return <div className="border-y border-line py-14 text-center"><p className="font-serif text-3xl">{title}</p>{children && <div className="mx-auto mt-3 max-w-md text-muted">{children}</div>}</div>; }
