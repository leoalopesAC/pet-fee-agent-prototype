/**
 * The models we compare. Prices are OpenRouter list prices (USD per 1M tokens),
 * fetched Dec 22, 2026. Measured cost per call comes back from OpenRouter itself;
 * these are only used for estimates in the UI.
 */
export type ModelInfo = {
  id: string; // OpenRouter model id
  label: string;
  lab: string;
  role: string;
  inputPerM: number;
  outputPerM: number;
};

export const MODELS: ModelInfo[] = [
  { id: "deepseek/deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash", lab: "DeepSeek", role: "Cheapest: can it hold the rules?", inputPerM: 0.034, outputPerM: 0.46 },
  { id: "deepseek/deepseek-v4-pro-0813", label: "DeepSeek V4 Pro", lab: "DeepSeek", role: "DeepSeek's bigger model", inputPerM: 1.32, outputPerM: 3.96 },
  { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash", lab: "Google", role: "Fast mid-price model", inputPerM: 0.825, outputPerM: 4.125 },
  { id: "openai/gpt-5.4-mini", label: "GPT-5.4 mini", lab: "OpenAI", role: "OpenAI's mid-price model", inputPerM: 0.75, outputPerM: 4.5 },
  { id: "anthropic/claude-haiku-5.5", label: "Claude Haiku 5.5", lab: "Anthropic", role: "Anthropic's cheap model", inputPerM: 0.1, outputPerM: 0.5 },
  { id: "anthropic/claude-sonnet-5.6", label: "Claude Sonnet 5.6", lab: "Anthropic", role: "Quality bar (also the AI judge)", inputPerM: 2, outputPerM: 10 },
];

/** The judge is fixed so every model is graded by the same grader. */
export const JUDGE_MODEL = "anthropic/claude-sonnet-5.6";
export const DEFAULT_MODEL = process.env.DEFAULT_MODEL ?? "anthropic/claude-haiku-5.5";

export const modelInfo = (id: string) => MODELS.find((m) => m.id === id);
