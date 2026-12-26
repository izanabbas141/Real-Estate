import { handle } from "@/server/http";
import { AppError } from "@/lib/errors";
import { runTool, TOOLS } from "@/server/ai/tools";
/** Direct access to read-only and calculator tools, e.g. /api/ai/tools/search-properties. */
export async function POST(req: Request, { params }: { params: Promise<{ tool: string }> }) {
  const name = (await params).tool.replaceAll("-", "_");
  return handle(req, async ({ body, user, visitor }) => {
    if (!Object.hasOwn(TOOLS, name) || !/^(search|get|compare|calculate|find)_/.test(name)) throw new AppError("NOT_FOUND", "Unknown tool.");
    const r = await runTool(name, body, { user, owner: user?.id ?? visitor, conversationId: null, page: { page: "api", path: "/" }, state: {}, emit: () => {} });
    if (!r.ok) throw new AppError(r.code as never, (r.data as { message: string }).message);
    return r.data;
  });
}
