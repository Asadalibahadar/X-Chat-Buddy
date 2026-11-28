/**
 * Safely inserts generated reply text into X's DraftJS / contenteditable reply composer.
 * Never clicks Post/Reply automatically — user always reviews and submits manually.
 */

function findComposerInput(): HTMLElement | null {
  const dialogComposer = document.querySelector<HTMLElement>(
    '[role="dialog"] [data-testid="tweetTextarea_0"][contenteditable="true"], [role="dialog"] div[role="textbox"][contenteditable="true"]'
  );
  if (dialogComposer) return dialogComposer;

  return document.querySelector<HTMLElement>(
    '[data-testid="tweetTextarea_0"][contenteditable="true"], div[role="textbox"][contenteditable="true"]'
  );
}

async function waitForComposer(timeoutMs = 1800): Promise<HTMLElement | null> {
  const existing = findComposerInput();
  if (existing) return existing;

  return new Promise((resolve) => {
    const start = Date.now();
    const observer = new MutationObserver(() => {
      const el = findComposerInput();
      if (el) {
        observer.disconnect();
        resolve(el);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    const interval = setInterval(() => {
      const el = findComposerInput();
      if (el) {
        clearInterval(interval);
        observer.disconnect();
        resolve(el);
      } else if (Date.now() - start >= timeoutMs) {
        clearInterval(interval);
        observer.disconnect();
        resolve(null);
      }
    }, 80);
  });
}

function findTargetArticle(postId?: string): HTMLElement | null {
  const articles = Array.from(document.querySelectorAll<HTMLElement>('article[data-testid="tweet"]'));
  if (postId) {
    const match = articles.find((a) => a.querySelector(`a[href*="/status/${postId}"]`));
    if (match) return match;
  }
  return articles[0] ?? null;
}

function selectAllInEditor(editor: HTMLElement): void {
  editor.focus();
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(editor);
  selection.removeAllRanges();
  selection.addRange(range);
}

function writeTextToDraftJs(editor: HTMLElement, text: string): boolean {
  selectAllInEditor(editor);

  // Use a single DraftJS-compatible paste event.
  // When DraftJS handles paste, it calls preventDefault() so dispatchEvent returns false.
  try {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", text);
    const pasteEvent = new ClipboardEvent("paste", {
      clipboardData: dataTransfer,
      bubbles: true,
      cancelable: true,
    });
    const notCanceled = editor.dispatchEvent(pasteEvent);
    if (!notCanceled) {
      return true;
    }
  } catch {
    // Fall through to execCommand only if ClipboardEvent failed to construct/dispatch
  }

  // Fallback for non-DraftJS editors: single execCommand insertText (never mutate textContent directly)
  try {
    selectAllInEditor(editor);
    return document.execCommand("insertText", false, text);
  } catch {
    return false;
  }
}

export async function insertReplyIntoXComposer(
  text: string,
  postId?: string,
  explicitArticle?: HTMLElement | null,
  explicitComposer?: HTMLElement | null
): Promise<{ ok: boolean; error?: string }> {
  let composer = explicitComposer?.isConnected ? explicitComposer : findComposerInput();

  if (!composer) {
    const article = explicitArticle ?? findTargetArticle(postId);
    const replyBtn = article?.querySelector<HTMLElement>('[data-testid="reply"]');
    if (replyBtn) {
      replyBtn.click();
      composer = await waitForComposer();
    }
  }

  if (!composer) {
    return {
      ok: false,
      error: "Could not find X's reply box. Click Reply on a post first, or use Copy.",
    };
  }

  const inserted = writeTextToDraftJs(composer, text);
  if (!inserted) {
    return {
      ok: false,
      error: "Failed to insert text into X's reply box. Please use Copy instead.",
    };
  }

  return { ok: true };
}
