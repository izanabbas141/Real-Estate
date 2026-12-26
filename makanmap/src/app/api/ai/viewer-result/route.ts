import { handle } from "@/server/http";
import { reportViewer } from "@/server/services/viewer";
export const POST = (req: Request) => handle(req, async ({ body, user, visitor }) => { const b = body as { requestId?: unknown; ok?: unknown; message?: unknown }; await reportViewer(String(b.requestId), user?.id ?? visitor, b.ok === true, String(b.message ?? "")); return {}; });
