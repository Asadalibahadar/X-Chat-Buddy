import { describe, expect, it } from "vitest";
import { DEFAULT_CUSTOMIZATION, detectProviderFromKey } from "../../../constants/defaults";
import { countWords, getXRemainingChars, sanitizeReplyOutput } from "../../../utils/sanitize";
import { buildHumanReplyPrompt, parseRepliesResponse } from "../promptEngine";

describe("Human-Writing Engine (promptEngine)", () => {
  it("builds a prompt with strict human-writing rules and post context", () => {
    const { systemPrompt, userPrompt } = buildHumanReplyPrompt(
      {
        authorName: "Ada",
        authorHandle: "@ada_dev",
        text: "Just shipped our SQLite migration in 40ms p99.",
        quotedPost: {
          authorName: "Bob",
          authorHandle: "@bob",
          text: "Local-first is underrated.",
        },
        links: ["https://example.com/bench"],
        mediaDescriptions: ["Image: latency chart"],
      },
      {
        ...DEFAULT_CUSTOMIZATION,
        tone: "Supportive",
        style: "Casual and conversational",
        variations: 3,
      }
    );

    expect(systemPrompt).toContain("NEVER use generic AI clichés");
    expect(systemPrompt).toContain("great insights");
    expect(userPrompt).toContain("@ada_dev");
    expect(userPrompt).toContain("40ms p99");
    expect(userPrompt).toContain("Local-first is underrated.");
    expect(userPrompt).toContain("Supportive");
    expect(userPrompt).toContain("Write 3 distinct reply variation(s)");
  });

  it("parses JSON replies and strips markdown/quotes", () => {
    const raw = '```json\n{"replies": ["\\"Nice p99! Did you use WAL mode?\\"", "40ms is wild for a migration."]}\n```';
    const parsed = parseRepliesResponse(raw, 3);
    expect(parsed).toEqual([
      "Nice p99! Did you use WAL mode?",
      "40ms is wild for a migration.",
    ]);
  });

  it("falls back to line-based parsing if model returns numbered lines", () => {
    const raw = "1. Solid numbers on that migration.\n2. Curious how WAL handled concurrent writes.";
    const parsed = parseRepliesResponse(raw, 2);
    expect(parsed).toEqual([
      "Solid numbers on that migration.",
      "Curious how WAL handled concurrent writes.",
    ]);
  });
});

describe("sanitize utilities", () => {
  it("counts words and remaining X characters accurately", () => {
    expect(countWords("hello world")).toBe(2);
    expect(countWords("   ")).toBe(0);
    expect(getXRemainingChars("abc")).toBe(277);
  });

  it("strips control characters and wrapping quotes", () => {
    expect(sanitizeReplyOutput('  "Sounds good to me"\u0000  ')).toBe("Sounds good to me");
  });
});

describe("provider auto-detection", () => {
  it("detects free and paid AI providers from API key prefixes", () => {
    expect(detectProviderFromKey("AIzaSyTestKey")).toBe("gemini");
    expect(detectProviderFromKey("gsk_test123")).toBe("groq");
    expect(detectProviderFromKey("sk-or-v1-abc")).toBe("openrouter");
    expect(detectProviderFromKey("hf_abc123")).toBe("huggingface");
    expect(detectProviderFromKey("sk-ant-api03-xyz")).toBe("anthropic");
    expect(detectProviderFromKey("sk-proj-xyz")).toBe("openai");
    expect(detectProviderFromKey("unknown_key")).toBeNull();
  });
});
