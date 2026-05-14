# PlainSpeak — Simplify Any Webpage

> Rewrites complex text on any website into plain, easy-to-understand English — instantly.

Ever read something like *"hot is therefore the antithesis of cold"* when it just means *"hot is the opposite of cold"*? PlainSpeak fixes that. It reads every paragraph on a page and rewrites it using simple, everyday words — same meaning, easier to read.

Works on Wikipedia, news articles, legal documents, academic papers, or any webpage with dense text.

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

Paste your key into the extension popup the first time you use it. It's saved locally on your computer — never sent anywhere except Anthropic's API directly.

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

## Contributing

PRs welcome. Some ideas for improvements:

- Right-click to simplify just selected text
- Adjustable reading level (ELI5, middle school, plain English)
- Support for Firefox and Edge
- Highlight toggle to show or hide the green markers

---

## License

MIT — free to use, modify, and share.