import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { AppError } from "@/lib/errors";
import { userFromToken, limit, type User } from "./services/auth";
import { newId, sha } from "./util";
const secure = process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1";
export const SESSION = "mm_session", VISITOR = "mm_visitor";
export const cookieOpts = (days: number) => ({ httpOnly: true, sameSite: "lax" as const, secure, path: "/", maxAge: days * 86400 });
export async function currentUser(): Promise<User | null> { return userFromToken((await cookies()).get(SESSION)?.value); }
export async function visitor(): Promise<string> {
  const jar = await cookies(); let v = jar.get(VISITOR)?.value;
  if (!v || v.length < 20) { v = randomBytes(24).toString("base64url"); jar.set(VISITOR, v, cookieOpts(90)); }
  return sha(v);
}
export interface Req { user: User | null; visitor: string; body: unknown; requestId: string }
/** Shared wrapper: same-origin check, size cap, rate limit, request ID, safe errors. */
export async function handle(request: Request, fn: (r: Req) => Promise<unknown>, rate: [string, number] = ["api", 120]) {
  const requestId = newId("rq"), headers = { "x-request-id": requestId, "cache-control": "no-store" };
  try {
    if (request.method !== "GET") {
      const o = request.headers.get("origin");
      if (!o || new URL(o).host !== request.headers.get("host")) throw new AppError("FORBIDDEN", "Cross-site requests are not allowed.");
      if (Number(request.headers.get("content-length") ?? 0) > 64_000) throw new AppError("INVALID_INPUT", "That request is too large.");
    }
    const known = (await cookies()).has(VISITOR), user = await currentUser(), v = await visitor();
    // Callers that drop cookies share one bucket, so clearing them does not bypass the limit.
    const ip = process.env.TRUST_PROXY === "1" ? request.headers.get("x-forwarded-for")?.split(",")[0].trim() : undefined;
    if (user || known) await limit(`${rate[0]}:${user?.id ?? v}`, rate[1], 60);
    else await limit(`${rate[0]}:new:${ip ?? "all"}`, rate[1] * (ip ? 1 : 10), 60);
    let body: unknown = {};
    if (request.method !== "GET" && request.method !== "DELETE") { try { body = await request.json(); } catch { throw new AppError("INVALID_INPUT", "The request was not valid JSON."); } }
    const out = await fn({ user, visitor: v, body, requestId });
    return out instanceof Response ? out : Response.json({ ok: true, data: out }, { headers });
  } catch (e) {
    const err = e instanceof AppError ? e : new AppError("INTERNAL", "Something went wrong. Please try again.");
    if (!(e instanceof AppError)) console.error(JSON.stringify({ level: "error", requestId, error: e instanceof Error ? e.stack : String(e) }));
    return Response.json({ ok: false, error: { code: err.code, message: err.message, requestId } }, { status: err.status, headers });
  }
}
