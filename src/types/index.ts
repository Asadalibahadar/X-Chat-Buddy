export type AIProviderId =
  | "gemini"
  | "groq"
  | "openrouter"
  | "huggingface"
  | "openai"
  | "anthropic"
  | "custom";

export interface ProviderConfig {
  id: AIProviderId;
  name: string;
  apiKey: string;
  model: string; // "auto" or empty string means automatically pick best available/free model
  baseUrl?: string;
}

export type ReplyTone =
  | "Positive"
  | "Negative"
  | "Neutral"
  | "Supportive"
  | "Critical"
  | "Funny / Humorous"
  | "Agreeing"
  | "Disagreeing"
  | "Thought-provoking"
  | "Experienced / First-hand"
  | "Professional"
  | "Custom";

export type WritingStyle =
  | "Casual and conversational"
  | "Friendly"
  | "Professional"
  | "Witty"
  | "Direct"
  | "Sarcastic"
  | "Intellectual"
  | "Custom instructions";

export type ReplyLengthPreset = "short" | "medium" | "long" | "custom";

export type EmojiUsage = "none" | "minimal" | "natural";

export interface ReplyCustomization {
  tone: ReplyTone;
  customTone?: string;
  style: WritingStyle;
  customStyleInstructions?: string;
  lengthPreset: ReplyLengthPreset;
  customWordCount?: number;
  language: string;
  emojiUsage: EmojiUsage;
  variations: number; // 1-5
  personalContext?: string;
}

export interface FavoriteStylePreset {
  id: string;
  name: string;
  customization: ReplyCustomization;
  createdAt: number;
}

export interface ExtensionSettings {
  activeProvider: AIProviderId;
  providers: Record<AIProviderId, ProviderConfig>;
  defaults: ReplyCustomization;
  enableHistory: boolean;
  maxHistoryItems: number;
  autoInjectButton: boolean;
}

export interface PostContext {
  postId?: string;
  authorName: string;
  authorHandle: string;
  text: string;
  timestamp?: string;
  quotedPost?: {
    authorName: string;
    authorHandle: string;
    text: string;
  };
  links: string[];
  mediaDescriptions: string[];
  isReply?: boolean;
  replyingTo?: string;
  sourceUrl?: string;
}

export interface GeneratedReply {
  id: string;
  text: string;
}

export interface HistoryEntry {
  id: string;
  createdAt: number;
  provider: AIProviderId;
  model: string;
  postSnippet: string;
  authorHandle: string;
  tone: ReplyTone;
  style: WritingStyle;
  replies: string[];
}

export type RuntimeMessage =
  | {
      type: "GENERATE_REPLIES";
      payload: {
        post: PostContext;
        customization: ReplyCustomization;
        providerOverride?: AIProviderId;
        modelOverride?: string;
      };
    }
  | {
      type: "TEST_CONNECTION";
      payload: {
        provider: ProviderConfig;
      };
    }
  | {
      type: "GET_SETTINGS";
    }
  | {
      type: "SAVE_SETTINGS";
      payload: ExtensionSettings;
    }
  | {
      type: "OPEN_OPTIONS";
    }
  | {
      type: "GET_ACTIVE_POST";
    }
  | {
      type: "INSERT_REPLY";
      payload: {
        text: string;
        postId?: string;
      };
    }
  | {
      type: "OPEN_INLINE_GENERATOR";
      payload?: {
        post?: PostContext;
      };
    }
  | {
      type: "SET_ACTIVE_POST";
      payload: PostContext;
    };

export interface RuntimeResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: "NO_API_KEY" | "RATE_LIMIT" | "TIMEOUT" | "NETWORK" | "AUTH" | "INVALID_RESPONSE" | "UNKNOWN";
}
