import { handle } from "@/server/http";
import { AppError } from "@/lib/errors";
import { actionSchemas, runAction, type ActionName } from "@/server/services/actions";
export async function POST(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return handle(req, ({ body, user }) => { if (!Object.hasOwn(actionSchemas, name)) throw new AppError("NOT_FOUND", "Unknown action."); return runAction(name as ActionName, body, user); }, ["write", 30]);
}
