import { readFileSync } from "node:fs";
import schema from "../../agents/stalker_agent/turn_schema.json";
import type { BoundedPayload, ModelResult, StalkerDecision } from "../engine/types";

const INPUT_USD_PER_TOKEN = 0.15 / 1_000_000;
const OUTPUT_USD_PER_TOKEN = 0.6 / 1_000_000;

export function estimateCost(inputTokens: number, outputTokens: number): number {
  return inputTokens * INPUT_USD_PER_TOKEN + outputTokens * OUTPUT_USD_PER_TOKEN;
}

function systemPrompt(): string {
  return readFileSync(new URL("../../agents/stalker_agent/system_prompt.md", import.meta.url), "utf8");
}

export async function callModel(payload: BoundedPayload, signal: AbortSignal): Promise<ModelResult> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    throw Object.assign(new Error("no_credentials"), { code: "no_credentials" });
  }
  const model = process.env.COURSE_MODEL?.trim() || "gpt-4o-mini";
  const started = Date.now();
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 80,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: JSON.stringify(payload) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "submit_stalker_turn", strict: true, schema },
      },
    }),
  });
  const raw = (await response.json()) as {
    error?: { message?: string };
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    model?: string;
  };
  if (!response.ok) {
    throw Object.assign(new Error(raw.error?.message || "request_failed"), { code: "request_failed" });
  }
  const text = raw.choices?.[0]?.message?.content ?? "";
  let decision: StalkerDecision;
  try {
    decision = JSON.parse(text) as StalkerDecision;
  } catch {
    throw Object.assign(new Error("malformed_json"), { code: "malformed_json" });
  }
  const inputTokens = raw.usage?.prompt_tokens ?? 0;
  const outputTokens = raw.usage?.completion_tokens ?? 0;
  return {
    decision,
    latency_ms: Date.now() - started,
    tokens_used: raw.usage?.total_tokens ?? inputTokens + outputTokens,
    estimated_cost_usd: estimateCost(inputTokens, outputTokens),
    raw: { model: raw.model ?? model, content: text, usage: raw.usage ?? null },
  };
}

export async function handleStalkerRequest(body: string, signal: AbortSignal): Promise<{ status: number; json: unknown }> {
  let payload: BoundedPayload;
  try {
    payload = JSON.parse(body) as BoundedPayload;
  } catch {
    return { status: 400, json: { error: "malformed_json" } };
  }
  try {
    const result = await callModel(payload, signal);
    return { status: 200, json: result };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "request_failed";
    const status = code === "no_credentials" ? 503 : 502;
    return { status, json: { error: code } };
  }
}
