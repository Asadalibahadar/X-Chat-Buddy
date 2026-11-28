import { PROVIDER_CATALOG } from "../../constants/defaults";
import type { ProviderConfig } from "../../types";
import { normalizeApiKey } from "../../utils/sanitize";
import type { BuiltPrompt } from "./promptEngine";

export interface ProviderRequest {
  url: string;
  init: RequestInit;
}

export interface AIProviderAdapter {
  buildRequest(config: ProviderConfig, prompt: BuiltPrompt, isTest?: boolean): ProviderRequest;
  extractText(data: unknown): string;
}

function normalizeBaseUrl(baseUrl: string | undefined, fallback: string): string {
  const raw = (baseUrl || fallback).trim();
  return raw.replace(/\/+$/, "");
}

class OpenAICompatibleAdapter implements AIProviderAdapter {
  private readonly defaultBaseUrl: string;

  constructor(defaultBaseUrl: string) {
    this.defaultBaseUrl = defaultBaseUrl;
  }

  buildRequest(config: ProviderConfig, prompt: BuiltPrompt, isTest = false): ProviderRequest {
    const baseUrl = normalizeBaseUrl(config.baseUrl, this.defaultBaseUrl);
    const url = `${baseUrl}/chat/completions`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    const cleanKey = normalizeApiKey(config.apiKey);
    if (cleanKey) {
      headers.Authorization = `Bearer ${cleanKey}`;
    }

    const body: Record<string, unknown> = {
      model: config.model,
      messages: [
        { role: "system", content: prompt.systemPrompt },
        { role: "user", content: prompt.userPrompt },
      ],
      temperature: isTest ? 0 : 0.85,
      max_tokens: isTest ? 32 : 700,
    };

    if (!isTest && config.id === "openai") {
      body.response_format = { type: "json_object" };
    }

    return {
      url,
      init: {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      },
    };
  }

  extractText(data: unknown): string {
    const obj = data as {
      choices?: Array<{ message?: { content?: string }; text?: string }>;
    };
    return obj?.choices?.[0]?.message?.content ?? obj?.choices?.[0]?.text ?? "";
  }
}

class AnthropicAdapter implements AIProviderAdapter {
  buildRequest(config: ProviderConfig, prompt: BuiltPrompt, isTest = false): ProviderRequest {
    const baseUrl = normalizeBaseUrl(config.baseUrl, PROVIDER_CATALOG.anthropic.defaultBaseUrl);
    const url = `${baseUrl}/messages`;

    return {
      url,
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey.trim(),
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: isTest ? 32 : 700,
          temperature: isTest ? 0 : 0.85,
          system: prompt.systemPrompt,
          messages: [{ role: "user", content: prompt.userPrompt }],
        }),
      },
    };
  }

  extractText(data: unknown): string {
    const obj = data as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const textBlock = obj?.content?.find((b) => b.type === "text");
    return textBlock?.text ?? "";
  }
}

class GeminiAdapter implements AIProviderAdapter {
  buildRequest(config: ProviderConfig, prompt: BuiltPrompt, isTest = false): ProviderRequest {
    const baseUrl = normalizeBaseUrl(config.baseUrl, PROVIDER_CATALOG.gemini.defaultBaseUrl);
    const encodedModel = encodeURIComponent(config.model);
    const url = `${baseUrl}/models/${encodedModel}:generateContent?key=${encodeURIComponent(
      config.apiKey.trim()
    )}`;

    const generationConfig: Record<string, unknown> = {
      temperature: isTest ? 0 : 0.85,
      maxOutputTokens: isTest ? 32 : 700,
    };
    if (!isTest) {
      generationConfig.responseMimeType = "application/json";
    }

    return {
      url,
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: prompt.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: prompt.userPrompt }],
            },
          ],
          generationConfig,
        }),
      },
    };
  }

  extractText(data: unknown): string {
    const obj = data as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    return obj?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  }
}

const ADAPTERS: Record<ProviderConfig["id"], AIProviderAdapter> = {
  gemini: new GeminiAdapter(),
  groq: new OpenAICompatibleAdapter(PROVIDER_CATALOG.groq.defaultBaseUrl),
  openrouter: new OpenAICompatibleAdapter(PROVIDER_CATALOG.openrouter.defaultBaseUrl),
  huggingface: new OpenAICompatibleAdapter(PROVIDER_CATALOG.huggingface.defaultBaseUrl),
  openai: new OpenAICompatibleAdapter(PROVIDER_CATALOG.openai.defaultBaseUrl),
  anthropic: new AnthropicAdapter(),
  custom: new OpenAICompatibleAdapter(PROVIDER_CATALOG.custom.defaultBaseUrl),
};

export function getProviderAdapter(providerId: ProviderConfig["id"]): AIProviderAdapter {
  return ADAPTERS[providerId];
}
