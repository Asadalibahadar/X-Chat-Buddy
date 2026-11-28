import { DEFAULT_CUSTOMIZATION, DEFAULT_SETTINGS } from "../constants/defaults";
import type {
  ExtensionSettings,
  FavoriteStylePreset,
  HistoryEntry,
  PostContext,
} from "../types";

const KEYS = {
  SETTINGS: "xrb_settings",
  PRESETS: "xrb_presets",
  HISTORY: "xrb_history",
  ACTIVE_POST: "xrb_active_post",
} as const;

function mergeSettings(stored?: Partial<ExtensionSettings>): ExtensionSettings {
  if (!stored) return structuredClone(DEFAULT_SETTINGS);

  return {
    activeProvider: stored.activeProvider ?? DEFAULT_SETTINGS.activeProvider,
    providers: {
      gemini: { ...DEFAULT_SETTINGS.providers.gemini, ...stored.providers?.gemini },
      groq: { ...DEFAULT_SETTINGS.providers.groq, ...stored.providers?.groq },
      openrouter: { ...DEFAULT_SETTINGS.providers.openrouter, ...stored.providers?.openrouter },
      huggingface: { ...DEFAULT_SETTINGS.providers.huggingface, ...stored.providers?.huggingface },
      openai: { ...DEFAULT_SETTINGS.providers.openai, ...stored.providers?.openai },
      anthropic: { ...DEFAULT_SETTINGS.providers.anthropic, ...stored.providers?.anthropic },
      custom: { ...DEFAULT_SETTINGS.providers.custom, ...stored.providers?.custom },
    },
    defaults: { ...DEFAULT_CUSTOMIZATION, ...stored.defaults },
    enableHistory: stored.enableHistory ?? DEFAULT_SETTINGS.enableHistory,
    maxHistoryItems: stored.maxHistoryItems ?? DEFAULT_SETTINGS.maxHistoryItems,
    autoInjectButton: stored.autoInjectButton ?? DEFAULT_SETTINGS.autoInjectButton,
  };
}

export async function getSettings(): Promise<ExtensionSettings> {
  const result = await chrome.storage.local.get(KEYS.SETTINGS);
  return mergeSettings(result[KEYS.SETTINGS] as Partial<ExtensionSettings> | undefined);
}

export async function saveSettings(settings: ExtensionSettings): Promise<ExtensionSettings> {
  const merged = mergeSettings(settings);
  await chrome.storage.local.set({ [KEYS.SETTINGS]: merged });
  return merged;
}

export async function resetSettings(): Promise<ExtensionSettings> {
  const fresh = structuredClone(DEFAULT_SETTINGS);
  await chrome.storage.local.set({ [KEYS.SETTINGS]: fresh });
  return fresh;
}

export async function getPresets(): Promise<FavoriteStylePreset[]> {
  const result = await chrome.storage.local.get(KEYS.PRESETS);
  const presets = result[KEYS.PRESETS];
  return Array.isArray(presets) ? (presets as FavoriteStylePreset[]) : [];
}

export async function savePreset(preset: FavoriteStylePreset): Promise<FavoriteStylePreset[]> {
  const presets = await getPresets();
  const next = [preset, ...presets.filter((p) => p.id !== preset.id)].slice(0, 20);
  await chrome.storage.local.set({ [KEYS.PRESETS]: next });
  return next;
}

export async function deletePreset(id: string): Promise<FavoriteStylePreset[]> {
  const presets = await getPresets();
  const next = presets.filter((p) => p.id !== id);
  await chrome.storage.local.set({ [KEYS.PRESETS]: next });
  return next;
}

export async function getHistory(): Promise<HistoryEntry[]> {
  const result = await chrome.storage.local.get(KEYS.HISTORY);
  const history = result[KEYS.HISTORY];
  return Array.isArray(history) ? (history as HistoryEntry[]) : [];
}

export async function addHistoryEntry(
  entry: HistoryEntry,
  maxItems = 50
): Promise<HistoryEntry[]> {
  const history = await getHistory();
  const next = [entry, ...history].slice(0, maxItems);
  await chrome.storage.local.set({ [KEYS.HISTORY]: next });
  return next;
}

export async function clearHistory(): Promise<void> {
  await chrome.storage.local.set({ [KEYS.HISTORY]: [] });
}

export async function setActivePost(post: PostContext | null): Promise<void> {
  if (chrome.storage.session) {
    if (post) {
      await chrome.storage.session.set({ [KEYS.ACTIVE_POST]: post });
    } else {
      await chrome.storage.session.remove(KEYS.ACTIVE_POST);
    }
    return;
  }
  if (post) {
    await chrome.storage.local.set({ [KEYS.ACTIVE_POST]: post });
  } else {
    await chrome.storage.local.remove(KEYS.ACTIVE_POST);
  }
}

export async function getActivePost(): Promise<PostContext | null> {
  if (chrome.storage.session) {
    const res = await chrome.storage.session.get(KEYS.ACTIVE_POST);
    return (res[KEYS.ACTIVE_POST] as PostContext | undefined) ?? null;
  }
  const res = await chrome.storage.local.get(KEYS.ACTIVE_POST);
  return (res[KEYS.ACTIVE_POST] as PostContext | undefined) ?? null;
}
