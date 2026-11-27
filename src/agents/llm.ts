import { readFileSync } from "node:fs";
import { join } from "node:path";
import schema from "../../agents/stalker_agent/turn_schema.json";
import type { BoundedPayload, ModelResult, StalkerDecision } from "../engine/types";

const INPUT_USD_PER_TOKEN = 0.3 / 1_000_000;
const OUTPUT_USD_PER_TOKEN = 2.5 / 1_000_000;
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const responseSchema = { ...schema } as Record<string, unknown>;
delete responseSchema.additionalProperties;

export function estimateCost(inputTokens: number, outputTokens: number): number {
  return inputTokens * INPUT_USD_PER_TOKEN + outputTokens * OUTPUT_USD_PER_TOKEN;
}

function systemPrompt(): string {
  return readFileSync(new URL("../../agents/stalker_agent/system_prompt.md", import.meta.url), "utf8");
}

function loadLocalEnv(): void {
  const files = [join(process.cwd(), ".env")];
  try {
    files.push(new URL("../../.env", import.meta.url).pathname);
  } catch {
    // The module URL is not a file path in this runtime.
  }
  for (const file of files) {
    let text = "";
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (key && process.env[key] == null) process.env[key] = value;
    }
  }
}

export async function callModel(payload: BoundedPayload, signal: AbortSignal): Promise<ModelResult> {
  loadLocalEnv();
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw Object.assign(new Error("no_credentials"), { code: "no_credentials" });
  }
  const model = process.env.COURSE_MODEL?.trim() || DEFAULT_MODEL;
  const started = Date.now();
  const redact = (value: string) => value.split(key).join("[redacted]");
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        headers: {
          "x-goog-api-key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt() }] },
          contents: [{ role: "user", parts: [{ text: JSON.stringify(payload) }] }],
          generationConfig: {
            maxOutputTokens: 256,
            responseMimeType: "application/json",
            responseSchema,
            thinkingConfig: { thinkingLevel: "minimal" },
          },
        }),
      },
    );
  } catch (error) {
    if (signal.aborted) throw Object.assign(new Error("timeout"), { code: "timeout" });
    const cause = error && typeof error === "object" && "cause" in error ? error.cause : undefined;
    const causeCode =
      cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string" ? cause.code : "";
    const message = causeCode || (error instanceof Error ? error.message : "network");
    throw Object.assign(new Error(redact(message)), { code: causeCode ? `network:${causeCode}` : "network" });
  }
  const raw = (await response.json()) as {
    error?: { message?: string; status?: string };
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      thoughtsTokenCount?: number;
      totalTokenCount?: number;
    };
    modelVersion?: string;
  };
  if (!response.ok) {
    const message = redact(raw.error?.message || "request_failed");
    const status = raw.error?.status?.toLowerCase() || "request_failed";
    throw Object.assign(new Error(message), { code: status });
  }
  const parts = raw.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  let decision: StalkerDecision;
  try {
    decision = JSON.parse(text) as StalkerDecision;
  } catch {
    throw Object.assign(new Error("malformed_json"), { code: "malformed_json" });
  }
  const inputTokens = raw.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens =
    (raw.usageMetadata?.candidatesTokenCount ?? 0) + (raw.usageMetadata?.thoughtsTokenCount ?? 0);
  return {
    decision,
    latency_ms: Date.now() - started,
    tokens_used: raw.usageMetadata?.totalTokenCount ?? inputTokens + outputTokens,
    estimated_cost_usd: estimateCost(inputTokens, outputTokens),
    raw: { model: raw.modelVersion ?? model, content: text, usage: raw.usageMetadata ?? null },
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
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "request_failed";
    const status = code === "no_credentials" ? 503 : 502;
    const key = process.env.GEMINI_API_KEY ?? "";
    const detail = (error instanceof Error ? error.message : String(error)).split(key).join("[redacted]").slice(0, 180);
    console.error("[stalker]", code, detail);
    return { status, json: { error: code, detail } };
  }
}
