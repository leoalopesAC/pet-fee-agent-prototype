import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
import { ChatOpenRouter } from "@langchain/openrouter";
import { z } from "zod";
const schema = z.object({ species: z.string(), count: z.number().int() });
const js = z.toJSONSchema(schema);
const models = ["deepseek/deepseek-v4.1-flash-1214","deepseek/deepseek-v4-pro-0813","google/gemini-3.8-flash","openai/gpt-5.4-mini","anthropic/claude-haiku-5.5","anthropic/claude-sonnet-5.6"];
for (const model of models) {
  const llm = new ChatOpenRouter({ model, siteName: "Pet fee demo", provider: { require_parameters: true } });
  const t = Date.now();
  try {
    const msg = await llm.invoke("We are bringing our two cats.", { response_format: { type: "json_schema", json_schema: { name: "pets", schema: js as Record<string, unknown>, strict: true } } } as Parameters<typeof llm.invoke>[1]);
    const parsed = schema.parse(JSON.parse(String(msg.content)));
    console.log("OK  ", model, JSON.stringify(parsed), msg.usage_metadata?.input_tokens, msg.usage_metadata?.output_tokens, Date.now() - t, "ms", JSON.stringify(msg.response_metadata).slice(0,200));
  } catch (e) { console.log("FAIL", model, String((e as Error).message).slice(0, 120)); }
}
