import type { RuntimeMessage } from "../types";
import { insertReplyIntoXComposer } from "./composer";
import { InlineReplyPanel } from "./inlinePanel";
import {
  extractPostContext,
  findPostForComposer,
  findPrimaryPostOnScreen,
} from "./xSelectors";

const ANCHOR_HOST_ID = "xrb-composer-anchor-host";

const panel = new InlineReplyPanel();
let lastSelectedArticle: HTMLElement | null = null;
let activeComposerEl: HTMLElement | null = null;

let anchorHost: HTMLElement | null = null;
let anchorBtn: HTMLButtonElement | null = null;
let resizeObserver: ResizeObserver | null = null;
let observedComposer: HTMLElement | null = null;

function createEnvelopeReplySvg(size = 24): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 36 36");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");

  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("width", "36");
  bg.setAttribute("height", "36");
  bg.setAttribute("rx", "9");
  bg.setAttribute("fill", "#8B80F9");

  const env = document.createElementNS(ns, "rect");
  env.setAttribute("x", "7");
  env.setAttribute("y", "13");
  env.setAttribute("width", "20");
  env.setAttribute("height", "14");
  env.setAttribute("rx", "2.5");
  env.setAttribute("fill", "#FFFFFF");

  const lines = document.createElementNS(ns, "path");
  lines.setAttribute("d", "M8.5 14.5L17 20.5L25.5 14.5M8.5 25.5L14 20M25.5 25.5L20 20");
  lines.setAttribute("stroke", "#8B80F9");
  lines.setAttribute("stroke-width", "1.8");
  lines.setAttribute("stroke-linecap", "round");
  lines.setAttribute("stroke-linejoin", "round");

  const arrow = document.createElementNS(ns, "path");
  arrow.setAttribute(
    "d",
    "M29 17.5C29 12.2 25.2 9.2 20.2 9.2H19V6.8L14.2 10.6L19 14.4V12H20.2C23.5 12 26.2 13.8 26.2 17.5H29Z"
  );
  arrow.setAttribute("fill", "#FFFFFF");
  arrow.setAttribute("stroke", "#8B80F9");
  arrow.setAttribute("stroke-width", "1.2");
  arrow.setAttribute("stroke-linejoin", "round");

  svg.append(bg, env, lines, arrow);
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
      width: 38px;
      height: 38px;
      padding: 0;
      border-radius: 9999px;
      border: 1px solid #d9d4ff;
      background: #ffffff;
      box-shadow: 0 3px 10px rgba(139, 128, 249, 0.28);
      cursor: pointer;
      transition: transform 120ms ease, box-shadow 120ms ease, border-color 120ms ease;
    }
    .anchor-btn:hover {
      transform: scale(1.06);
      border-color: #8b80f9;
      box-shadow: 0 4px 14px rgba(139, 128, 249, 0.4);
    }
    .anchor-btn:focus-visible {
      outline: 2px solid #8b80f9;
      outline-offset: 2px;
    }
  `;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "anchor-btn";
  btn.title = "X Chat Buddy: Generate 3 replies";
  btn.setAttribute("aria-label", "X Chat Buddy: Generate 3 replies");
  btn.appendChild(createEnvelopeReplySvg(24));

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
    const iconRect = btn.getBoundingClientRect();
    await panel.openMinimalComposerPanel(post, article, composer, iconRect);
  });

  shadow.append(style, btn);
  document.body.appendChild(host);
  anchorHost = host;
  anchorBtn = btn;
}

function findVisibleReplyComposer(): HTMLElement | null {
  const active = document.activeElement as HTMLElement | null;
  if (active) {
    const focused = active.closest<HTMLElement>('[data-testid="tweetTextarea_0"][contenteditable="true"]');
    if (focused) return focused;
  }

  const dialogComposer = document.querySelector<HTMLElement>(
    '[role="dialog"] [data-testid="tweetTextarea_0"][contenteditable="true"]'
  );
  if (dialogComposer) return dialogComposer;

  if (window.location.pathname.includes("/status/")) {
    const inline = document.querySelector<HTMLElement>(
      '[data-testid="tweetTextarea_0"][contenteditable="true"]'
    );
    if (inline) return inline;
  }

  return null;
}

function findReplyButtonForComposer(composer: HTMLElement): HTMLElement | null {
  const dialog = composer.closest<HTMLElement>('[role="dialog"]');
  const scope = dialog ?? composer.closest<HTMLElement>('[data-testid="primaryColumn"]') ?? document.body;
  return (
    scope.querySelector<HTMLElement>('[data-testid="tweetButton"]') ??
    scope.querySelector<HTMLElement>('[data-testid="tweetButtonInline"]')
  );
}

function observeComposerSize(composer: HTMLElement): void {
  if (observedComposer === composer) return;
  observedComposer = composer;
  if (!resizeObserver) {
    resizeObserver = new ResizeObserver(() => scheduleAnchorUpdate());
  }
  resizeObserver.disconnect();
  resizeObserver.observe(composer);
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
  observeComposerSize(composer);

  const composerRect = composer.getBoundingClientRect();
  if (
    composerRect.width === 0 ||
    composerRect.height === 0 ||
    composerRect.bottom < 0 ||
    composerRect.top > window.innerHeight
  ) {
    anchorHost.style.display = "none";
    return;
  }

  // Anchor horizontally to the right edge of the Reply button (fixed column edge)
  // so typing/deleting multi-line text never shifts the icon horizontally.
  const replySubmitBtn = findReplyButtonForComposer(composer);
  const replyRect = replySubmitBtn?.getBoundingClientRect();

  const rightEdge =
    replyRect && replyRect.width > 0 ? replyRect.right : composerRect.right;

  // Keep icon cleanly aligned on the right of the reply input, just above the Reply button
  const top =
    replyRect && replyRect.width > 0
      ? Math.max(8, Math.min(composerRect.top + 4, replyRect.top - 46))
      : Math.max(8, composerRect.top + 4);
  const left = Math.min(window.innerWidth - 46, rightEdge - 38);

  anchorHost.style.top = `${Math.round(top)}px`;
  anchorHost.style.left = `${Math.round(left)}px`;
  anchorHost.style.display = "block";
}

let rafScheduled = false;

function scheduleAnchorUpdate(): void {
  if (rafScheduled) return;
  rafScheduled = true;
  requestAnimationFrame(() => {
    rafScheduled = false;
    updateComposerAnchorPosition();
  });
}

async function init(): Promise<void> {
  updateComposerAnchorPosition();

  const observer = new MutationObserver(() => {
    scheduleAnchorUpdate();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  document.addEventListener("focusin", (e) => {
    const target = e.target as HTMLElement | null;
    const composer = target?.closest?.<HTMLElement>('[data-testid="tweetTextarea_0"][contenteditable="true"]');
    if (composer) {
      activeComposerEl = composer;
    }
    scheduleAnchorUpdate();
  });

  document.addEventListener("input", scheduleAnchorUpdate, { passive: true });
  document.addEventListener("keyup", scheduleAnchorUpdate, { passive: true });
  window.addEventListener("scroll", scheduleAnchorUpdate, { passive: true });
  window.addEventListener("resize", scheduleAnchorUpdate, { passive: true });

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
