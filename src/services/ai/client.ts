import { PROVIDER_CATALOG } from "../../constants/defaults";
import type {
  GeneratedReply,
  PostContext,
  ProviderConfig,
  ReplyCustomization,
  RuntimeResponse,
} from "../../types";
import { isValidHttpUrl, normalizeApiKey } from "../../utils/sanitize";
import { buildHumanReplyPrompt, parseRepliesResponse } from "./promptEngine";
import { getProviderAdapter } from "./providers";

type ErrorCode = NonNullable<RuntimeResponse["code"]>;

export class AIClientError extends Error {
  readonly code: ErrorCode;
  readonly status?: number;

  constructor(message: string, code: ErrorCode, status?: number) {
    super(message);
    this.name = "AIClientError";
    this.code = code;
    this.status = status;
  }
}

const REQUEST_TIMEOUT_MS = 25000;
const MAX_RETRIES = 2;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyHttpError(status: number, bodyText: string): AIClientError {
  let detail = "";
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof parsed.error === "string") {
      detail = parsed.error;
    } else if (parsed.error?.message) {
      detail = parsed.error.message;
    } else if (parsed.message) {
      detail = parsed.message;
    }
  } catch {
    detail = bodyText.slice(0, 180);
  }

  if (status === 401 || status === 403) {
    const isInvalidated = /invalidat|revok|expired/i.test(detail);
    const hint = isInvalidated
      ? " This key was revoked or invalidated by the provider — generate a new API key in your provider dashboard."
      : " Double-check that the key is complete, active, and has not been revoked.";
    return new AIClientError(
      `Authentication failed (${status}).${detail ? ` ${detail}` : ""}${hint}`,
      "AUTH",
      status
    );
  }
  if (status === 429) {
    const isQuotaExhausted = /credit|quota|billing|exceeded your current quota/i.test(detail);
    if (isQuotaExhausted) {
      return new AIClientError(
        `No API credits remaining (429).${detail ? ` ${detail}` : ""} Add billing credits to this provider, or switch to a free-tier provider (Google Gemini, Groq, or OpenRouter).`,
        "RATE_LIMIT",
        status
      );
    }
    return new AIClientError(
      `Rate limit reached (429). Please wait a moment and try again.${detail ? ` ${detail}` : ""}`,
      "RATE_LIMIT",
      status
    );
  }
  return new AIClientError(
    `AI provider returned HTTP ${status}.${detail ? ` ${detail}` : ""}`,
    "UNKNOWN",
    status
  );
}

async function fetchJsonWithRetry(url: string, init: RequestInit): Promise<unknown> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        const err = classifyHttpError(response.status, bodyText);
        const isQuotaError = /No API credits remaining/i.test(err.message);
        const isRetryable =
          !isQuotaError && (response.status === 429 || response.status >= 500);
        if (isRetryable && attempt < MAX_RETRIES) {
          await sleep(800 * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }

      return await response.json();
    } catch (err) {
      if (err instanceof AIClientError) {
        throw err;
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        lastError = new AIClientError(
          "Request timed out. The AI provider took too long to respond.",
          "TIMEOUT"
        );
      } else if (err instanceof TypeError) {
        lastError = new AIClientError(
          "Network error reaching AI provider. Check your connection or endpoint URL.",
          "NETWORK"
        );
      } else {
        lastError = new AIClientError(
          err instanceof Error ? err.message : "Unexpected error calling AI provider.",
          "UNKNOWN"
        );
      }

      if (attempt < MAX_RETRIES) {
        await sleep(800 * Math.pow(2, attempt));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new AIClientError("Failed to contact AI provider.", "UNKNOWN");
}

function validateProviderConfig(config: ProviderConfig): void {
  if (config.id !== "custom" && !config.apiKey.trim()) {
    throw new AIClientError(
      `No API key configured for ${config.name}. Add your key in Settings.`,
      "NO_API_KEY"
    );
  }
  if (config.id === "custom" && (!config.baseUrl || !isValidHttpUrl(config.baseUrl))) {
    throw new AIClientError(
      "Custom endpoint requires a valid http:// or https:// base URL.",
      "UNKNOWN"
    );
  }
}

async function discoverAvailableModels(config: ProviderConfig): Promise<string[]> {
  const baseUrl = (config.baseUrl || PROVIDER_CATALOG[config.id].defaultBaseUrl).replace(/\/+$/, "");
  const cleanKey = normalizeApiKey(config.apiKey);

  try {
    if (config.id === "gemini") {
      const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(cleanKey)}`);
      if (!res.ok) return [];
      const data = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const names = (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter((n) => n && !n.includes("embedding") && !n.includes("aqa") && !n.includes("imagen"));

      // Prefer flash-lite / flash models first for fast free-tier replies
      names.sort((a, b) => {
        const score = (s: string) =>
          (s.includes("flash") ? 0 : 10) + (s.includes("lite") ? 0 : 2) + (s.includes("exp") ? 5 : 0);
        return score(a) - score(b);
      });
      return names.slice(0, 6);
    }

    if (
      config.id === "groq" ||
      config.id === "openrouter" ||
      config.id === "huggingface" ||
      config.id === "openai" ||
      config.id === "custom"
    ) {
      const headers: Record<string, string> = {};
      if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;
      const res = await fetch(`${baseUrl}/models`, { headers });
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const ids = (data.data ?? [])
        .map((m) => m.id ?? "")
        .filter((id) => id && !id.includes("whisper") && !id.includes("tts") && !id.includes("embedding"));
      if (config.id === "openrouter") {
        const free = ids.filter((id) => id.endsWith(":free"));
        if (free.length > 0) return free.slice(0, 6);
      }
      return ids.slice(0, 6);
    }
  } catch {
    return [];
  }

  return [];
}

async function resolveCandidateModels(config: ProviderConfig): Promise<string[]> {
  const meta = PROVIDER_CATALOG[config.id];
  const explicit = config.model.trim();
  const baseCandidates =
    explicit && explicit.toLowerCase() !== "auto"
      ? [explicit, ...meta.fallbackModels.filter((m) => m !== explicit)]
      : [...meta.fallbackModels];

  // If explicit is auto or blank, also query live /models endpoint if needed
  if (!explicit || explicit.toLowerCase() === "auto") {
    const discovered = await discoverAvailableModels(config);
    if (discovered.length > 0) {
      const merged = [...discovered, ...baseCandidates.filter((m) => !discovered.includes(m))];
      return merged;
    }
  }

  return baseCandidates.length > 0 ? baseCandidates : ["gpt-4o-mini"];
}

function isModelLevelFailure(err: unknown): boolean {
  if (!(err instanceof AIClientError)) return false;
  if (/No API credits remaining/i.test(err.message)) return false;
  // Fall back to next free/available model on 400/404/429 (e.g., model unavailable on free tier)
  return err.status === 400 || err.status === 404 || err.status === 429;
}

export async function generateHumanReplies(
  config: ProviderConfig,
  post: PostContext,
  customization: ReplyCustomization
): Promise<GeneratedReply[]> {
  validateProviderConfig(config);

  if (!post.text.trim() && !post.quotedPost?.text?.trim()) {
    throw new AIClientError("The selected post has no readable text to reply to.", "UNKNOWN");
  }

  const adapter = getProviderAdapter(config.id);
  const prompt = buildHumanReplyPrompt(post, customization);
  const candidates = await resolveCandidateModels(config);
  const expectedCount = Math.max(1, Math.min(5, customization.variations || 3));

  let lastError: unknown;
  for (const model of candidates) {
    try {
      const { url, init } = adapter.buildRequest({ ...config, model }, prompt, false);
      const data = await fetchJsonWithRetry(url, init);
      const rawText = adapter.extractText(data);
      const replies = parseRepliesResponse(rawText, expectedCount);

      if (replies.length === 0) {
        throw new AIClientError(
          "The AI model returned an empty or unreadable response. Try regenerating.",
          "INVALID_RESPONSE"
        );
      }

      return replies.map((text, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        text,
      }));
    } catch (err) {
      lastError = err;
      if (!isModelLevelFailure(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AIClientError("Failed to generate replies with available models.", "UNKNOWN");
}

export async function testProviderConnection(
  config: ProviderConfig
): Promise<{ latencyMs: number; model: string }> {
  validateProviderConfig(config);

  const adapter = getProviderAdapter(config.id);
  const candidates = await resolveCandidateModels(config);

  let lastError: unknown;
  for (const model of candidates) {
    try {
      const { url, init } = adapter.buildRequest(
        { ...config, model },
        {
          systemPrompt: "Respond with OK.",
          userPrompt: "Reply with: OK",
        },
        true
      );

      const start = performance.now();
      const data = await fetchJsonWithRetry(url, init);
      const text = adapter.extractText(data);
      if (!text.trim()) {
        throw new AIClientError(
          "Connected, but the model returned an empty response.",
          "INVALID_RESPONSE"
        );
      }
      return { latencyMs: Math.round(performance.now() - start), model };
    } catch (err) {
      lastError = err;
      if (!isModelLevelFailure(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AIClientError("Connection test failed for all candidate models.", "UNKNOWN");
}
