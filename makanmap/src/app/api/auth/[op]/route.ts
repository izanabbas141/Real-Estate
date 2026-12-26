import { cookies } from "next/headers";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { claimConversations } from "@/server/ai/chat";
import { cookieOpts, handle, SESSION } from "@/server/http";
import { limit, login, logout, register, registerSchema, userFromToken } from "@/server/services/auth";
export async function POST(req: Request, { params }: { params: Promise<{ op: string }> }) {
  const { op } = await params;
  return handle(req, async ({ body, visitor }) => {
    const jar = await cookies();
    if (op === "logout") { const t = jar.get(SESSION)?.value; if (t) await logout(t); jar.delete(SESSION); return {}; }
    let token: string;
    if (op === "register") {
      const r = registerSchema.safeParse(body); if (!r.success) throw new AppError("INVALID_INPUT", r.error.issues[0].message);
      token = await register(r.data);
    } else if (op === "login") {
      const r = z.object({ email: z.string().max(160), password: z.string().max(200) }).safeParse(body); if (!r.success) throw new AppError("INVALID_INPUT", "Enter your email and password.");
      await limit(`login:${r.data.email.toLowerCase()}`, 8, 300);
      token = await login(r.data.email, r.data.password);
    } else throw new AppError("NOT_FOUND", "Not found.");
    jar.set(SESSION, token, cookieOpts(14));
    const u = (await userFromToken(token))!; await claimConversations(visitor, u.id);
    return { name: u.name, role: u.role };
  }, ["auth", 20]);
}
