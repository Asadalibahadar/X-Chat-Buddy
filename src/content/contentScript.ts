import type { RuntimeMessage } from "../types";
import { getSettings } from "../utils/storage";
import { insertReplyIntoXComposer } from "./composer";
import { InlineReplyPanel } from "./inlinePanel";
import {
  extractPostContext,
  findPostForComposer,
  findPrimaryPostOnScreen,
} from "./xSelectors";

const INJECTED_ATTR = "data-xrb-injected";
const BTN_CLASS = "xrb-generate-reply-btn";
const ANCHOR_HOST_ID = "xrb-composer-anchor-host";

const panel = new InlineReplyPanel();
let lastSelectedArticle: HTMLElement | null = null;
let activeComposerEl: HTMLElement | null = null;
let autoInjectEnabled = true;

let anchorHost: HTMLElement | null = null;
let anchorBtn: HTMLButtonElement | null = null;

function injectButtonStyles(): void {
  if (document.getElementById("xrb-button-styles")) return;
  const style = document.createElement("style");
  style.id = "xrb-button-styles";
  style.textContent = `
    .${BTN_CLASS} {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 9px;
      margin-left: 6px;
      border-radius: 9999px;
      border: 1px solid rgba(148, 163, 184, 0.35);
      background: rgba(255, 255, 255, 0.92);
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease, transform 120ms ease;
      line-height: 1;
      vertical-align: middle;
    }
    .${BTN_CLASS}:hover {
      background: #eff6ff;
      border-color: #2563eb;
      color: #1d4ed8;
    }
    .${BTN_CLASS}:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
    .${BTN_CLASS} svg {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(style);
}

function createSparkleIcon(size = 13): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS(ns, "path");
  path.setAttribute(
    "d",
    "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"
  );
  svg.appendChild(path);
  return svg;
}

function createBrandBadgeSvg(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");

  const rect = document.createElementNS(ns, "rect");
  rect.setAttribute("width", "32");
  rect.setAttribute("height", "32");
  rect.setAttribute("rx", "9");
  rect.setAttribute("fill", "#0F172A");

  const bubble = document.createElementNS(ns, "path");
  bubble.setAttribute(
    "d",
    "M9.5 10.5H22.5C23.6046 10.5 24.5 11.3954 24.5 12.5V19.5C24.5 20.6046 23.6046 21.5 22.5 21.5H14.5L10 24.5V21.5H9.5C8.39543 21.5 7.5 20.6046 7.5 19.5V12.5C7.5 11.3954 8.39543 10.5 9.5 10.5Z"
  );
  bubble.setAttribute("fill", "#FFFFFF");

  const xMark = document.createElementNS(ns, "path");
  xMark.setAttribute("d", "M12.5 14L19.5 18M19.5 14L12.5 18");
  xMark.setAttribute("stroke", "#2563EB");
  xMark.setAttribute("stroke-width", "2.2");
  xMark.setAttribute("stroke-linecap", "round");

  svg.append(rect, bubble, xMark);
  return svg;
}

function ensureComposerAnchor(): void {
  if (anchorHost && anchorHost.isConnected) return;
  const existing = document.getElementById(ANCHOR_HOST_ID);
  if (existing) existing.remove();

  const host = document.createElement("div");
  host.id = ANCHOR_HOST_ID;
  host.style.position = "fixed";
  host.style.zIndex = "2147483646";
  host.style.display = "none";
  host.style.pointerEvents = "auto";

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
      position: fixed;
      z-index: 2147483646;
      color-scheme: light;
    }
    .anchor-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border-radius: 9999px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.16);
      cursor: pointer;
      transition: transform 120ms ease, box-shadow 120ms ease, border-color 120ms ease;
    }
    .anchor-btn:hover {
      transform: scale(1.06);
      border-color: #2563eb;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
    }
    .anchor-btn:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
  `;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "anchor-btn";
  btn.title = "X Chat Buddy: Generate 3 replies";
  btn.setAttribute("aria-label", "X Chat Buddy: Generate 3 replies");
  btn.appendChild(createBrandBadgeSvg());

  btn.addEventListener("mousedown", (e) => {
    // Keep focus on X's reply composer
    e.preventDefault();
  });

  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const composer = activeComposerEl?.isConnected
      ? activeComposerEl
      : findVisibleReplyComposer();
    if (!composer) return;

    const article = findPostForComposer(composer);
    if (!article) return;
    lastSelectedArticle = article;
    const post = extractPostContext(article);
    await chrome.runtime.sendMessage({ type: "SET_ACTIVE_POST", payload: post }).catch(() => {});
    await panel.openMinimalAutoReply(post, article, composer);
  });

  shadow.append(style, btn);
  document.body.appendChild(host);
  anchorHost = host;
  anchorBtn = btn;
}

function findVisibleReplyComposer(): HTMLElement | null {
  // Prefer focused composer
  const active = document.activeElement as HTMLElement | null;
  if (active) {
    const focused = active.closest<HTMLElement>('[data-testid="tweetTextarea_0"][contenteditable="true"]');
    if (focused) return focused;
  }

  // Prefer modal dialog reply composer
  const dialogComposer = document.querySelector<HTMLElement>(
    '[role="dialog"] [data-testid="tweetTextarea_0"][contenteditable="true"]'
  );
  if (dialogComposer) return dialogComposer;

  // Inline reply composer on a post detail page
  if (window.location.pathname.includes("/status/")) {
    const inline = document.querySelector<HTMLElement>(
      '[data-testid="tweetTextarea_0"][contenteditable="true"]'
    );
    if (inline) return inline;
  }

  return null;
}

function updateComposerAnchorPosition(): void {
  ensureComposerAnchor();
  if (!anchorHost || !anchorBtn) return;

  const composer =
    activeComposerEl?.isConnected && activeComposerEl.offsetParent !== null
      ? activeComposerEl
      : findVisibleReplyComposer();

  if (!composer) {
    anchorHost.style.display = "none";
    return;
  }

  activeComposerEl = composer;
  const rect = composer.getBoundingClientRect();
  if (
    rect.width === 0 ||
    rect.height === 0 ||
    rect.bottom < 0 ||
    rect.top > window.innerHeight
  ) {
    anchorHost.style.display = "none";
    return;
  }

  // Position cleanly at the right side of the reply input row (Grammarly-style)
  const top = Math.max(8, rect.top + Math.min(8, Math.max(0, (rect.height - 32) / 2)));
  const left = Math.min(window.innerWidth - 44, rect.right - 36);

  anchorHost.style.top = `${Math.round(top)}px`;
  anchorHost.style.left = `${Math.round(left)}px`;
  anchorHost.style.display = "block";
}

function injectButtonIntoArticle(article: HTMLElement): void {
  if (!autoInjectEnabled) return;
  if (article.getAttribute(INJECTED_ATTR) === "true") return;

  const replyBtn = article.querySelector<HTMLElement>('[data-testid="reply"]');
  if (!replyBtn) return;

  const actionGroup = replyBtn.closest('[role="group"]') ?? replyBtn.parentElement;
  if (!actionGroup) return;

  if (actionGroup.querySelector(`.${BTN_CLASS}`)) {
    article.setAttribute(INJECTED_ATTR, "true");
    return;
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = BTN_CLASS;
  btn.setAttribute("aria-label", "Generate AI reply for this post");
  btn.appendChild(createSparkleIcon(13));

  const label = document.createElement("span");
  label.textContent = "Generate Reply";
  btn.appendChild(label);

  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    lastSelectedArticle = article;
    const post = extractPostContext(article);
    await chrome.runtime.sendMessage({ type: "SET_ACTIVE_POST", payload: post }).catch(() => {});
    await panel.open(post, article);
  });

  const replyWrapper = replyBtn.parentElement;
  if (replyWrapper && replyWrapper.parentElement === actionGroup) {
    replyWrapper.insertAdjacentElement("afterend", btn);
  } else {
    actionGroup.appendChild(btn);
  }

  article.setAttribute(INJECTED_ATTR, "true");
}

let pendingArticles = new Set<HTMLElement>();
let rafScheduled = false;

function scheduleBatchUpdate(): void {
  if (rafScheduled) return;
  rafScheduled = true;

  requestAnimationFrame(() => {
    rafScheduled = false;
    if (autoInjectEnabled) {
      const batch = Array.from(pendingArticles).slice(0, 15);
      for (const article of batch) {
        pendingArticles.delete(article);
        injectButtonIntoArticle(article);
      }
    } else {
      pendingArticles.clear();
    }

    updateComposerAnchorPosition();

    if (autoInjectEnabled && pendingArticles.size > 0) {
      scheduleBatchUpdate();
    }
  });
}

function scanForTweets(root: ParentNode = document): void {
  if (autoInjectEnabled) {
    const articles = root.querySelectorAll<HTMLElement>(`article[data-testid="tweet"]:not([${INJECTED_ATTR}])`);
    for (const article of articles) {
      pendingArticles.add(article);
    }
  }
  scheduleBatchUpdate();
}

function removeInjectedButtons(): void {
  document.querySelectorAll(`.${BTN_CLASS}`).forEach((el) => el.remove());
  document
    .querySelectorAll<HTMLElement>(`article[${INJECTED_ATTR}]`)
    .forEach((el) => el.removeAttribute(INJECTED_ATTR));
}

async function init(): Promise<void> {
  injectButtonStyles();
  const settings = await getSettings();
  autoInjectEnabled = settings.autoInjectButton;

  if (autoInjectEnabled) {
    scanForTweets();
  }
  updateComposerAnchorPosition();

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        const el = node as HTMLElement;
        if (autoInjectEnabled && el.matches?.('article[data-testid="tweet"]')) {
          pendingArticles.add(el);
        } else if (autoInjectEnabled) {
          const nested = el.querySelectorAll?.<HTMLElement>(
            `article[data-testid="tweet"]:not([${INJECTED_ATTR}])`
          );
          nested?.forEach((a) => pendingArticles.add(a));
        }
      }
    }
    scheduleBatchUpdate();
  });

  observer.observe(document.body, { childList: true, subtree: true });

  document.addEventListener("focusin", (e) => {
    const target = e.target as HTMLElement | null;
    const composer = target?.closest?.<HTMLElement>('[data-testid="tweetTextarea_0"][contenteditable="true"]');
    if (composer) {
      activeComposerEl = composer;
    }
    scheduleBatchUpdate();
  });

  window.addEventListener("scroll", scheduleBatchUpdate, { passive: true });
  window.addEventListener("resize", scheduleBatchUpdate, { passive: true });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.xrb_settings?.newValue) {
      const next = changes.xrb_settings.newValue as { autoInjectButton?: boolean };
      const enabled = next.autoInjectButton ?? true;
      if (enabled !== autoInjectEnabled) {
        autoInjectEnabled = enabled;
        if (enabled) {
          scanForTweets();
        } else {
          removeInjectedButtons();
        }
      }
    }
  });

  chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
    (async () => {
      if (message.type === "GET_ACTIVE_POST") {
        const article = lastSelectedArticle?.isConnected
          ? lastSelectedArticle
          : findPrimaryPostOnScreen();
        if (!article) {
          sendResponse({ ok: false, error: "No X post found on screen." });
          return;
        }
        lastSelectedArticle = article;
        const post = extractPostContext(article);
        sendResponse({ ok: true, data: post });
        return;
      }

      if (message.type === "INSERT_REPLY") {
        const result = await insertReplyIntoXComposer(
          message.payload.text,
          message.payload.postId,
          lastSelectedArticle,
          activeComposerEl
        );
        sendResponse({ ok: result.ok, error: result.error });
        return;
      }

      if (message.type === "OPEN_INLINE_GENERATOR") {
        const article = lastSelectedArticle?.isConnected
          ? lastSelectedArticle
          : findPrimaryPostOnScreen();
        if (!article) {
          sendResponse({ ok: false, error: "No X post visible on screen." });
          return;
        }
        lastSelectedArticle = article;
        const post = message.payload?.post ?? extractPostContext(article);
        await panel.open(post, article);
        sendResponse({ ok: true });
      }
    })();
    return true;
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      panel.close();
    }
  });
}

void init();
