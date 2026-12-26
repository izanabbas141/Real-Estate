import { handle } from "@/server/http";
import { resolvePending } from "@/server/services/actions";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(req, ({ body, user }) => resolvePending(id, (body as { confirm?: unknown }).confirm === true, user), ["write", 30]);
}
