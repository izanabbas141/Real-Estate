"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, refreshMe } from "@/lib/store";
export function Login({ next }: { next: string }) {
  const [reg, setReg] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false), router = useRouter();
  return <form className="w-full max-w-md" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { await api(`/api/auth/${reg ? "register" : "login"}`, Object.fromEntries(new FormData(e.currentTarget))); await refreshMe(); router.push(next); router.refresh(); } catch (x) { setErr((x as Error).message); setBusy(false); } }}>
    <h1 className="h-page">{reg ? "Create your account" : "Welcome back"}</h1><p className="mt-2 text-muted">{next !== "/dashboard" ? "You will return to where you were." : "Your saved homes, requests and visits in one place."}</p><div className="mt-7 grid gap-4">
      {reg && <label><span className="lbl">Name</span><input name="name" required minLength={2} autoComplete="name" className="field" /></label>}<label><span className="lbl">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label><label><span className="lbl">Password</span><input name="password" type="password" required minLength={reg ? 10 : 1} autoComplete={reg ? "new-password" : "current-password"} className="field" />{reg && <span className="mt-1 block text-xs text-muted">At least 10 characters</span>}</label>
      {err && <p role="alert" className="text-danger">{err}</p>}<button disabled={busy} className="btn btn-primary">{busy ? "Please wait…" : reg ? "Create account" : "Sign in"}</button></div>
    <p className="mt-6">{reg ? "Already have an account?" : "New to MakanMap?"} <button type="button" className="link font-semibold" onClick={() => { setReg(!reg); setErr(""); }}>{reg ? "Sign in" : "Create an account"}</button></p>{!reg && <p className="mt-2 text-sm text-muted">Password reset by email is not connected yet.</p>}</form>;
}
