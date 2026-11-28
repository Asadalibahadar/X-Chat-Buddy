/**
 * Utilities for input validation, output sanitization, and word/character counting.
 */

export function sanitizePlainText(input: string, maxLength = 4000): string {
  if (typeof input !== "string") return "";
  // Strip control characters except newlines and tabs, normalize whitespace
  const cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function sanitizeReplyOutput(raw: string): string {
  let text = sanitizePlainText(raw, 1000);
  // Strip surrounding quotation marks if the model wrapped the reply in quotes
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("'") && text.endsWith("'")) ||
    (text.startsWith("“") && text.endsWith("”"))
  ) {
    text = text.slice(1, -1).trim();
  }
  // Strip leading numbering/bullets like "1. ", "- ", "* "
  text = text.replace(/^(?:\d+[.)]\s*|[-*•]\s+)/, "").trim();
  // Strip markdown bold/italic wrappers if any leaked
  text = text.replace(/\*\*(.*?)\*\*/g, "$1");
  return text;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function getXRemainingChars(text: string): number {
  return 280 - text.length;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function maskApiKey(key: string): string {
  if (!key) return "";
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function normalizeApiKey(raw: string): string {
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(key)) {
    key = key.replace(/^bearer\s+/i, "").trim();
  }
  return key.replace(/\s+/g, "");
}
