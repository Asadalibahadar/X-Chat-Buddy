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
  defaultModel: string;
  models: string[];
  defaultBaseUrl: string;
  requiresBaseUrl: boolean;
  keyPlaceholder: string;
  consoleName: string;
  consoleUrl: string;
  setupSteps: string[];
  modelTip: string;
}

export const PROVIDER_CATALOG: Record<AIProviderId, ProviderMeta> = {
  openai: {
    id: "openai",
    label: "OpenAI",
    description: "GPT-4o, GPT-4.1, and o-series models",
    defaultModel: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "o4-mini"],
    defaultBaseUrl: "https://api.openai.com/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "sk-...",
    consoleName: "OpenAI API Keys",
    consoleUrl: "https://platform.openai.com/api-keys",
    modelTip: "gpt-4o-mini is fast and low-cost for everyday replies; gpt-4.1 gives richer nuance.",
    setupSteps: [
      "Sign in to the OpenAI Platform and open API Keys.",
      "Click 'Create new secret key', give it a name (e.g., X Chat Buddy), and copy the key starting with sk-.",
      "Paste the key into the OpenAI API Key field above and choose your preferred model.",
      "Click 'Test Connection' to verify the key works, then click 'Save Settings'.",
    ],
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude",
    description: "Claude Sonnet and Haiku models",
    defaultModel: "claude-3-5-haiku-latest",
    models: [
      "claude-3-5-haiku-latest",
      "claude-3-7-sonnet-latest",
      "claude-sonnet-4-20250514",
    ],
    defaultBaseUrl: "https://api.anthropic.com/v1",
    requiresBaseUrl: false,
    keyPlaceholder: "sk-ant-...",
    consoleName: "Anthropic Console",
    consoleUrl: "https://console.anthropic.com/settings/keys",
    modelTip: "claude-3-5-haiku-latest is great for quick replies; Claude Sonnet excels at witty or thoughtful threads.",
    setupSteps: [
      "Sign in to the Anthropic Console and navigate to Settings → API Keys.",
      "Click 'Create Key', name it (e.g., X Chat Buddy), and copy the key starting with sk-ant-.",
      "Paste the key into the Anthropic Claude API Key field above and select a model.",
      "Click 'Test Connection' to confirm access, then click 'Save Settings'.",
    ],
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    description: "Gemini Flash and Pro models",
    defaultModel: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    requiresBaseUrl: false,
    keyPlaceholder: "AIza...",
    consoleName: "Google AI Studio",
    consoleUrl: "https://aistudio.google.com/apikey",
    modelTip: "gemini-2.5-flash is fast and great for natural conversational replies.",
    setupSteps: [
      "Open Google AI Studio and sign in with your Google account.",
      "Click 'Create API key' and copy the generated key starting with AIza.",
      "Paste the key into the Google Gemini API Key field above and pick a Gemini model.",
      "Click 'Test Connection' to verify it responds, then click 'Save Settings'.",
    ],
  },
  custom: {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    description: "OpenRouter, Groq, Together, Ollama, or self-hosted endpoints",
    defaultModel: "llama-3.3-70b-versatile",
    models: [],
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    requiresBaseUrl: true,
    keyPlaceholder: "Optional or provider API key",
    consoleName: "Your Provider Dashboard",
    consoleUrl: "",
    modelTip: "Enter the exact model ID expected by your provider (e.g., llama-3.3-70b-versatile for Groq or openai/gpt-4o-mini for OpenRouter).",
    setupSteps: [
      "Copy the OpenAI-compatible Base URL from your provider (e.g., https://api.groq.com/openai/v1 or http://localhost:11434/v1 for Ollama).",
      "Enter the exact Model ID supported by that endpoint.",
      "Paste your provider API key (leave blank only if using a local server like Ollama without auth).",
      "Click 'Test Connection' to verify the endpoint and model, then click 'Save Settings'.",
    ],
  },
};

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
  activeProvider: "openai",
  providers: {
    openai: {
      id: "openai",
      name: "OpenAI",
      apiKey: "",
      model: PROVIDER_CATALOG.openai.defaultModel,
      baseUrl: PROVIDER_CATALOG.openai.defaultBaseUrl,
    },
    anthropic: {
      id: "anthropic",
      name: "Anthropic Claude",
      apiKey: "",
      model: PROVIDER_CATALOG.anthropic.defaultModel,
      baseUrl: PROVIDER_CATALOG.anthropic.defaultBaseUrl,
    },
    gemini: {
      id: "gemini",
      name: "Google Gemini",
      apiKey: "",
      model: PROVIDER_CATALOG.gemini.defaultModel,
      baseUrl: PROVIDER_CATALOG.gemini.defaultBaseUrl,
    },
    custom: {
      id: "custom",
      name: "Custom OpenAI-Compatible",
      apiKey: "",
      model: PROVIDER_CATALOG.custom.defaultModel,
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
