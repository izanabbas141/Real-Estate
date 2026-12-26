import Anthropic from "@anthropic-ai/sdk";
export type Part = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown } | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };
export interface Msg { role: "user" | "assistant"; content: Part[] }
export interface ToolSpec { name: string; description: string; input_schema: Record<string, unknown> }
export interface Turn { parts: Part[]; input: number; output: number; truncated: boolean }
/** Implement this interface to add another provider. Nothing else depends on the vendor. */
export interface Provider { model: string; run(a: { system: string; messages: Msg[]; tools: ToolSpec[]; onText: (t: string) => void; signal?: AbortSignal }): Promise<Turn> }

class ClaudeProvider implements Provider {
  private client: Anthropic;
  constructor(key: string, public model: string, private maxTokens: number) { this.client = new Anthropic({ apiKey: key, timeout: 60_000, maxRetries: 2 }); }
  async run({ system, messages, tools, onText, signal }: Parameters<Provider["run"]>[0]): Promise<Turn> {
    const s = this.client.messages.stream({ model: this.model, max_tokens: this.maxTokens, system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages: messages as Anthropic.MessageParam[], tools: tools as Anthropic.Tool[] }, { signal });
    s.on("text", onText);
    const m = await s.finalMessage();
    const parts = m.content.flatMap((b): Part[] => (b.type === "text" ? [{ type: "text", text: b.text }] : b.type === "tool_use" ? [{ type: "tool_use", id: b.id, name: b.name, input: b.input }] : []));
    return { parts, input: m.usage.input_tokens + (m.usage.cache_read_input_tokens ?? 0) + (m.usage.cache_creation_input_tokens ?? 0), output: m.usage.output_tokens, truncated: m.stop_reason === "max_tokens" };
  }
}
/** Returns null when no key is configured, so the interface can say so honestly. */
export function getProvider(): Provider | null {
  const name = process.env.AI_PROVIDER || "claude", key = process.env.ANTHROPIC_API_KEY;
  if (name === "claude" && key) return new ClaudeProvider(key, process.env.AI_MODEL || "claude-sonnet-5-6", Number(process.env.AI_MAX_OUTPUT_TOKENS) || 1500);
  return null;
}
