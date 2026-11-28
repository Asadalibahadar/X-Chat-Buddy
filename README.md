# X Chat Buddy — AI Reply Generator for X (Twitter)

A modern **Manifest V3** Chrome extension that generates natural, human-sounding replies to posts on X (Twitter) using your own AI API key.

## One-Click Download (Ready-to-Load Extension ZIP)

**[Download X Chat Buddy Extension (.zip)](https://github.com/Asadalibahadar/X-Chat-Buddy/raw/main/x-chat-buddy-extension.zip)**

> Unzip the downloaded file, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the unzipped folder.

---

## Features

- **In-Composer Floating Icon**: A discreet `#8b80f9` **X Chat Buddy** icon anchored on the right side of X's active reply input (`Post your reply`)—click it to auto-generate **3 reply variations** based on your saved preferences.
- **One-Click Insert (Never Auto-Posts)**: Edit, copy, regenerate, or insert any reply directly into X's reply composer. You always review and submit manually.
- **Human-Writing Engine**: Avoids generic AI clichés and corporate filler; writes concise, conversational replies tailored to the actual post, quoted post, links, and media context.
- **Full Reply Customization**:
  - **Tones**: Positive, Negative, Neutral, Supportive, Critical, Funny / Humorous, Agreeing, Disagreeing, Thought-provoking, **Experienced / First-hand**, Professional, or Custom.
  - **Writing Styles**: Casual & conversational, Friendly, Professional, Witty, Direct, Sarcastic, Intellectual, or Custom instructions.
  - **Controls**: Short / Medium / Long / Custom word count, Language, Emoji usage (None / Minimal / Natural), 1–5 variations, Favorite Style Presets, and local Generation History.
- **Zero-Config API Setup (Supports Free Providers)**:
  - Paste any API key—the extension **auto-detects the provider** and **automatically picks the best working model** (with live `/models` discovery and fallback):
    - **Google Gemini** (Free tier via [Google AI Studio](https://aistudio.google.com/apikey))
    - **Groq** (Free tier via [Groq Console](https://console.groq.com/keys))
    - **OpenRouter** (Free `:free` models via [OpenRouter Keys](https://openrouter.ai/keys))
    - **Hugging Face** (Free Inference via [HF Tokens](https://huggingface.co/settings/tokens))
    - **OpenAI** (requires API billing credits)
    - **Anthropic Claude**
    - **Custom OpenAI-Compatible** endpoints (Ollama, LM Studio, Together, etc.)
- **Privacy First**: API keys are stored strictly in local `chrome.storage.local`. Post content is only sent to your chosen AI provider when you click Generate.

---

## Quick Start

1. **Install**: Download [x-chat-buddy-extension.zip](https://github.com/Asadalibahadar/X-Chat-Buddy/raw/main/x-chat-buddy-extension.zip), unzip it, and load it in `chrome://extensions` with **Developer mode** enabled.
2. **Add an API Key**: Click the **X Chat Buddy** icon → **Settings** → paste your API key (e.g., a free Gemini or Groq key) → click **Test Connection** → **Save Settings**.
3. **Reply on X**: Open any post on `x.com`, click **Reply**, click the **X Chat Buddy** icon on the right side of the reply box, and click **Insert** on your favorite variation.

---

## Development

```bash
# Install dependencies
npm install

# Run unit tests
npm test

# Build extension into dist/
npm run build

# Build and package x-chat-buddy-extension.zip
npm run package
```

### Project Structure

```text
├── public/
│   ├── manifest.json          # MV3 manifest for dist/
│   └── icons/                 # Extension icons (16, 48, 128)
├── src/
│   ├── background/            # MV3 service worker (AI requests & storage)
│   ├── content/               # X post extractor, DraftJS composer & floating UI
│   ├── services/ai/           # Human-Writing Engine, provider adapters & client
│   ├── popup/                 # Extension popup UI
│   ├── options/               # Dedicated Settings page
│   ├── components/            # Shared React UI components
│   ├── constants/             # Provider catalog, tones, styles, defaults
│   └── utils/                 # Storage, messaging & sanitization helpers
├── popup.html
├── options.html
└── vite.*.config.ts
```

---

## Credits

Created by **[Asad Ali Bahadar](https://www.instagram.com/asadalibahadar)**
