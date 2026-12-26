import { randomBytes, scrypt as _s, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { getDb, q } from "../db";
import { newId, sha } from "../util";
const scrypt = promisify(_s) as (p: string, s: string, n: number) => Promise<Buffer>;
export interface User { id: string; email: string; name: string; phone: string | null; role: "user" | "agent" | "moderator" | "admin" }
export async function hashPassword(p: string) { const s = randomBytes(16).toString("hex"); return `${s}:${(await scrypt(p, s, 64)).toString("hex")}`; }
async function check(p: string, h: string) { const [s, k] = h.split(":"); return timingSafeEqual(await scrypt(p, s, 64), Buffer.from(k, "hex")); }
const DUMMY = `${"0".repeat(32)}:${"0".repeat(128)}`;
export const registerSchema = z.object({ name: z.string().trim().min(2, "Enter your name").max(80), email: z.email("Enter a valid email").trim().toLowerCase().max(160), password: z.string().min(10, "Use at least 10 characters").max(200) });
export async function register(i: z.infer<typeof registerSchema>) {
  const id = newId("usr");
  const r = await (await getDb()).query("INSERT INTO users(id,email,name,password_hash) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING RETURNING id", [id, i.email, i.name, await hashPassword(i.password)]);
  if (!r.rows.length) throw new AppError("CONFLICT", "An account with this email already exists. Sign in instead.");
  return startSession(id);
}
export async function login(email: string, password: string) {
  const [u] = await q<{ id: string; password_hash: string }>("SELECT id,password_hash FROM users WHERE email=$1", [email.trim().toLowerCase()]);
  if (!(await check(password, u?.password_hash ?? DUMMY)) || !u) throw new AppError("AUTH_REQUIRED", "Email or password is incorrect.");
  return startSession(u.id);
}
async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await q("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '14 days')", [sha(token), userId]);
  return token;
}
export async function userFromToken(token?: string): Promise<User | null> {
  if (!token) return null;
  return (await q<User>("SELECT u.id,u.email,u.name,u.phone,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()", [sha(token)]))[0] ?? null;
}
export const logout = (token: string) => q("DELETE FROM sessions WHERE token_hash=$1", [sha(token)]);
export function need(u: User | null, ...roles: User["role"][]): User {
  if (!u) throw new AppError("AUTH_REQUIRED", "Please sign in to continue.");
  if (roles.length && !roles.includes(u.role)) throw new AppError("FORBIDDEN", "Your account does not have permission to do that.");
  return u;
}
/** Fixed-window limiter in the database, so it holds across server instances. */
export async function limit(key: string, max: number, seconds: number) {
  const [r] = await q<{ count: number }>(`INSERT INTO rate_limits(key,count,resets_at) VALUES ($1,1,now()+make_interval(secs=>$2))
    ON CONFLICT (key) DO UPDATE SET count=CASE WHEN rate_limits.resets_at<now() THEN 1 ELSE rate_limits.count+1 END, resets_at=CASE WHEN rate_limits.resets_at<now() THEN now()+make_interval(secs=>$2) ELSE rate_limits.resets_at END RETURNING count`, [key, seconds]);
  if (r.count > max) throw new AppError("RATE_LIMITED", "Too many requests. Please wait a minute and try again.");
}
export const audit = (actor: string | null, action: string, target: string, detail: object = {}) => q("INSERT INTO audit_events(actor,action,target,detail) VALUES ($1,$2,$3,$4)", [actor, action, target, JSON.stringify(detail)]);
