import type {
  GeneratedReply,
  PostContext,
  ProviderConfig,
  ReplyCustomization,
  RuntimeResponse,
} from "../../types";
import { isValidHttpUrl } from "../../utils/sanitize";
import { buildHumanReplyPrompt, parseRepliesResponse } from "./promptEngine";
import { getProviderAdapter } from "./providers";

type ErrorCode = NonNullable<RuntimeResponse["code"]>;

export class AIClientError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode) {
    super(message);
    this.name = "AIClientError";
    this.code = code;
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
    return new AIClientError(
      `Authentication failed (${status}). Check your API key in Settings.${detail ? ` ${detail}` : ""}`,
      "AUTH"
    );
  }
  if (status === 429) {
    return new AIClientError(
      `Rate limit reached (429). Please wait a moment and try again.${detail ? ` ${detail}` : ""}`,
      "RATE_LIMIT"
    );
  }
  return new AIClientError(
    `AI provider returned HTTP ${status}.${detail ? ` ${detail}` : ""}`,
    "UNKNOWN"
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
        const isRetryable = response.status === 429 || response.status >= 500;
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
  if (!config.model.trim()) {
    throw new AIClientError(`No model selected for ${config.name}.`, "UNKNOWN");
  }
  if (config.id === "custom" && (!config.baseUrl || !isValidHttpUrl(config.baseUrl))) {
    throw new AIClientError(
      "Custom endpoint requires a valid http:// or https:// base URL.",
      "UNKNOWN"
    );
  }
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
  const { url, init } = adapter.buildRequest(config, prompt, false);
  const data = await fetchJsonWithRetry(url, init);
  const rawText = adapter.extractText(data);

  const expectedCount = Math.max(1, Math.min(5, customization.variations || 3));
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
}

export async function testProviderConnection(config: ProviderConfig): Promise<{ latencyMs: number }> {
  validateProviderConfig(config);

  const adapter = getProviderAdapter(config.id);
  const { url, init } = adapter.buildRequest(
    config,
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
    throw new AIClientError("Connected, but the model returned an empty response.", "INVALID_RESPONSE");
  }
  return { latencyMs: Math.round(performance.now() - start) };
}
