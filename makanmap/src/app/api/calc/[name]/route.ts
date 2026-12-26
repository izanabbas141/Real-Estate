import { handle } from "@/server/http";
import { calcSchemas, runCalc, type CalcName } from "@/lib/calc";
import { AppError } from "@/lib/errors";
export async function POST(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return handle(req, async ({ body }) => { if (!Object.hasOwn(calcSchemas, name)) throw new AppError("NOT_FOUND", "Unknown calculator."); return runCalc(name as CalcName, body); });
}
