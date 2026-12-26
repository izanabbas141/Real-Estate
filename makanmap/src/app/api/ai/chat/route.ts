import { AppError } from "@/lib/errors";
import { handle } from "@/server/http";
import { chat, chatSchema } from "@/server/ai/chat";
export const maxDuration = 120;
export const POST = (req: Request) => handle(req, async ({ body, user, visitor, requestId }) => {
  const p = chatSchema.safeParse(body);
  if (!p.success) throw new AppError("INVALID_INPUT", "That message could not be read.");
  const enc = new TextEncoder(), abort = new AbortController();
  const stream = new ReadableStream({
    async start(ctl) {
      const send = (e: unknown) => { if (!abort.signal.aborted) try { ctl.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); } catch { abort.abort(); } };
      try { await chat(p.data, user, visitor, send, undefined, abort.signal); }
      catch (e) { const a = e instanceof AppError ? e : new AppError("INTERNAL", "Something went wrong. Please try again."); if (!(e instanceof AppError)) console.error(JSON.stringify({ level: "error", requestId, error: String(e) })); send({ type: "error", code: a.code, message: a.message }); }
      finally { try { ctl.close(); } catch {} }
    },
    cancel() { abort.abort(); },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-request-id": requestId, "x-accel-buffering": "no" } });
}, ["chat", Number(process.env.AI_REQUESTS_PER_MINUTE) || 20]);
