import { handle } from "@/server/http";
import { setRequestStatus } from "@/server/services/actions";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(req, async ({ body, user }) => { await setRequestStatus(id, String((body as { status?: unknown }).status), user); return {}; }, ["write", 30]);
}
