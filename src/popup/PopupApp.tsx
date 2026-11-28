import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  History,
  Loader2,
  MessageSquareText,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Logo } from "../components/Logo";
import { ReplyCard } from "../components/ReplyCard";
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SETTINGS,
  EMOJI_OPTIONS,
  LANGUAGE_OPTIONS,
  LENGTH_PRESETS,
  PROVIDER_CATALOG,
  REPLY_TONES,
  WRITING_STYLES,
} from "../constants/defaults";
import type {
  AIProviderId,
  ExtensionSettings,
  FavoriteStylePreset,
  GeneratedReply,
  HistoryEntry,
  PostContext,
  ReplyCustomization,
} from "../types";
import { sendRuntimeMessage, sendTabMessage } from "../utils/messaging";
import {
  clearHistory,
  getActivePost,
  getHistory,
  getPresets,
  getSettings,
  savePreset,
} from "../utils/storage";

type TabView = "generate" | "history";

export function PopupApp() {
  const [tabView, setTabView] = useState<TabView>("generate");
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [providerId, setProviderId] = useState<AIProviderId>(DEFAULT_SETTINGS.activeProvider);
  const [modelName, setModelName] = useState<string>(
    DEFAULT_SETTINGS.providers[DEFAULT_SETTINGS.activeProvider].model
  );
  const [customization, setCustomization] = useState<ReplyCustomization>(DEFAULT_CUSTOMIZATION);

  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const [isOnX, setIsOnX] = useState(false);
  const [postText, setPostText] = useState("");
  const [postMeta, setPostMeta] = useState<PostContext | null>(null);
  const [editingPost, setEditingPost] = useState(false);

  const [presets, setPresets] = useState<FavoriteStylePreset[]>([]);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetName, setPresetName] = useState("");

  const [replies, setReplies] = useState<GeneratedReply[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    const [loadedSettings, loadedPresets, loadedHistory] = await Promise.all([
      getSettings(),
      getPresets(),
      getHistory(),
    ]);

    setSettings(loadedSettings);
    setProviderId(loadedSettings.activeProvider);
    setModelName(loadedSettings.providers[loadedSettings.activeProvider].model);
    setCustomization({ ...loadedSettings.defaults });
    setPresets(loadedPresets);
    setHistory(loadedHistory);

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const url = tab?.url ?? "";
      const onX = url.startsWith("https://x.com/") || url.startsWith("https://twitter.com/");
      setIsOnX(onX);
      if (tab?.id) setActiveTabId(tab.id);

      if (onX && tab?.id) {
        const res = await sendTabMessage<PostContext>(tab.id, { type: "GET_ACTIVE_POST" });
        if (res.ok && res.data) {
          setPostMeta(res.data);
          setPostText(res.data.text || res.data.quotedPost?.text || "");
          return;
        }
      }
    } catch {
      // Fallback to session active post
    }

    const cachedPost = await getActivePost();
    if (cachedPost) {
      setPostMeta(cachedPost);
      setPostText(cachedPost.text || cachedPost.quotedPost?.text || "");
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  function handleProviderChange(nextId: AIProviderId) {
    setProviderId(nextId);
    setModelName(settings.providers[nextId].model);
  }

  async function handleGenerate() {
    if (!postText.trim()) {
      setError("No post text detected. Paste or enter a post to reply to.");
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    const effectivePost: PostContext = postMeta
      ? { ...postMeta, text: postText }
      : {
          authorName: "",
          authorHandle: "",
          text: postText,
          links: [],
          mediaDescriptions: [],
        };

    const res = await sendRuntimeMessage<GeneratedReply[]>({
      type: "GENERATE_REPLIES",
      payload: {
        post: effectivePost,
        customization,
        providerOverride: providerId,
        modelOverride: modelName,
      },
    });

    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.error || "Failed to generate replies.");
      return;
    }

    setReplies(res.data);
    if (settings.enableHistory) {
      const updatedHistory = await getHistory();
      setHistory(updatedHistory);
    }
  }

  async function handleInsert(text: string) {
    if (!activeTabId || !isOnX) {
      setError("Open an X (x.com) tab to insert directly, or use Copy.");
      return;
    }
    const res = await sendTabMessage(activeTabId, {
      type: "INSERT_REPLY",
      payload: { text, postId: postMeta?.postId },
    });
    if (res.ok) {
      setStatusMessage("Inserted into X reply composer. Review before posting.");
      setError(null);
    } else {
      setError(res.error || "Could not insert into X reply box.");
    }
  }

  async function handleSavePreset() {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    const next = await savePreset({
      id: `${Date.now()}`,
      name: trimmed,
      customization: { ...customization },
      createdAt: Date.now(),
    });
    setPresets(next);
    setPresetName("");
    setSavingPreset(false);
    setStatusMessage(`Saved style preset "${trimmed}".`);
  }

  async function handleClearHistory() {
    await clearHistory();
    setHistory([]);
    setStatusMessage("Generation history cleared.");
  }

  const providerConfig = settings.providers[providerId];
  const hasKey = providerId === "custom" || Boolean(providerConfig?.apiKey?.trim());
  const availableModels = PROVIDER_CATALOG[providerId].models;

  return (
    <div className="flex w-[420px] min-h-[540px] max-h-[600px] flex-col bg-white text-slate-900">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Logo size={24} />
          <div>
            <h1 className="text-sm font-semibold leading-tight text-slate-900">X Chat Buddy</h1>
            <p className="text-[11px] text-slate-500">Human-first AI reply assistant</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTabView(tabView === "generate" ? "history" : "generate")}
            aria-pressed={tabView === "history"}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              tabView === "history"
                ? "bg-slate-200 text-slate-900"
                : "text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            History
          </button>

          <button
            type="button"
            onClick={() => chrome.runtime.openOptionsPage()}
            aria-label="Open Settings"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {tabView === "history" ? (
          <section aria-label="Generation history" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Recent Generations
              </h2>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>

            {!settings.enableHistory && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                History saving is currently disabled in Settings.
              </div>
            )}

            {history.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No generation history yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-medium text-slate-700">
                        {item.authorHandle || "Post"} · {item.tone}
                      </span>
                      <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="line-clamp-2 text-xs text-slate-600">{item.postSnippet}</p>
                    <div className="space-y-1.5">
                      {item.replies.map((r, i) => (
                        <div
                          key={i}
                          className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-800"
                        >
                          <span className="flex-1">{r}</span>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard.writeText(r)}
                            className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-blue-600 hover:bg-blue-50"
                          >
                            Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Missing API Key Banner */}
            {!hasKey && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="flex-1">
                  <p className="font-medium">API key required for {PROVIDER_CATALOG[providerId].label}</p>
                  <button
                    type="button"
                    onClick={() => chrome.runtime.openOptionsPage()}
                    className="mt-1 font-semibold text-amber-800 underline hover:text-amber-950"
                  >
                    Add your API key in Settings →
                  </button>
                </div>
              </div>
            )}

            {/* Post Context Box */}
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <MessageSquareText className="h-3.5 w-3.5 text-slate-500" />
                  {postMeta?.authorHandle
                    ? `Post by ${postMeta.authorHandle}`
                    : isOnX
                      ? "Detected X Post"
                      : "Post Context"}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingPost((prev) => !prev)}
                  className="text-[11px] font-medium text-blue-600 hover:underline"
                >
                  {editingPost ? "Done" : "Edit text"}
                </button>
              </div>

              {editingPost || !postText ? (
                <textarea
                  aria-label="Post text to reply to"
                  rows={3}
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="Paste or type an X post here, or open X and click Generate Reply on any post..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              ) : (
                <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                  {postText}
                </p>
              )}
            </section>

            {/* AI Provider & Model */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="popup-provider" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  AI Provider
                </label>
                <select
                  id="popup-provider"
                  value={providerId}
                  onChange={(e) => handleProviderChange(e.target.value as AIProviderId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {Object.values(PROVIDER_CATALOG).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="popup-model" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Model
                </label>
                {availableModels.length > 0 ? (
                  <select
                    id="popup-model"
                    value={
                      !modelName || modelName === "auto"
                        ? "auto"
                        : availableModels.includes(modelName)
                          ? modelName
                          : "__custom"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom") setModelName(e.target.value);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="auto">Auto (Best free/available)</option>
                    {availableModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                    {modelName !== "auto" && !availableModels.includes(modelName) && (
                      <option value="__custom">{modelName}</option>
                    )}
                  </select>
                ) : (
                  <input
                    id="popup-model"
                    type="text"
                    value={modelName === "auto" ? "" : modelName}
                    onChange={(e) => setModelName(e.target.value.trim() || "auto")}
                    placeholder="Auto (optional model ID)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                )}
              </div>
            </div>

            {/* Favorite Presets */}
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="popup-preset" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Favorite Style Preset
                </label>
                <select
                  id="popup-preset"
                  defaultValue=""
                  onChange={(e) => {
                    const found = presets.find((p) => p.id === e.target.value);
                    if (found) setCustomization({ ...found.customization });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="">
                    {presets.length > 0 ? "Load a saved style..." : "No saved presets yet"}
                  </option>
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setSavingPreset((prev) => !prev)}
                className="inline-flex h-[30px] items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Save
              </button>
            </div>

            {savingPreset && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
                <input
                  type="text"
                  aria-label="Preset name"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name (e.g. Witty Tech)"
                  className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Save
                </button>
              </div>
            )}

            {/* Tone & Style */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="popup-tone" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Reply Tone
                </label>
                <select
                  id="popup-tone"
                  value={customization.tone}
                  onChange={(e) =>
                    setCustomization({ ...customization, tone: e.target.value as ReplyCustomization["tone"] })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {REPLY_TONES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="popup-style" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Writing Style
                </label>
                <select
                  id="popup-style"
                  value={customization.style}
                  onChange={(e) =>
                    setCustomization({
                      ...customization,
                      style: e.target.value as ReplyCustomization["style"],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {WRITING_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {customization.tone === "Custom" && (
              <div>
                <label htmlFor="popup-custom-tone" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Custom Tone
                </label>
                <input
                  id="popup-custom-tone"
                  type="text"
                  value={customization.customTone ?? ""}
                  onChange={(e) => setCustomization({ ...customization, customTone: e.target.value })}
                  placeholder="e.g., Curious and slightly skeptical"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            )}

            {customization.style === "Custom instructions" && (
              <div>
                <label htmlFor="popup-custom-style" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Custom Style Instructions
                </label>
                <input
                  id="popup-custom-style"
                  type="text"
                  value={customization.customStyleInstructions ?? ""}
                  onChange={(e) =>
                    setCustomization({ ...customization, customStyleInstructions: e.target.value })
                  }
                  placeholder="e.g., Lowercase, punchy, no exclamation marks"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            )}

            {/* Length, Language, Emoji, Variations */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="popup-length" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Word Count
                </label>
                <select
                  id="popup-length"
                  value={customization.lengthPreset}
                  onChange={(e) =>
                    setCustomization({
                      ...customization,
                      lengthPreset: e.target.value as ReplyCustomization["lengthPreset"],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {LENGTH_PRESETS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label} ({l.range})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="popup-emoji" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Emoji Usage
                </label>
                <select
                  id="popup-emoji"
                  value={customization.emojiUsage}
                  onChange={(e) =>
                    setCustomization({
                      ...customization,
                      emojiUsage: e.target.value as ReplyCustomization["emojiUsage"],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {EMOJI_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {customization.lengthPreset === "custom" && (
              <div>
                <label htmlFor="popup-custom-words" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Target Word Count (5–120)
                </label>
                <input
                  id="popup-custom-words"
                  type="number"
                  min={5}
                  max={120}
                  value={customization.customWordCount ?? 20}
                  onChange={(e) =>
                    setCustomization({
                      ...customization,
                      customWordCount: Number(e.target.value) || 20,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="popup-lang" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Language
                </label>
                <select
                  id="popup-lang"
                  value={customization.language}
                  onChange={(e) => setCustomization({ ...customization, language: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="popup-vars" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Variations
                </label>
                <select
                  id="popup-vars"
                  value={customization.variations}
                  onChange={(e) =>
                    setCustomization({ ...customization, variations: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "reply" : "replies"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="popup-context" className="mb-1 block text-[11px] font-semibold text-slate-600">
                Optional Personal Context / Instructions
              </label>
              <input
                id="popup-context"
                type="text"
                value={customization.personalContext ?? ""}
                onChange={(e) =>
                  setCustomization({ ...customization, personalContext: e.target.value })
                }
                placeholder="e.g., Ask a follow-up question about latency"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>

            {/* Generate Button */}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating replies...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Reply
                </>
              )}
            </button>

            {/* Status / Error */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Generated Reply Cards */}
            {replies.length > 0 ? (
              <section aria-label="Generated replies" className="space-y-2.5">
                {replies.map((reply, idx) => (
                  <ReplyCard
                    key={reply.id}
                    reply={reply}
                    index={idx}
                    canInsert={isOnX}
                    isGenerating={loading}
                    onUpdate={(id, text) =>
                      setReplies((prev) => prev.map((r) => (r.id === id ? { ...r, text } : r)))
                    }
                    onRegenerate={handleGenerate}
                    onInsert={handleInsert}
                  />
                ))}
              </section>
            ) : (
              !loading &&
              !error && (
                <p className="text-center text-[11px] text-slate-400">
                  Tip: Press <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5">Alt+Shift+R</kbd> on X to open the inline generator.
                </p>
              )
            )}
          </>
        )}
      </main>
    </div>
  );
}
