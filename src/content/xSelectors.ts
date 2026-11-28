import type { PostContext } from "../types";
import { sanitizePlainText } from "../utils/sanitize";

function extractTextWithEmojis(element: Element | null): string {
  if (!element) return "";
  const parts: string[] = [];
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );

  let node: Node | null = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? "");
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.tagName === "IMG" && el.getAttribute("alt")) {
        parts.push(el.getAttribute("alt") ?? "");
      } else if (el.tagName === "BR") {
        parts.push("\n");
      }
    }
    node = walker.nextNode();
  }

  return parts.join("").replace(/\n{3,}/g, "\n\n").trim();
}

function extractPostId(article: HTMLElement): string | undefined {
  const statusLinks = article.querySelectorAll<HTMLAnchorElement>('a[href*="/status/"]');
  for (const link of statusLinks) {
    const match = link.getAttribute("href")?.match(/\/status\/(\d+)/);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

function extractAuthor(article: HTMLElement): { authorName: string; authorHandle: string } {
  const userNameBlock = article.querySelector('[data-testid="User-Name"]');
  if (!userNameBlock) return { authorName: "", authorHandle: "" };

  const spans = Array.from(userNameBlock.querySelectorAll("span"));
  let authorHandle = "";
  let authorName = "";

  for (const span of spans) {
    const text = span.textContent?.trim() ?? "";
    if (!text) continue;
    if (text.startsWith("@") && !authorHandle) {
      authorHandle = text;
    } else if (!authorName && !text.startsWith("@") && text !== "·") {
      authorName = text;
    }
  }

  return {
    authorName: sanitizePlainText(authorName, 80),
    authorHandle: sanitizePlainText(authorHandle, 50),
  };
}

export function extractPostContext(article: HTMLElement): PostContext {
  const postId = extractPostId(article);
  const { authorName, authorHandle } = extractAuthor(article);

  const tweetTextNodes = Array.from(article.querySelectorAll('[data-testid="tweetText"]'));
  const mainText = extractTextWithEmojis(tweetTextNodes[0] ?? null);

  let quotedPost: PostContext["quotedPost"];
  if (tweetTextNodes.length > 1) {
    const quotedTextEl = tweetTextNodes[1];
    const quoteContainer = quotedTextEl.closest('[role="link"]') ?? quotedTextEl.parentElement;
    const quoteUser = quoteContainer?.querySelector('[data-testid="User-Name"]');
    let qName = "";
    let qHandle = "";
    if (quoteUser) {
      const spans = Array.from(quoteUser.querySelectorAll("span"));
      for (const s of spans) {
        const t = s.textContent?.trim() ?? "";
        if (t.startsWith("@") && !qHandle) qHandle = t;
        else if (!qName && t && !t.startsWith("@") && t !== "·") qName = t;
      }
    }
    const qText = extractTextWithEmojis(quotedTextEl);
    if (qText) {
      quotedPost = {
        authorName: sanitizePlainText(qName, 80),
        authorHandle: sanitizePlainText(qHandle, 50),
        text: sanitizePlainText(qText, 1000),
      };
    }
  }

  const links: string[] = [];
  const cardLinks = article.querySelectorAll<HTMLAnchorElement>(
    '[data-testid="card.wrapper"] a[href], [data-testid="tweetText"] a[href^="http"]'
  );
  for (const a of cardLinks) {
    const href = a.href || a.getAttribute("href") || "";
    const label = a.textContent?.trim() || href;
    if (href && !links.includes(label)) {
      links.push(sanitizePlainText(label, 140));
    }
  }

  const mediaDescriptions: string[] = [];
  const photos = article.querySelectorAll<HTMLImageElement>('[data-testid="tweetPhoto"] img[alt]');
  for (const img of photos) {
    const alt = img.getAttribute("alt")?.trim();
    if (alt && alt.toLowerCase() !== "image") {
      mediaDescriptions.push(`Image: ${sanitizePlainText(alt, 200)}`);
    } else {
      mediaDescriptions.push("Image attached");
    }
  }
  if (article.querySelector('[data-testid="videoPlayer"]')) {
    mediaDescriptions.push("Video attached");
  }

  const timeEl = article.querySelector("time");
  const timestamp = timeEl?.getAttribute("datetime") ?? undefined;

  let isReply = false;
  let replyingTo = "";
  const replyBanner = Array.from(article.querySelectorAll("div")).find((div) =>
    div.textContent?.trim().startsWith("Replying to ")
  );
  if (replyBanner) {
    isReply = true;
    replyingTo = sanitizePlainText(
      replyBanner.textContent?.replace(/^Replying to\s*/i, "") ?? "",
      100
    );
  }

  return {
    postId,
    authorName,
    authorHandle,
    text: sanitizePlainText(mainText, 2000),
    timestamp,
    quotedPost,
    links: links.slice(0, 3),
    mediaDescriptions: mediaDescriptions.slice(0, 3),
    isReply,
    replyingTo: replyingTo || undefined,
    sourceUrl: window.location.href,
  };
}

export function findPrimaryPostOnScreen(): HTMLElement | null {
  const articles = Array.from(document.querySelectorAll<HTMLElement>('article[data-testid="tweet"]'));
  if (articles.length === 0) return null;

  // Prefer focused article or article containing activeElement
  const active = document.activeElement as HTMLElement | null;
  if (active) {
    const closest = active.closest<HTMLElement>('article[data-testid="tweet"]');
    if (closest) return closest;
  }

  // On status detail page, pick the main focal tweet (usually first or one matching URL status id)
  const urlMatch = window.location.pathname.match(/\/status\/(\d+)/);
  if (urlMatch?.[1]) {
    const matching = articles.find((a) => extractPostId(a) === urlMatch[1]);
    if (matching) return matching;
  }

  // Otherwise pick the first visible tweet in viewport
  const viewportMid = window.innerHeight * 0.35;
  let best: HTMLElement = articles[0];
  let bestDist = Infinity;

  for (const article of articles) {
    const rect = article.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
    const dist = Math.abs(rect.top - viewportMid);
    if (dist < bestDist) {
      bestDist = dist;
      best = article;
    }
  }

  return best;
}

export function findPostForComposer(composerEl: HTMLElement): HTMLElement | null {
  const dialog = composerEl.closest<HTMLElement>('[role="dialog"]');
  if (dialog) {
    const tweetInDialog = dialog.querySelector<HTMLElement>('article[data-testid="tweet"]');
    if (tweetInDialog) return tweetInDialog;
  }
  return findPrimaryPostOnScreen();
}
