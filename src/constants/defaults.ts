import type {
  AIProviderId,
  EmojiUsage,
  ExtensionSettings,
  ReplyCustomization,
  ReplyLengthPreset,
  ReplyTone,
  WritingStyle,
} from "../types";

export interface ProviderMeta {
  id: AIProviderId;
  label: string;
  description: string;
  freeTier: boolean;
  defaultModel: string;
  models: string[];
  fallbackModels: string[];
  defaultBaseUrl: string;
  requiresBaseUrl: boolean;
  keyPlaceholder: string;
  consoleName: string;
  consoleUrl: string;
  setupSteps: string[];
  modelTip: string;
}

export const PROVIDER_CATALOG: Record<AIProviderId, ProviderMeta> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    description: "Free tier available via Google AI Studio",
    freeTier: true,
    defaultModel: "auto",
    models: ["gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-pro"],
    fallbackModels: ["gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash"],
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    requiresBaseUrl: false,
    keyPlaceholder: "AIza...",
    consoleName: "Google AI Studio",
    consoleUrl: "https://aistudio.google.com/apikey",
    modelTip: "No model ID needed — we automatically use the best free Gemini Flash model for your key.",
    setupSteps: [
      "Open Google AI Studio and sign in with your Google account (free tier included).",
      "Click 'Create API key' and copy the key starting with AIza.",
      "Paste the key into the API Key box above — no model ID selection needed.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
  groq: {
    id: "groq",
    label: "Groq",
    description: "Free fast inference (Llama 3.3, Gemma)",
    freeTier: true,
    defaultModel: "auto",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "gemma2-9b-it"],
    fallbackModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "gemma2-9b-it"],
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "gsk_...",
    consoleName: "Groq Console",
    consoleUrl: "https://console.groq.com/keys",
    modelTip: "No model ID needed — automatically uses Groq's free Llama 3.3 70B or Llama 3.1 8B models.",
    setupSteps: [
      "Sign in to Groq Console (free tier available, no credit card required).",
      "Open API Keys, click 'Create API Key', and copy the key starting with gsk_.",
      "Paste the key into the API Key box above — model selection is automatic.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    description: "Access free :free models from multiple labs",
    freeTier: true,
    defaultModel: "auto",
    models: [
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemini-2.0-flash-exp:free",
      "mistralai/mistral-7b-instruct:free",
    ],
    fallbackModels: [
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemini-2.0-flash-exp:free",
      "mistralai/mistral-7b-instruct:free",
    ],
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "sk-or-...",
    consoleName: "OpenRouter Keys",
    consoleUrl: "https://openrouter.ai/keys",
    modelTip: "No model ID needed — automatically picks from OpenRouter's free (:free) models.",
    setupSteps: [
      "Sign in to OpenRouter and go to Keys.",
      "Click 'Create Key' and copy the key starting with sk-or-.",
      "Paste the key into the API Key box above — we automatically select free models.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
  huggingface: {
    id: "huggingface",
    label: "Hugging Face",
    description: "Free Inference Providers (Qwen, Llama)",
    freeTier: true,
    defaultModel: "auto",
    models: ["Qwen/Qwen2.5-7B-Instruct", "meta-llama/Llama-3.2-3B-Instruct"],
    fallbackModels: ["Qwen/Qwen2.5-7B-Instruct", "meta-llama/Llama-3.2-3B-Instruct"],
    defaultBaseUrl: "https://router.huggingface.co/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "hf_...",
    consoleName: "Hugging Face Tokens",
    consoleUrl: "https://huggingface.co/settings/tokens",
    modelTip: "No model ID needed — automatically uses free Inference Provider models.",
    setupSteps: [
      "Sign in to Hugging Face and open Settings → Access Tokens.",
      "Create a new token (with Inference permission) and copy the key starting with hf_.",
      "Paste the token into the API Key box above — model selection is automatic.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    description: "GPT-4o mini, GPT-4.1, and o-series models",
    freeTier: false,
    defaultModel: "auto",
    models: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o", "gpt-4.1", "o4-mini"],
    fallbackModels: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"],
    defaultBaseUrl: "https://api.openai.com/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "sk-...",
    consoleName: "OpenAI API Keys",
    consoleUrl: "https://platform.openai.com/api-keys",
    modelTip: "No model ID needed — automatically selects gpt-4o-mini or the best available model on your key.",
    setupSteps: [
      "Sign in to the OpenAI Platform and open API Keys.",
      "Click 'Create new secret key' and copy the key starting with sk-.",
      "Paste the key into the API Key box above — no model ID needed.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude",
    description: "Claude Haiku and Sonnet models",
    freeTier: false,
    defaultModel: "auto",
    models: [
      "claude-3-5-haiku-latest",
      "claude-3-7-sonnet-latest",
      "claude-sonnet-4-20250514",
    ],
    fallbackModels: ["claude-3-5-haiku-latest", "claude-3-7-sonnet-latest"],
    defaultBaseUrl: "https://api.anthropic.com/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "sk-ant-...",
    consoleName: "Anthropic Console",
    consoleUrl: "https://console.anthropic.com/settings/keys",
    modelTip: "No model ID needed — automatically picks Claude Haiku or Sonnet for your key.",
    setupSteps: [
      "Sign in to the Anthropic Console and open Settings → API Keys.",
      "Click 'Create Key' and copy the key starting with sk-ant-.",
      "Paste the key into the API Key box above — no model ID needed.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
  custom: {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    description: "Together, Mistral, Ollama, or any compatible endpoint",
    freeTier: true,
    defaultModel: "auto",
    models: [],
    fallbackModels: ["gpt-4o-mini", "llama-3.3-70b-versatile"],
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    requiresBaseUrl: true,
    keyPlaceholder: "Optional or provider API key",
    consoleName: "Your Provider Dashboard",
    consoleUrl: "",
    modelTip: "Works with any OpenAI-compatible free or local API (Ollama, Together, Cerebras, LM Studio).",
    setupSteps: [
      "Paste your OpenAI-compatible Base URL (e.g., http://localhost:11434/v1 for Ollama).",
      "Paste your API key (leave blank if your local server doesn't require one).",
      "Leave Model on Auto or enter a specific model ID if required by your server.",
      "Click 'Test Connection' to verify, then click 'Save Settings'.",
    ],
  },
};

export function detectProviderFromKey(apiKey: string): AIProviderId | null {
  const key = apiKey.trim();
  if (!key) return null;
  if (key.startsWith("AIza")) return "gemini";
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("sk-or-")) return "openrouter";
  if (key.startsWith("hf_")) return "huggingface";
  if (key.startsWith("sk-ant-")) return "anthropic";
  if (key.startsWith("sk-")) return "openai";
  return null;
}

export const REPLY_TONES: ReplyTone[] = [
  "Positive",
  "Negative",
  "Neutral",
  "Supportive",
  "Critical",
  "Funny / Humorous",
  "Agreeing",
  "Disagreeing",
  "Thought-provoking",
  "Experienced / First-hand",
  "Professional",
  "Custom",
];

export const WRITING_STYLES: WritingStyle[] = [
  "Casual and conversational",
  "Friendly",
  "Professional",
  "Witty",
  "Direct",
  "Sarcastic",
  "Intellectual",
  "Custom instructions",
];

export const LENGTH_PRESETS: {
  id: ReplyLengthPreset;
  label: string;
  range: string;
  minWords: number;
  maxWords: number;
}[] = [
  { id: "short", label: "Short", range: "5–15 words", minWords: 5, maxWords: 15 },
  { id: "medium", label: "Medium", range: "15–30 words", minWords: 15, maxWords: 30 },
  { id: "long", label: "Long", range: "30–60 words", minWords: 30, maxWords: 60 },
  { id: "custom", label: "Custom", range: "Custom words", minWords: 5, maxWords: 120 },
];

export const EMOJI_OPTIONS: { id: EmojiUsage; label: string; description: string }[] = [
  { id: "none", label: "None", description: "No emojis" },
  { id: "minimal", label: "Minimal", description: "At most 1 subtle emoji if natural" },
  { id: "natural", label: "Natural", description: "1–2 emojis when it fits the vibe" },
];

export const LANGUAGE_OPTIONS: string[] = [
  "English",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Italian",
  "Japanese",
  "Korean",
  "Chinese (Simplified)",
  "Hindi",
  "Arabic",
  "Dutch",
  "Turkish",
  "Custom",
];

export const DEFAULT_CUSTOMIZATION: ReplyCustomization = {
  tone: "Neutral",
  customTone: "",
  style: "Casual and conversational",
  customStyleInstructions: "",
  lengthPreset: "short",
  customWordCount: 20,
  language: "English",
  emojiUsage: "none",
  variations: 3,
  personalContext: "",
};

export const DEFAULT_SETTINGS: ExtensionSettings = {
  activeProvider: "gemini",
  providers: {
    gemini: {
      id: "gemini",
      name: "Google Gemini",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.gemini.defaultBaseUrl,
    },
    groq: {
      id: "groq",
      name: "Groq",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.groq.defaultBaseUrl,
    },
    openrouter: {
      id: "openrouter",
      name: "OpenRouter",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.openrouter.defaultBaseUrl,
    },
    huggingface: {
      id: "huggingface",
      name: "Hugging Face",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.huggingface.defaultBaseUrl,
    },
    openai: {
      id: "openai",
      name: "OpenAI",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.openai.defaultBaseUrl,
    },
    anthropic: {
      id: "anthropic",
      name: "Anthropic Claude",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.anthropic.defaultBaseUrl,
    },
    custom: {
      id: "custom",
      name: "Custom OpenAI-Compatible",
      apiKey: "",
      model: "auto",
      baseUrl: PROVIDER_CATALOG.custom.defaultBaseUrl,
    },
  },
  defaults: { ...DEFAULT_CUSTOMIZATION },
  enableHistory: true,
  maxHistoryItems: 50,
  autoInjectButton: true,
};

/**
 * Overused AI clichés and filler phrases explicitly banned by the Human-Writing Engine.
 */
export const BANNED_AI_PHRASES: string[] = [
  "great insights",
  "great insight",
  "absolutely!",
  "in today's world",
  "in today’s world",
  "this is fascinating",
  "well said",
  "couldn't agree more",
  "couldn’t agree more",
  "game changer",
  "game-changer",
  "spot on",
  "let's unpack",
  "let’s unpack",
  "here's the thing",
  "here’s the thing",
  "couldn't have said it better",
  "so true!",
  "100% this",
  "delve into",
  "tapestry",
  "resonate",
  "unlock the potential",
  "food for thought",
  "thanks for sharing",
  "thank you for sharing",
];
