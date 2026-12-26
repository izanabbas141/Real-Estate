import { handle } from "@/server/http";
import { deleteConversation, history } from "@/server/ai/chat";
type P = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: P) { const { id } = await params; return handle(req, ({ user, visitor }) => history(id, user, visitor)); }
export async function DELETE(req: Request, { params }: P) { const { id } = await params; return handle(req, async ({ user, visitor }) => ({ deleted: (await deleteConversation(id, user, visitor)).length })); }
