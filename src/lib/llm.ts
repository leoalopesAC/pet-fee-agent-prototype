import { ChatOpenRouter } from "@langchain/openrouter";
import type { BaseMessageLike } from "@langchain/core/messages";
import { z } from "zod";

export type Usage = { calls: number; inputTokens: number; outputTokens: number; costUsd: number; ms: number };
export const emptyUsage = (): Usage => ({ calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, ms: 0 });
export const addUsage = (a: Usage, b: Usage): Usage => ({
  calls: a.calls + b.calls,
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  costUsd: a.costUsd + b.costUsd,
  ms: a.ms + b.ms,
});

const cache = new Map<string, ChatOpenRouter>();
/**
 * One client per model, all through OpenRouter. Swapping models is a string change.
 * No temperature: newer Claude models reject sampling parameters, and we want
 * every model called the same way so the comparison is fair.
 */
export function chatModel(model: string) {
  let m = cache.get(model);
  if (!m) {
    m = new ChatOpenRouter({
      model,
      siteName: "Pet fee demo (prototype by Leo Lopes)",
      // Only route to providers that support every parameter we send (e.g. JSON schema).
      provider: { require_parameters: true },
      maxTokens: 2000,
    });
    cache.set(model, m);
  }
  return m;
}

function usageOf(msg: { usage_metadata?: { input_tokens?: number; output_tokens?: number }; response_metadata?: Record<string, unknown> }, ms: number): Usage {
  const tu = (msg.response_metadata?.tokenUsage ?? {}) as { cost?: number };
  return {
    calls: 1,
    inputTokens: msg.usage_metadata?.input_tokens ?? 0,
    outputTokens: msg.usage_metadata?.output_tokens ?? 0,
    costUsd: typeof tu.cost === "number" ? tu.cost : 0, // real cost reported by OpenRouter
    ms,
  };
}

/**
 * Ask for JSON in a fixed shape (JSON Schema response format), then validate it in code with zod.
 * We do this directly instead of withStructuredOutput because it is the one method that
 * works on all six models (some reject forced tool calls, some lack native schema mode).
 * If the output does not parse, we retry once; the retry is counted.
 */
export async function structured<S extends z.ZodType>(model: string, schema: S, name: string, messages: BaseMessageLike[]): Promise<{ data: z.infer<S>; usage: Usage; retries: number }> {
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  let usage = emptyUsage();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = Date.now();
    const msg = await chatModel(model).invoke(messages, {
      response_format: { type: "json_schema", json_schema: { name, schema: jsonSchema, strict: true } },
    } as never);
    usage = addUsage(usage, usageOf(msg, Date.now() - t));
    try {
      const text = String(msg.content).trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
      return { data: schema.parse(JSON.parse(text)), usage, retries: attempt };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new StructuredOutputError(`${model} returned invalid JSON twice`, usage, lastErr);
}

export async function text(model: string, messages: BaseMessageLike[]): Promise<{ text: string; usage: Usage }> {
  const t = Date.now();
  const msg = await chatModel(model).invoke(messages);
  return { text: String(msg.content).trim(), usage: usageOf(msg, Date.now() - t) };
}

export class StructuredOutputError extends Error {
  constructor(message: string, public usage: Usage, public cause?: unknown) {
    super(message);
  }
}
