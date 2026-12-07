import { AiUnavailable } from "./ai-routing";

type Provider = "openrouter" | "gemini";
type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue {
  return value && typeof value === "object" ? (value as RecordValue) : {};
}

function tokenCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function billingMetadata(provider: Provider, response: Response | undefined, payload: unknown) {
  const data = record(payload);
  const usage = record(data.usage);
  const prompt = record(usage.prompt_tokens_details);
  const completion = record(usage.completion_tokens_details);
  const inputTokens = tokenCount(usage.prompt_tokens);
  const outputTokens = tokenCount(usage.completion_tokens);
  const totalTokens = tokenCount(usage.total_tokens);
  const geminiThinking = totalTokens !== undefined && inputTokens !== undefined && outputTokens !== undefined
    ? Math.max(0, totalTokens - inputTokens - outputTokens)
    : undefined;
  const costUsd = typeof usage.cost === "number" && Number.isFinite(usage.cost) ? usage.cost : undefined;
  return {
    requestId: typeof data.id === "string" ? data.id : response?.headers.get(
      provider === "openrouter" ? "X-Generation-Id" : "X-Goog-Request-Id",
    ) ?? undefined,
    model: typeof data.model === "string" ? data.model : undefined,
    costUsd: provider === "openrouter" ? costUsd : undefined,
    usage: inputTokens !== undefined && outputTokens !== undefined ? {
      inputTokens,
      outputTokens,
      cachedTokens: tokenCount(prompt.cached_tokens),
      thinkingTokens: provider === "openrouter" ? tokenCount(completion.reasoning_tokens) : geminiThinking,
      audioInputTokens: 0,
      cachedAudioTokens: 0,
    } : undefined,
  };
}

export async function beginStudioCost(provider: Provider, model: string, userId: string, operationId: string, signal: AbortSignal) {
  if ((process.env.SNEEPCUT_AI_ROUTING ?? "standalone").trim().toLowerCase() !== "central") return;
  const secret = process.env.STUDIO_AGENT_SECRET;
  if (!secret || secret.length < 32) throw new AiUnavailable();

  const endpoint = new URL("/api/internal/ai-cost/studio", process.env.SNEEPCUT_AUTH_BASE_URL || "http://localhost:8080");
  if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw new AiUnavailable();
  const headers = { "Content-Type": "application/json", "X-Studio-Agent-Secret": secret };
  let id: string;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ provider, model, userId, operationId }),
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]),
    });
    if (!response.ok) throw new AiUnavailable();
    const value = record(await response.json()).id;
    if (typeof value !== "string" || !/^[a-f0-9-]{36}$/.test(value)) throw new AiUnavailable();
    id = value;
  } catch {
    throw new AiUnavailable();
  }

  return async (response: Response | undefined, data: unknown) => {
    const body = JSON.stringify({ status: response?.status ?? 0, metadata: billingMetadata(provider, response, data) });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await fetch(new URL(`${endpoint.pathname}/${id}`, endpoint), {
          method: "PUT",
          headers,
          body,
          redirect: "error",
          signal: AbortSignal.timeout(3_000),
        });
        if (result.ok) return;
      } catch {
        // The outstanding entry remains visible in Admin when both writes fail.
      }
    }
    console.warn("Could not finalize Studio AI cost", id);
  };
}
