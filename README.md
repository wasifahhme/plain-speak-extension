# PlainSpeak — Simplify Any Webpage

> Rewrites complex text on any website into plain, easy-to-understand English — instantly.

Ever read something like *"hot is therefore the antithesis of cold"* when it just means *"hot is the opposite of cold"*? PlainSpeak fixes that. It reads every paragraph on a page and rewrites it using simple, everyday words — same meaning, easier to read.

Works on Wikipedia, news articles, legal documents, academic papers, or any webpage with dense text.

---

## How it looks

The extension highlights simplified text in green so you always know what changed. Hit the button again to restore the original anytime.

---

## Install (takes 2 minutes)

Chrome doesn't require a Web Store listing to install extensions — you can load them directly.

**Step 1 — Download**

Click the green **Code** button above → **Download ZIP** → unzip the folder on your computer.

**Step 2 — Open Chrome extensions**

Go to `chrome://extensions` in your browser address bar.

**Step 3 — Enable Developer Mode**

Toggle **Developer mode** on (top right corner of the extensions page).

**Step 4 — Load the extension**

Click **Load unpacked** → select the `plain-english-extension` folder you unzipped.

That's it. You'll see the PlainSpeak icon appear in your Chrome toolbar.

---

## Get an API key (free)

PlainSpeak uses Claude AI (by Anthropic) to simplify text. You need a free API key:

1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Sign up for a free account
3. Go to **API Keys** → create a new key
4. Copy it — it starts with `sk-ant-...`

Anthropic gives new accounts free credits to get started. A typical Wikipedia article costs less than $0.01 to simplify.

**Paste your key into the extension popup** the first time you use it. It's saved locally on your computer — never sent anywhere except Anthropic's API directly.

---

## Usage

1. Navigate to any webpage with text you want to simplify
2. Click the **P** icon in your Chrome toolbar
3. Paste your API key if it's your first time
4. Click **Simplify this page**
5. Watch the text rewrite in real time (green = simplified)
6. Click **Restore original** to go back anytime

---

## Privacy

- Your API key is stored locally in Chrome's storage on your device only
- Page text is sent to Anthropic's API for simplification — see [Anthropic's privacy policy](https://www.anthropic.com/privacy)
- No data is collected by this extension or sent anywhere else

---

## Tech stack

- Chrome Extension Manifest V3
- Vanilla JS (no build step needed)
- Claude Haiku via Anthropic API

---

## Contributing

PRs welcome. Some ideas for improvements:

- Right-click to simplify just selected text
- Adjustable reading level (ELI5, middle school, plain English)
- Support for Firefox / Edge
- Highlight toggle to show/hide the green markers

---

## License

MIT — free to use, modify, and share.



## New in v2.0

### Inline Selection Toggle
Highlight any word, sentence, or paragraph on a simplified page and a small popup appears near your cursor with three options. If the selected text has a simplified version, you'll see a toggle button — "↺ Original" to flip back, or "✦ Simplified" to flip forward. Toggled-back text turns amber so you can visually tell it apart from the green simplified text. Selecting the entire page (Ctrl+A / Cmd+A) suppresses the popup since the full restore button in the extension already handles that.

### Clipboard
The extension popup now has two tabs — Simplify and Clipboard. Highlight any text on any page, click Save in the inline popup, and it gets stored inside the extension. Each saved item shows the simplified text and the original side by side, a clickable source URL so you know where it came from, and a timestamp. You can copy, share, or delete individual items. Everything persists across sessions and is capped at 50 entries.

### Share
Available both from the inline popup and from saved items in the Clipboard tab. Clicking Share copies a ready-to-paste text block to your clipboard — the simplified version up top, the original underneath, the source URL, and a PlainSpeak watermark so whoever receives it knows how it was simplified.

Example of what gets copied:

✦ Simplified by PlainSpeak

"Hot is the opposite of cold."

Original: "Hot is therefore the antithesis of cold."

Source: https://en.wikipedia.org/wiki/...

Get PlainSpeak → github.com/wasifahhme/plainspeak-extension
