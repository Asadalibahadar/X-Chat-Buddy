import { AIClientError, generateHumanReplies, testProviderConnection } from "../services/ai/client";
import type { RuntimeMessage, RuntimeResponse } from "../types";
import { sanitizePlainText } from "../utils/sanitize";
import {
  addHistoryEntry,
  getActivePost,
  getSettings,
  saveSettings,
  setActivePost,
} from "../utils/storage";

async function handleMessage(message: RuntimeMessage): Promise<RuntimeResponse> {
  try {
    switch (message.type) {
      case "GET_SETTINGS": {
        const settings = await getSettings();
        return { ok: true, data: settings };
      }

      case "SAVE_SETTINGS": {
        const saved = await saveSettings(message.payload);
        return { ok: true, data: saved };
      }

      case "OPEN_OPTIONS": {
        await chrome.runtime.openOptionsPage();
        return { ok: true };
      }

      case "SET_ACTIVE_POST": {
        await setActivePost(message.payload);
        return { ok: true };
      }

      case "GET_ACTIVE_POST": {
        const post = await getActivePost();
        return { ok: true, data: post };
      }

      case "TEST_CONNECTION": {
        const result = await testProviderConnection(message.payload.provider);
        return { ok: true, data: result };
      }

      case "GENERATE_REPLIES": {
        const settings = await getSettings();
        const providerId = message.payload.providerOverride ?? settings.activeProvider;
        const baseConfig = settings.providers[providerId];
        const providerConfig = {
          ...baseConfig,
          model: message.payload.modelOverride?.trim() || baseConfig.model,
        };

        const replies = await generateHumanReplies(
          providerConfig,
          message.payload.post,
          message.payload.customization
        );

        if (settings.enableHistory && replies.length > 0) {
          await addHistoryEntry(
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              createdAt: Date.now(),
              provider: providerConfig.id,
              model: providerConfig.model,
              postSnippet: sanitizePlainText(message.payload.post.text, 140),
              authorHandle: message.payload.post.authorHandle || "",
              tone: message.payload.customization.tone,
              style: message.payload.customization.style,
              replies: replies.map((r) => r.text),
            },
            settings.maxHistoryItems
          );
        }

        return { ok: true, data: replies };
      }

      default:
        return { ok: false, error: "Unsupported message type.", code: "UNKNOWN" };
    }
  } catch (err) {
    if (err instanceof AIClientError) {
      return { ok: false, error: err.message, code: err.code };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unexpected extension error.",
      code: "UNKNOWN",
    };
  }
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  (async () => {
    const response = await handleMessage(message);
    sendResponse(response);
  })();
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "open-reply-generator") return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) return;
    if (tab.url.startsWith("https://x.com/") || tab.url.startsWith("https://twitter.com/")) {
      await chrome.tabs.sendMessage(tab.id, { type: "OPEN_INLINE_GENERATOR" });
    }
  } catch {
    // Tab may not have content script ready
  }
});
