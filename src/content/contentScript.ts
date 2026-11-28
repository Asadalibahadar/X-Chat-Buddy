import type { RuntimeMessage } from "../types";
import { getSettings } from "../utils/storage";
import { insertReplyIntoXComposer } from "./composer";
import { InlineReplyPanel } from "./inlinePanel";
import { extractPostContext, findPrimaryPostOnScreen } from "./xSelectors";

const INJECTED_ATTR = "data-xrb-injected";
const BTN_CLASS = "xrb-generate-reply-btn";

const panel = new InlineReplyPanel();
let lastSelectedArticle: HTMLElement | null = null;
let autoInjectEnabled = true;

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

function createSparkleIcon(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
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
  btn.appendChild(createSparkleIcon());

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

  // Insert right after the native reply button wrapper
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

function scheduleBatchInjection(): void {
  if (rafScheduled || !autoInjectEnabled) return;
  rafScheduled = true;

  requestAnimationFrame(() => {
    rafScheduled = false;
    const batch = Array.from(pendingArticles).slice(0, 15);
    for (const article of batch) {
      pendingArticles.delete(article);
      injectButtonIntoArticle(article);
    }
    if (pendingArticles.size > 0) {
      scheduleBatchInjection();
    }
  });
}

function scanForTweets(root: ParentNode = document): void {
  if (!autoInjectEnabled) return;
  const articles = root.querySelectorAll<HTMLElement>(`article[data-testid="tweet"]:not([${INJECTED_ATTR}])`);
  for (const article of articles) {
    pendingArticles.add(article);
  }
  if (pendingArticles.size > 0) {
    scheduleBatchInjection();
  }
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

  const observer = new MutationObserver((mutations) => {
    if (!autoInjectEnabled) return;
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        const el = node as HTMLElement;
        if (el.matches?.('article[data-testid="tweet"]')) {
          pendingArticles.add(el);
        } else {
          scanForTweets(el);
        }
      }
    }
    if (pendingArticles.size > 0) {
      scheduleBatchInjection();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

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
          lastSelectedArticle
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

  // Escape closes inline panel
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      panel.close();
    }
  });
}

void init();
