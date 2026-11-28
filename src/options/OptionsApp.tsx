import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Wifi,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "../components/Logo";
import {
  DEFAULT_SETTINGS,
  EMOJI_OPTIONS,
  LANGUAGE_OPTIONS,
  LENGTH_PRESETS,
  PROVIDER_CATALOG,
  REPLY_TONES,
  WRITING_STYLES,
  detectProviderFromKey,
} from "../constants/defaults";
import type {
  AIProviderId,
  ExtensionSettings,
  FavoriteStylePreset,
  ReplyCustomization,
} from "../types";
import { sendRuntimeMessage } from "../utils/messaging";
import {
  clearHistory,
  deletePreset,
  getPresets,
  getSettings,
  resetSettings,
  saveSettings,
} from "../utils/storage";
import { normalizeApiKey } from "../utils/sanitize";

export function OptionsApp() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [presets, setPresets] = useState<FavoriteStylePreset[]>([]);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const guideDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    (async () => {
      const [s, p] = await Promise.all([getSettings(), getPresets()]);
      setSettings(s);
      setPresets(p);
    })();
  }, []);

  const activeProviderConfig = settings.providers[settings.activeProvider];
  const providerMeta = PROVIDER_CATALOG[settings.activeProvider];

  function updateProviderField(
    providerId: AIProviderId,
    field: "apiKey" | "model" | "baseUrl",
    value: string
  ) {
    setSettings((prev) => ({
      ...prev,
      providers: {
        ...prev.providers,
        [providerId]: {
          ...prev.providers[providerId],
          [field]: value,
        },
      },
    }));
  }

  function updateDefaults<K extends keyof ReplyCustomization>(
    key: K,
    value: ReplyCustomization[K]
  ) {
    setSettings((prev) => ({
      ...prev,
      defaults: {
        ...prev.defaults,
        [key]: value,
      },
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const saved = await saveSettings(settings);
    setSettings(saved);
    setSavedNotice("Settings saved locally.");
    setTimeout(() => setSavedNotice(null), 2500);
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    // Persist current provider settings first so user doesn't lose edits
    await saveSettings(settings);

    const res = await sendRuntimeMessage<{ latencyMs: number; model: string }>({
      type: "TEST_CONNECTION",
      payload: { provider: activeProviderConfig },
    });

    setTesting(false);
    if (res.ok && res.data) {
      setTestResult({
        ok: true,
        message: `Connected to ${providerMeta.label} (${res.data.model}) in ${res.data.latencyMs}ms.`,
      });
    } else {
      setTestResult({
        ok: false,
        message: res.error || "Connection test failed.",
      });
    }
  }

  async function handleClearHistory() {
    await clearHistory();
    setSavedNotice("Generation history cleared.");
    setTimeout(() => setSavedNotice(null), 2500);
  }

  async function handleDeletePreset(id: string) {
    const next = await deletePreset(id);
    setPresets(next);
  }

  async function confirmResetDefaults() {
    const fresh = await resetSettings();
    setSettings(fresh);
    setTestResult(null);
    resetDialogRef.current?.close();
    setSavedNotice("Settings reset to defaults.");
    setTimeout(() => setSavedNotice(null), 2500);
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <Logo size={34} />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">X Chat Buddy Settings</h1>
              <p className="text-xs text-slate-500">
                Configure your AI provider, API keys, default reply style, and privacy preferences.
              </p>
            </div>
          </div>

          {savedNotice && (
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {savedNotice}
            </div>
          )}
        </header>

        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. AI Provider & API Key Configuration */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">AI Provider & Model</h2>
              <p className="text-xs text-slate-500">
                API keys are stored locally in Chrome Storage and sent only to your chosen provider.
              </p>
            </div>

            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-slate-700">Active Provider</legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {Object.values(PROVIDER_CATALOG).map((meta) => {
                  const selected = settings.activeProvider === meta.id;
                  return (
                    <label
                      key={meta.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                        selected
                          ? "border-blue-600 bg-blue-50/50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="activeProvider"
                        value={meta.id}
                        checked={selected}
                        onChange={() => {
                          setSettings((prev) => ({ ...prev, activeProvider: meta.id }));
                          setTestResult(null);
                        }}
                        className="mt-0.5 accent-blue-600"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-slate-900">{meta.label}</span>
                          {meta.freeTier && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Free tier
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{meta.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="api-key-input" className="mb-1 block text-xs font-semibold text-slate-700">
                  {providerMeta.label} API Key
                </label>
                <div className="relative flex items-center">
                  <input
                    id="api-key-input"
                    type={showKey ? "text" : "password"}
                    autoComplete="off"
                    spellCheck={false}
                    value={activeProviderConfig.apiKey}
                    onChange={(e) => {
                      const val = normalizeApiKey(e.target.value);
                      const detected = detectProviderFromKey(val);
                      if (detected && detected !== settings.activeProvider) {
                        setSettings((prev) => ({
                          ...prev,
                          activeProvider: detected,
                          providers: {
                            ...prev.providers,
                            [detected]: {
                              ...prev.providers[detected],
                              apiKey: val,
                            },
                          },
                        }));
                        setSavedNotice(`Auto-detected ${PROVIDER_CATALOG[detected].label} key.`);
                        setTimeout(() => setSavedNotice(null), 2500);
                      } else {
                        updateProviderField(settings.activeProvider, "apiKey", val);
                      }
                    }}
                    placeholder={providerMeta.keyPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900"
                  />
                  <button
                    type="button"
                    aria-pressed={showKey}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    onClick={() => setShowKey((prev) => !prev)}
                    className="absolute right-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="model-input" className="mb-1 block text-xs font-semibold text-slate-700">
                  Model <span className="font-normal text-slate-500">(Optional — Auto by default)</span>
                </label>
                {providerMeta.models.length > 0 ? (
                  <div className="space-y-1.5">
                    <select
                      id="model-input"
                      value={
                        !activeProviderConfig.model || activeProviderConfig.model === "auto"
                          ? "auto"
                          : providerMeta.models.includes(activeProviderConfig.model)
                            ? activeProviderConfig.model
                            : "__custom"
                      }
                      onChange={(e) => {
                        if (e.target.value !== "__custom") {
                          updateProviderField(settings.activeProvider, "model", e.target.value);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="auto">Auto (Best free / available model)</option>
                      {providerMeta.models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                      <option value="__custom">Custom model ID...</option>
                    </select>
                  </div>
                ) : (
                  <input
                    id="model-input"
                    type="text"
                    value={activeProviderConfig.model === "auto" ? "" : activeProviderConfig.model}
                    onChange={(e) =>
                      updateProviderField(
                        settings.activeProvider,
                        "model",
                        e.target.value.trim() || "auto"
                      )
                    }
                    placeholder="Auto (or enter custom model ID)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                )}
              </div>
            </div>

            {settings.activeProvider === "custom" && (
              <div>
                <label htmlFor="base-url-input" className="mb-1 block text-xs font-semibold text-slate-700">
                  Endpoint Base URL (OpenAI-Compatible)
                </label>
                <input
                  id="base-url-input"
                  type="url"
                  value={activeProviderConfig.baseUrl ?? ""}
                  onChange={(e) =>
                    updateProviderField("custom", "baseUrl", e.target.value)
                  }
                  placeholder="https://api.groq.com/openai/v1"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  The extension appends <code>/chat/completions</code> to this base URL.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wifi className="h-3.5 w-3.5" />
                )}
                {testing ? "Testing connection..." : "Test Connection"}
              </button>

              <button
                type="button"
                onClick={() => guideDialogRef.current?.showModal()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                <BookOpen className="h-3.5 w-3.5" />
                How to get {providerMeta.label} API key
              </button>

              {testResult && (
                <div
                  role="status"
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    testResult.ok ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>

            {/* Dynamic Step-by-Step Setup Guide for Selected Provider & Model */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">
                  Quick Setup: {providerMeta.label} ({activeProviderConfig.model || providerMeta.defaultModel})
                </h3>
                {providerMeta.consoleUrl && (
                  <a
                    href={providerMeta.consoleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                  >
                    Open {providerMeta.consoleName}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                {providerMeta.setupSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              <p className="text-[11px] text-slate-500">
                <strong>Model tip:</strong> {providerMeta.modelTip}
              </p>
            </div>
          </section>

          {/* 2. Default Reply Preferences */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Default Reply Preferences</h2>
              <p className="text-xs text-slate-500">
                Pre-selected values whenever you open the popup or inline reply generator.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="def-tone" className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Tone
                </label>
                <select
                  id="def-tone"
                  value={settings.defaults.tone}
                  onChange={(e) => updateDefaults("tone", e.target.value as ReplyCustomization["tone"])}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {REPLY_TONES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="def-style" className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Writing Style
                </label>
                <select
                  id="def-style"
                  value={settings.defaults.style}
                  onChange={(e) => updateDefaults("style", e.target.value as ReplyCustomization["style"])}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {WRITING_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="def-length" className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Reply Length
                </label>
                <select
                  id="def-length"
                  value={settings.defaults.lengthPreset}
                  onChange={(e) =>
                    updateDefaults("lengthPreset", e.target.value as ReplyCustomization["lengthPreset"])
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {LENGTH_PRESETS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label} ({l.range})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="def-lang" className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Language
                </label>
                <select
                  id="def-lang"
                  value={settings.defaults.language}
                  onChange={(e) => updateDefaults("language", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="def-emoji" className="mb-1 block text-xs font-semibold text-slate-700">
                  Emoji Preference
                </label>
                <select
                  id="def-emoji"
                  value={settings.defaults.emojiUsage}
                  onChange={(e) =>
                    updateDefaults("emojiUsage", e.target.value as ReplyCustomization["emojiUsage"])
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {EMOJI_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label} — {o.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="def-vars" className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Variations (1–5)
                </label>
                <select
                  id="def-vars"
                  value={settings.defaults.variations}
                  onChange={(e) => updateDefaults("variations", Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              <label htmlFor="def-instructions" className="mb-1 block text-xs font-semibold text-slate-700">
                Custom Writing Instructions (Optional)
              </label>
              <textarea
                id="def-instructions"
                rows={2}
                value={settings.defaults.customStyleInstructions ?? ""}
                onChange={(e) => updateDefaults("customStyleInstructions", e.target.value)}
                placeholder="e.g., Prefer lowercase starts when casual, avoid exclamation marks..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <input
                id="auto-inject"
                type="checkbox"
                checked={settings.autoInjectButton}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, autoInjectButton: e.target.checked }))
                }
                className="h-4 w-4 accent-blue-600"
              />
              <label htmlFor="auto-inject" className="text-sm text-slate-800">
                Show discreet <strong>Generate Reply</strong> button on X posts
              </label>
            </div>
          </section>

          {/* 3. Saved Style Presets */}
          {presets.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <h2 className="text-base font-semibold text-slate-900">Saved Favorite Styles</h2>
              <ul className="divide-y divide-slate-100">
                {presets.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <span className="font-medium text-slate-900">{p.name}</span>
                      <span className="ml-2 text-xs text-slate-500">
                        {p.customization.tone} · {p.customization.style} · {p.customization.lengthPreset}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(p.id)}
                      aria-label={`Delete preset ${p.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 4. Privacy & Data Controls */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Privacy & Data Controls</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Your API keys are stored strictly in local Chrome storage and are never transmitted
                  to any server other than the AI provider you select. Post text is only sent when
                  you explicitly click Generate Reply. No background scraping or auto-posting occurs.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <input
                id="enable-history"
                type="checkbox"
                checked={settings.enableHistory}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, enableHistory: e.target.checked }))
                }
                className="h-4 w-4 accent-blue-600"
              />
              <label htmlFor="enable-history" className="text-sm text-slate-800">
                Save generated replies locally in History
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear History
              </button>

              <button
                type="button"
                onClick={() => resetDialogRef.current?.showModal()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Defaults
              </button>
            </div>
          </section>

          {/* Save Bar */}
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </form>

        {/* Native accessible API Setup Guide modal */}
        <dialog
          ref={guideDialogRef}
          aria-labelledby="guide-dialog-title"
          className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 id="guide-dialog-title" className="text-base font-semibold text-slate-900">
                How to add your {providerMeta.label} API key
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Selected model: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">{activeProviderConfig.model || providerMeta.defaultModel}</code>
              </p>
            </div>
            {providerMeta.consoleUrl && (
              <a
                href={providerMeta.consoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                {providerMeta.consoleName}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-slate-700">
            {providerMeta.setupSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <strong>Model tip:</strong> {providerMeta.modelTip}
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              autoFocus
              onClick={() => guideDialogRef.current?.close()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Got it
            </button>
          </div>
        </dialog>

        {/* Native accessible confirmation dialog */}
        <dialog
          ref={resetDialogRef}
          aria-labelledby="reset-dialog-title"
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
        >
          <h3 id="reset-dialog-title" className="text-base font-semibold text-slate-900">
            Reset all settings to defaults?
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            This will clear your saved API keys and restore all default reply preferences.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => resetDialogRef.current?.close()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmResetDefaults}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              Reset Defaults
            </button>
          </div>
        </dialog>
      </div>
    </div>
  );
}
