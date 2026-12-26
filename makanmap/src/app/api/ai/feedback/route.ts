import { handle } from "@/server/http";
import { setFeedback } from "@/server/ai/chat";
export const POST = (req: Request) => handle(req, async ({ body, user, visitor }) => { const b = body as { messageId?: unknown; value?: unknown }; await setFeedback(Number(b.messageId) || 0, b.value === 1 ? 1 : -1, user, visitor); return {}; });
