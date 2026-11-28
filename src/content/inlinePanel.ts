import {
  DEFAULT_CUSTOMIZATION,
  EMOJI_OPTIONS,
  LANGUAGE_OPTIONS,
  LENGTH_PRESETS,
  PROVIDER_CATALOG,
  REPLY_TONES,
  WRITING_STYLES,
} from "../constants/defaults";
import type {
  ExtensionSettings,
  FavoriteStylePreset,
  GeneratedReply,
  PostContext,
  ReplyCustomization,
  RuntimeResponse,
} from "../types";
import { countWords, getXRemainingChars } from "../utils/sanitize";
import { getPresets, getSettings } from "../utils/storage";
import { insertReplyIntoXComposer } from "./composer";

const PANEL_HOST_ID = "x-chat-buddy-shadow-host";

const PANEL_STYLES = `
  :host {
    all: initial;
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 2147483647;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color-scheme: light;
  }
  * {
    box-sizing: border-box;
    font-family: inherit;
  }
  .panel {
    width: 400px;
    max-width: calc(100vw - 24px);
    max-height: min(680px, calc(100vh - 40px));
    background: #ffffff;
    color: #0f172a;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 20px 45px -12px rgba(15, 23, 42, 0.22), 0 4px 12px rgba(15, 23, 42, 0.08);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .panel.minimal {
    width: 340px;
    max-height: min(440px, calc(100vh - 24px));
    border-radius: 12px;
  }
  .panel.minimal .header {
    padding: 7px 10px;
  }
  .panel.minimal .body {
    padding: 8px 10px;
    gap: 6px;
  }
  .panel.minimal .field {
    gap: 2px;
  }
  .panel.minimal select,
  .panel.minimal input[type="text"] {
    padding: 5px 7px;
    font-size: 12px;
  }
  .panel.minimal .primary-btn {
    padding: 7px 10px;
    font-size: 12px;
  }
  .panel.minimal .replies-list {
    gap: 5px;
  }
  .panel.minimal .reply-card {
    padding: 7px 9px;
    gap: 5px;
    border-radius: 8px;
  }
  .panel.minimal .reply-text {
    font-size: 12px;
    line-height: 1.35;
  }
  .panel.minimal .reply-meta {
    font-size: 10px;
  }
  .panel.minimal .action-btn {
    padding: 3px 7px;
    font-size: 11px;
  }
  .panel.minimal .notice {
    font-size: 10px;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    border-bottom: 1px solid #e2e8f0;
    background: #f8fafc;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-size: 13px;
    color: #0f172a;
    white-space: nowrap;
    min-width: 0;
  }
  .badge {
    font-size: 10.5px;
    font-weight: 500;
    color: #475569;
    background: #e2e8f0;
    padding: 2px 6px;
    border-radius: 999px;
    max-width: 130px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .icon-btn {
    border: 1px solid transparent;
    background: transparent;
    color: #475569;
    cursor: pointer;
    border-radius: 8px;
    padding: 4px 7px;
    font-size: 12px;
    line-height: 1.2;
  }
  .icon-btn:hover {
    background: #e2e8f0;
    color: #0f172a;
  }
  .icon-btn:focus-visible,
  button:focus-visible,
  select:focus-visible,
  input:focus-visible,
  textarea:focus-visible {
    outline: 2px solid #8b80f9;
    outline-offset: 2px;
  }
  .body {
    padding: 12px 14px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .post-preview {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 9px 11px;
    font-size: 12px;
    line-height: 1.45;
    color: #334155;
  }
  .post-author {
    font-weight: 600;
    color: #0f172a;
    margin-bottom: 3px;
    font-size: 11.5px;
  }
  .post-snippet {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    white-space: pre-wrap;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .label {
    font-size: 11px;
    font-weight: 600;
    color: #475569;
  }
  select, input[type="text"], input[type="number"], textarea {
    width: 100%;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 6px 8px;
    font-size: 12.5px;
    color: #0f172a;
    background: #ffffff;
  }
  textarea {
    resize: vertical;
    min-height: 54px;
    line-height: 1.4;
  }
  .primary-btn {
    width: 100%;
    border: none;
    border-radius: 9px;
    padding: 9px 12px;
    background: #8b80f9;
    color: #ffffff;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .primary-btn:hover:not(:disabled) {
    background: #7568f5;
  }
  .primary-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .error-box {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    border-radius: 9px;
    padding: 9px 10px;
    font-size: 12px;
    line-height: 1.4;
  }
  .link-btn {
    background: none;
    border: none;
    color: #5346d8;
    font-weight: 600;
    cursor: pointer;
    padding: 0;
    font-size: 12px;
    text-decoration: underline;
    margin-top: 4px;
  }
  .replies-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .reply-card {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .reply-text {
    font-size: 13px;
    line-height: 1.45;
    color: #0f172a;
    white-space: pre-wrap;
    margin: 0;
  }
  .reply-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    color: #64748b;
  }
  .reply-meta .over-limit {
    color: #dc2626;
    font-weight: 600;
  }
  .reply-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .action-btn {
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #334155;
    border-radius: 7px;
    padding: 4px 8px;
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
  }
  .action-btn:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
  }
  .action-btn.insert {
    background: #8b80f9;
    border-color: #8b80f9;
    color: #ffffff;
    font-weight: 600;
    margin-left: auto;
  }
  .action-btn.insert:hover {
    background: #7568f5;
  }
  .notice {
    font-size: 11px;
    color: #64748b;
    text-align: center;
  }
  .credit-link {
    color: #5346d8;
    font-weight: 600;
    text-decoration: none;
  }
  .credit-link:hover {
    text-decoration: underline;
  }
`;

export class InlineReplyPanel {
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private currentPost: PostContext | null = null;
  private currentArticle: HTMLElement | null = null;
  private targetComposer: HTMLElement | null = null;
  private minimalMode = false;
  private anchorRect: DOMRect | null = null;
  private settings: ExtensionSettings | null = null;
  private presets: FavoriteStylePreset[] = [];
  private customization: ReplyCustomization = { ...DEFAULT_CUSTOMIZATION };
  private replies: GeneratedReply[] = [];
  private editingId: string | null = null;
  private regeneratingId: string | null = null;
  private loading = false;
  private error: string | null = null;
  private statusMsg: string | null = null;

  async open(post: PostContext, article: HTMLElement | null): Promise<void> {
    this.currentPost = post;
    this.currentArticle = article;
    this.targetComposer = null;
    this.minimalMode = false;
    this.anchorRect = null;
    this.replies = [];
    this.error = null;
    this.statusMsg = null;
    this.editingId = null;

    const [settings, presets] = await Promise.all([getSettings(), getPresets()]);
    this.settings = settings;
    this.presets = presets;
    this.customization = { ...settings.defaults };

    this.ensureMounted();
    this.applyHostPosition();
    this.render();
  }

  async openMinimalComposerPanel(
    post: PostContext,
    article: HTMLElement | null,
    composerEl: HTMLElement | null,
    anchorRect?: DOMRect
  ): Promise<void> {
    this.currentPost = post;
    this.currentArticle = article;
    this.targetComposer = composerEl;
    this.minimalMode = true;
    this.anchorRect = anchorRect ?? null;
    this.replies = [];
    this.error = null;
    this.statusMsg = null;
    this.editingId = null;

    const [settings, presets] = await Promise.all([getSettings(), getPresets()]);
    this.settings = settings;
    this.presets = presets;
    this.customization = {
      ...settings.defaults,
      variations: 3,
    };

    this.ensureMounted();
    this.applyHostPosition();
    this.render();
  }

  private maxPanelHeightPx: number | null = null;

  private applyHostPosition(): void {
    if (!this.host) return;
    if (!this.anchorRect) {
      this.host.style.left = "";
      this.host.style.top = "";
      this.host.style.right = "20px";
      this.host.style.bottom = "20px";
      this.maxPanelHeightPx = null;
      return;
    }

    const panelWidth = Math.min(340, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - panelWidth - 12, this.anchorRect.right - panelWidth));
    const spaceBelow = window.innerHeight - this.anchorRect.bottom - 16;
    const spaceAbove = this.anchorRect.top - 16;

    this.host.style.right = "auto";
    this.host.style.left = `${Math.round(left)}px`;

    // Place above the icon if below has limited space (< 360px) and above has more room
    const placeBelow = spaceBelow >= 360 || spaceBelow >= spaceAbove;
    if (placeBelow) {
      const top = Math.max(12, Math.min(window.innerHeight - 200, this.anchorRect.bottom + 8));
      this.host.style.bottom = "auto";
      this.host.style.top = `${Math.round(top)}px`;
      this.maxPanelHeightPx = Math.max(180, window.innerHeight - top - 12);
    } else {
      const bottom = Math.max(12, window.innerHeight - this.anchorRect.top + 8);
      this.host.style.top = "auto";
      this.host.style.bottom = `${Math.round(bottom)}px`;
      this.maxPanelHeightPx = Math.max(180, window.innerHeight - bottom - 12);
    }
  }

  close(): void {
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.shadow = null;
    }
  }

  private ensureMounted(): void {
    const existing = document.getElementById(PANEL_HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = PANEL_HOST_ID;
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = PANEL_STYLES;
    shadow.appendChild(style);

    const container = document.createElement("div");
    container.id = "panel-root";
    shadow.appendChild(container);

    document.body.appendChild(host);
    this.host = host;
    this.shadow = shadow;
  }

  private async handleGenerate(): Promise<void> {
    if (!this.currentPost || this.loading) return;
    this.loading = true;
    this.error = null;
    this.statusMsg = null;
    this.render();

    try {
      const response = (await chrome.runtime.sendMessage({
        type: "GENERATE_REPLIES",
        payload: {
          post: this.currentPost,
          customization: this.customization,
        },
      })) as RuntimeResponse<GeneratedReply[]>;

      if (!response?.ok || !response.data) {
        this.error = response?.error || "Failed to generate replies.";
      } else {
        this.replies = response.data;
      }
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Unexpected error generating replies.";
    } finally {
      this.loading = false;
      this.render();
    }
  }

  private async handleRegenerateSingle(replyId: string): Promise<void> {
    if (!this.currentPost || this.loading || this.regeneratingId) return;
    this.regeneratingId = replyId;
    this.error = null;
    this.statusMsg = null;
    this.render();

    try {
      const response = (await chrome.runtime.sendMessage({
        type: "GENERATE_REPLIES",
        payload: {
          post: this.currentPost,
          customization: {
            ...this.customization,
            variations: 1,
          },
        },
      })) as RuntimeResponse<GeneratedReply[]>;

      if (!response?.ok || !response.data || response.data.length === 0) {
        this.error = response?.error || "Failed to regenerate reply.";
      } else {
        const replacement = response.data[0].text;
        this.replies = this.replies.map((r) =>
          r.id === replyId ? { ...r, text: replacement } : r
        );
      }
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Unexpected error regenerating reply.";
    } finally {
      this.regeneratingId = null;
      this.render();
    }
  }

  private render(): void {
    if (!this.shadow) return;
    const root = this.shadow.getElementById("panel-root");
    if (!root || !this.currentPost) return;

    root.replaceChildren();

    const panel = document.createElement("section");
    panel.className = this.minimalMode ? "panel minimal" : "panel";
    if (this.maxPanelHeightPx !== null) {
      panel.style.maxHeight = `${Math.round(this.maxPanelHeightPx)}px`;
    }
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "X Chat Buddy Reply Generator");

    // Header
    const header = document.createElement("div");
    header.className = "header";

    const brand = document.createElement("div");
    brand.className = "brand";
    const title = document.createElement("span");
    title.textContent = "X Chat Buddy";
    brand.appendChild(title);

    if (this.settings) {
      const providerMeta = PROVIDER_CATALOG[this.settings.activeProvider];
      const modelLabel = this.settings.providers[this.settings.activeProvider].model;
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = `${providerMeta.label} · ${
        !modelLabel || modelLabel === "auto" ? "Auto" : modelLabel
      }`;
      brand.appendChild(badge);
    }

    const headerActions = document.createElement("div");
    headerActions.className = "header-actions";

    const settingsBtn = document.createElement("button");
    settingsBtn.type = "button";
    settingsBtn.className = "icon-btn";
    settingsBtn.textContent = this.minimalMode ? "Customize" : "Settings";
    settingsBtn.addEventListener("click", () => {
      if (this.minimalMode) {
        this.minimalMode = false;
        this.render();
      } else {
        chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
      }
    });

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "icon-btn";
    closeBtn.setAttribute("aria-label", "Close reply generator");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", () => this.close());

    headerActions.append(settingsBtn, closeBtn);
    header.append(brand, headerActions);

    // Body
    const body = document.createElement("div");
    body.className = "body";

    if (this.minimalMode) {
      body.appendChild(
        this.buildSelectField("Reply Tone", REPLY_TONES, this.customization.tone, (val) => {
          this.customization.tone = val as ReplyCustomization["tone"];
          this.render();
        })
      );

      if (this.customization.tone === "Custom") {
        const customToneField = document.createElement("div");
        customToneField.className = "field";
        const customToneLabel = document.createElement("label");
        customToneLabel.className = "label";
        customToneLabel.textContent = "Custom Tone";
        const customToneInput = document.createElement("input");
        customToneInput.type = "text";
        customToneInput.placeholder = "e.g., Curious and grounded";
        customToneInput.value = this.customization.customTone ?? "";
        customToneInput.addEventListener("input", () => {
          this.customization.customTone = customToneInput.value;
        });
        customToneField.append(customToneLabel, customToneInput);
        body.appendChild(customToneField);
      }
    }

    if (!this.minimalMode) {
      // Post preview
      const preview = document.createElement("div");
      preview.className = "post-preview";
      const author = document.createElement("div");
      author.className = "post-author";
      author.textContent =
        [this.currentPost.authorName, this.currentPost.authorHandle].filter(Boolean).join(" ") ||
        "Selected X Post";
      const snippet = document.createElement("div");
      snippet.className = "post-snippet";
      snippet.textContent =
        this.currentPost.text ||
        this.currentPost.quotedPost?.text ||
        "(No readable post text detected)";
      preview.append(author, snippet);
      body.appendChild(preview);

      // Presets if any
      if (this.presets.length > 0) {
        const presetField = document.createElement("div");
        presetField.className = "field";
        const presetLabel = document.createElement("label");
        presetLabel.className = "label";
        presetLabel.textContent = "Saved Style Preset";
        const presetSelect = document.createElement("select");
        const emptyOpt = document.createElement("option");
        emptyOpt.value = "";
        emptyOpt.textContent = "Choose a saved style...";
        presetSelect.appendChild(emptyOpt);
        for (const p of this.presets) {
          const opt = document.createElement("option");
          opt.value = p.id;
          opt.textContent = p.name;
          presetSelect.appendChild(opt);
        }
        presetSelect.addEventListener("change", () => {
          const found = this.presets.find((p) => p.id === presetSelect.value);
          if (found) {
            this.customization = { ...found.customization };
            this.render();
          }
        });
        presetField.append(presetLabel, presetSelect);
        body.appendChild(presetField);
      }

      // Tone + Style
      const row1 = document.createElement("div");
      row1.className = "grid-2";

      row1.appendChild(
        this.buildSelectField("Sentiment / Tone", REPLY_TONES, this.customization.tone, (val) => {
          this.customization.tone = val as ReplyCustomization["tone"];
          this.render();
        })
      );
      row1.appendChild(
        this.buildSelectField("Writing Style", WRITING_STYLES, this.customization.style, (val) => {
          this.customization.style = val as ReplyCustomization["style"];
          this.render();
        })
      );
      body.appendChild(row1);

      // Length + Emoji
      const row2 = document.createElement("div");
      row2.className = "grid-2";
      row2.appendChild(
        this.buildSelectField(
          "Length",
          LENGTH_PRESETS.map((l) => ({ value: l.id, label: `${l.label} (${l.range})` })),
          this.customization.lengthPreset,
          (val) => {
            this.customization.lengthPreset = val as ReplyCustomization["lengthPreset"];
            this.render();
          }
        )
      );
      row2.appendChild(
        this.buildSelectField(
          "Emoji Usage",
          EMOJI_OPTIONS.map((e) => ({ value: e.id, label: e.label })),
          this.customization.emojiUsage,
          (val) => {
            this.customization.emojiUsage = val as ReplyCustomization["emojiUsage"];
          }
        )
      );
      body.appendChild(row2);

      // Language + Variations
      const row3 = document.createElement("div");
      row3.className = "grid-2";
      row3.appendChild(
        this.buildSelectField("Language", LANGUAGE_OPTIONS, this.customization.language, (val) => {
          this.customization.language = val;
        })
      );
      row3.appendChild(
        this.buildSelectField(
          "Variations",
          ["1", "2", "3", "4", "5"].map((n) => ({
            value: n,
            label: `${n} ${n === "1" ? "reply" : "replies"}`,
          })),
          String(this.customization.variations),
          (val) => {
            this.customization.variations = Number(val);
          }
        )
      );
      body.appendChild(row3);

      if (this.customization.lengthPreset === "custom") {
        const wcField = document.createElement("div");
        wcField.className = "field";
        const wcLabel = document.createElement("label");
        wcLabel.className = "label";
        wcLabel.textContent = "Target Word Count";
        const wcInput = document.createElement("input");
        wcInput.type = "number";
        wcInput.min = "5";
        wcInput.max = "120";
        wcInput.value = String(this.customization.customWordCount ?? 20);
        wcInput.addEventListener("input", () => {
          this.customization.customWordCount = Number(wcInput.value) || 20;
        });
        wcField.append(wcLabel, wcInput);
        body.appendChild(wcField);
      }

      // Personal context
      const ctxField = document.createElement("div");
      ctxField.className = "field";
      const ctxLabel = document.createElement("label");
      ctxLabel.className = "label";
      ctxLabel.textContent = "Optional Context / Instructions";
      const ctxInput = document.createElement("input");
      ctxInput.type = "text";
      ctxInput.placeholder = "e.g., Mention our open-source approach, keep it understated...";
      ctxInput.value = this.customization.personalContext ?? "";
      ctxInput.addEventListener("input", () => {
        this.customization.personalContext = ctxInput.value;
      });
      ctxField.append(ctxLabel, ctxInput);
      body.appendChild(ctxField);
    }

    // Generate / Regenerate button
    const genBtn = document.createElement("button");
    genBtn.type = "button";
    genBtn.className = "primary-btn";
    genBtn.disabled = this.loading;
    genBtn.textContent = this.loading
      ? "Generating 3 replies..."
      : this.minimalMode && this.replies.length > 0
        ? "Regenerate 3 Replies"
        : "Generate Reply";
    genBtn.addEventListener("click", () => this.handleGenerate());
    body.appendChild(genBtn);

    // Error state
    if (this.error) {
      const errBox = document.createElement("div");
      errBox.className = "error-box";
      errBox.setAttribute("role", "alert");
      const msg = document.createElement("div");
      msg.textContent = this.error;
      errBox.appendChild(msg);

      if (this.error.toLowerCase().includes("api key") || this.error.toLowerCase().includes("settings")) {
        const openSettings = document.createElement("button");
        openSettings.type = "button";
        openSettings.className = "link-btn";
        openSettings.textContent = "Open Settings to configure API key →";
        openSettings.addEventListener("click", () => {
          chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
        });
        errBox.appendChild(openSettings);
      }
      body.appendChild(errBox);
    }

    if (this.statusMsg) {
      const status = document.createElement("div");
      status.className = "notice";
      status.textContent = this.statusMsg;
      body.appendChild(status);
    }

    // Replies
    if (this.replies.length > 0) {
      const list = document.createElement("div");
      list.className = "replies-list";

      for (const reply of this.replies) {
        const card = document.createElement("div");
        card.className = "reply-card";

        if (this.editingId === reply.id) {
          const area = document.createElement("textarea");
          area.value = reply.text;
          area.addEventListener("input", () => {
            reply.text = area.value;
            metaLeft.textContent = `${countWords(reply.text)} words`;
            const rem = getXRemainingChars(reply.text);
            metaRight.textContent = `${rem} chars left`;
            metaRight.className = rem < 0 ? "over-limit" : "";
          });
          card.appendChild(area);
        } else {
          const p = document.createElement("p");
          p.className = "reply-text";
          p.textContent = reply.text;
          card.appendChild(p);
        }

        const meta = document.createElement("div");
        meta.className = "reply-meta";
        const metaLeft = document.createElement("span");
        metaLeft.textContent = `${countWords(reply.text)} words`;
        const rem = getXRemainingChars(reply.text);
        const metaRight = document.createElement("span");
        metaRight.textContent = `${rem} chars left`;
        if (rem < 0) metaRight.className = "over-limit";
        meta.append(metaLeft, metaRight);
        card.appendChild(meta);

        const actions = document.createElement("div");
        actions.className = "reply-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "action-btn";
        copyBtn.textContent = "Copy";
        copyBtn.addEventListener("click", async () => {
          await navigator.clipboard.writeText(reply.text);
          copyBtn.textContent = "Copied!";
          setTimeout(() => {
            copyBtn.textContent = "Copy";
          }, 1500);
        });

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "action-btn";
        editBtn.textContent = this.editingId === reply.id ? "Done" : "Edit";
        editBtn.addEventListener("click", () => {
          this.editingId = this.editingId === reply.id ? null : reply.id;
          this.render();
        });

        const regenBtn = document.createElement("button");
        regenBtn.type = "button";
        regenBtn.className = "action-btn";
        const isThisRegenerating = this.regeneratingId === reply.id;
        regenBtn.disabled = this.loading || Boolean(this.regeneratingId);
        regenBtn.textContent = isThisRegenerating ? "Regenerating..." : "Regenerate";
        regenBtn.addEventListener("click", () => this.handleRegenerateSingle(reply.id));

        const insertBtn = document.createElement("button");
        insertBtn.type = "button";
        insertBtn.className = "action-btn insert";
        insertBtn.textContent = "Insert";
        insertBtn.addEventListener("click", async () => {
          const res = await insertReplyIntoXComposer(
            reply.text,
            this.currentPost?.postId,
            this.currentArticle,
            this.targetComposer
          );
          if (res.ok) {
            this.statusMsg = "Inserted into X reply box. Review and post when ready.";
            this.error = null;
          } else {
            this.error = res.error ?? "Could not insert reply.";
          }
          this.render();
        });

        actions.append(copyBtn, editBtn, regenBtn, insertBtn);
        card.appendChild(actions);
        list.appendChild(card);
      }

      body.appendChild(list);
    }

    const footerNote = document.createElement("div");
    footerNote.className = "notice";
    footerNote.append("Created by ");
    const creditLink = document.createElement("a");
    creditLink.className = "credit-link";
    creditLink.href = "https://www.instagram.com/asadalibahadar";
    creditLink.target = "_blank";
    creditLink.rel = "noopener noreferrer";
    creditLink.textContent = "Asad Ali Bahadar";
    footerNote.appendChild(creditLink);
    body.appendChild(footerNote);

    panel.append(header, body);
    root.appendChild(panel);
  }

  private buildSelectField(
    labelText: string,
    options: Array<string | { value: string; label: string }>,
    currentValue: string,
    onChange: (val: string) => void
  ): HTMLElement {
    const field = document.createElement("div");
    field.className = "field";
    const label = document.createElement("label");
    label.className = "label";
    label.textContent = labelText;

    const select = document.createElement("select");
    for (const item of options) {
      const opt = document.createElement("option");
      if (typeof item === "string") {
        opt.value = item;
        opt.textContent = item;
      } else {
        opt.value = item.value;
        opt.textContent = item.label;
      }
      if (opt.value === currentValue) {
        opt.selected = true;
      }
      select.appendChild(opt);
    }
    select.addEventListener("change", () => onChange(select.value));
    field.append(label, select);
    return field;
  }
}
