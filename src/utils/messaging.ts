import type { RuntimeMessage, RuntimeResponse } from "../types";

export async function sendRuntimeMessage<T = unknown>(
  message: RuntimeMessage
): Promise<RuntimeResponse<T>> {
  try {
    const response = (await chrome.runtime.sendMessage(message)) as
      | RuntimeResponse<T>
      | undefined;
    if (!response) {
      return {
        ok: false,
        error: "No response from extension background service.",
        code: "UNKNOWN",
      };
    }
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to communicate with extension.";
    return {
      ok: false,
      error: msg,
      code: "UNKNOWN",
    };
  }
}

export async function sendTabMessage<T = unknown>(
  tabId: number,
  message: RuntimeMessage
): Promise<RuntimeResponse<T>> {
  try {
    const response = (await chrome.tabs.sendMessage(tabId, message)) as
      | RuntimeResponse<T>
      | undefined;
    if (!response) {
      return {
        ok: false,
        error: "Could not reach X page. Try refreshing the tab.",
        code: "UNKNOWN",
      };
    }
    return response;
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Could not connect to X tab. Make sure you are on x.com and refresh if needed.";
    return {
      ok: false,
      error: msg,
      code: "UNKNOWN",
    };
  }
}
