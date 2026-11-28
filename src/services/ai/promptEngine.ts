import { BANNED_AI_PHRASES, LENGTH_PRESETS } from "../../constants/defaults";
import type { PostContext, ReplyCustomization } from "../../types";
import { sanitizePlainText, sanitizeReplyOutput } from "../../utils/sanitize";

export interface BuiltPrompt {
  systemPrompt: string;
  userPrompt: string;
}

function getWordRangeInstruction(customization: ReplyCustomization): string {
  if (customization.lengthPreset === "custom") {
    const count = Math.max(4, Math.min(120, customization.customWordCount || 20));
    const min = Math.max(3, Math.round(count * 0.8));
    const max = Math.round(count * 1.2);
    return `around ${count} words (strictly between ${min} and ${max} words)`;
  }
  const preset = LENGTH_PRESETS.find((p) => p.id === customization.lengthPreset);
  return preset ? `${preset.range}` : "15–30 words";
}

function getEmojiInstruction(customization: ReplyCustomization): string {
  switch (customization.emojiUsage) {
    case "none":
      return "Use ZERO emojis.";
    case "minimal":
      return "Use at most 1 subtle emoji, only if it feels genuinely natural. Prefer none.";
    case "natural":
      return "Use 1–2 emojis only if they fit the casual vibe naturally. Never spam emojis.";
  }
}

export function buildHumanReplyPrompt(
  post: PostContext,
  customization: ReplyCustomization
): BuiltPrompt {
  const variations = Math.max(1, Math.min(5, customization.variations || 3));
  const toneText =
    customization.tone === "Custom" && customization.customTone?.trim()
      ? sanitizePlainText(customization.customTone, 200)
      : customization.tone === "Experienced / First-hand"
        ? "Experienced / First-hand (sound like someone who has personally worked through this in practice—grounded, practical, peer-to-peer insight without bragging or inventing fake stats)"
        : customization.tone;

  const styleText =
    customization.style === "Custom instructions" && customization.customStyleInstructions?.trim()
      ? sanitizePlainText(customization.customStyleInstructions, 400)
      : customization.style;

  const extraStyle =
    customization.style !== "Custom instructions" && customization.customStyleInstructions?.trim()
      ? `\nAdditional style note: ${sanitizePlainText(customization.customStyleInstructions, 300)}`
      : "";

  const personalContext = customization.personalContext?.trim()
    ? `\nUser context/perspective to keep in mind (do not fabricate extra claims beyond this): ${sanitizePlainText(
        customization.personalContext,
        400
      )}`
    : "";

  const systemPrompt = `You write replies to posts on X (Twitter) as a real human user. Your #1 priority is sounding like an actual person scrolling their feed—never like an AI assistant, copywriter, or LinkedIn influencer.

STRICT HUMAN-WRITING RULES:
1. NEVER use generic AI clichés, corporate buzzwords, or filler openings. Specifically avoid phrases like: ${BANNED_AI_PHRASES.slice(0, 16)
    .map((p) => `"${p}"`)
    .join(", ")}.
2. Skip artificial enthusiasm, exaggerated praise, and throat-clearing ("I think that...", "It's worth noting...", "In my opinion..."). Jump straight into the thought.
3. Use natural, everyday vocabulary, contractions (don't, it's, that's, isn't), and conversational rhythm. Slight imperfection or casual phrasing is better than polished essay prose.
4. Vary sentence openings and structure across variations. Do not repeat the same template or cadence.
5. Respond specifically to concrete details, claims, or nuances in the actual post—never produce a generic reaction that could apply to any tweet.
6. Match the requested tone and writing style naturally without sounding forced or caricatured.
7. Do NOT invent personal experiences, credentials, or fake anecdotes on behalf of the user.
8. Never include hashtags unless the user explicitly asked for them. Keep replies under 280 characters.
9. Output ONLY a valid JSON object with a single key "replies" containing an array of exactly ${variations} distinct reply strings. No markdown fences, no commentary.`;

  const postLines: string[] = [];
  if (post.authorHandle || post.authorName) {
    postLines.push(`Author: ${sanitizePlainText(post.authorName, 80)} (${sanitizePlainText(post.authorHandle, 50)})`);
  }
  if (post.isReply && post.replyingTo) {
    postLines.push(`Replying to: ${sanitizePlainText(post.replyingTo, 80)}`);
  }
  postLines.push(`Post text:\n"""\n${sanitizePlainText(post.text, 2000)}\n"""`);

  if (post.quotedPost?.text) {
    postLines.push(
      `Quoted post by ${sanitizePlainText(post.quotedPost.authorHandle || post.quotedPost.authorName, 60)}:\n"""\n${sanitizePlainText(
        post.quotedPost.text,
        1000
      )}\n"""`
    );
  }
  if (post.links.length > 0) {
    postLines.push(`Attached links: ${post.links.slice(0, 3).join(", ")}`);
  }
  if (post.mediaDescriptions.length > 0) {
    postLines.push(`Attached media context: ${post.mediaDescriptions.slice(0, 3).join("; ")}`);
  }

  const userPrompt = `Write ${variations} distinct reply variation(s) to this X post.

${postLines.join("\n\n")}

REPLY REQUIREMENTS:
- Sentiment / Intent: ${toneText}
- Writing Style: ${styleText}${extraStyle}
- Target Length: ${getWordRangeInstruction(customization)}
- Language: ${sanitizePlainText(customization.language || "English", 50)}
- Emoji Usage: ${getEmojiInstruction(customization)}${personalContext}

Return JSON only: {"replies": ["reply 1"${variations > 1 ? ', "reply 2", ...' : ""}]}`;

  return { systemPrompt, userPrompt };
}

export function parseRepliesResponse(rawContent: string, expectedCount: number): string[] {
  const trimmed = rawContent.trim();
  if (!trimmed) return [];

  // 1. Try direct JSON parse or extracting JSON object from markdown/text
  const jsonCandidate = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(jsonCandidate) as { replies?: unknown } | string[];
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === "string")
        .map(sanitizeReplyOutput)
        .filter(Boolean)
        .slice(0, expectedCount);
    }
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.replies)) {
      return parsed.replies
        .filter((item): item is string => typeof item === "string")
        .map(sanitizeReplyOutput)
        .filter(Boolean)
        .slice(0, expectedCount);
    }
  } catch {
    // Try extracting embedded JSON object
    const match = jsonCandidate.match(/\{[\s\S]*"replies"\s*:\s*\[[\s\S]*\]\s*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]) as { replies?: unknown };
        if (Array.isArray(parsed.replies)) {
          return parsed.replies
            .filter((item): item is string => typeof item === "string")
            .map(sanitizeReplyOutput)
            .filter(Boolean)
            .slice(0, expectedCount);
        }
      } catch {
        // Fall through to line parsing
      }
    }
  }

  // 2. Fallback: split numbered list or lines
  const lines = trimmed
    .split(/\n+/)
    .map((line) => sanitizeReplyOutput(line))
    .filter((line) => line.length > 0 && !line.startsWith("{") && !line.startsWith("}"));

  return lines.slice(0, expectedCount);
}
