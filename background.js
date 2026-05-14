chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SIMPLIFY_TEXT") {
    simplifyText(message.text, message.apiKey)
      .then(result => sendResponse({ success: true, simplified: result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === "SIMPLIFY_BATCH") {
    simplifyBatch(message.chunks, message.apiKey)
      .then(result => sendResponse({ success: true, simplified: result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

async function simplifyText(text, apiKey) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `You are a plain English editor. Rewrite the following text using simple, everyday words and short sentences that anyone can understand — including people who don't speak English as their first language or people with limited reading experience.

Rules:
- Replace complex or fancy words with simple common words (e.g. "antithesis" → "opposite", "utilize" → "use", "commence" → "start")
- Break long sentences into shorter ones
- Keep the same meaning — don't remove any important information
- Keep the same general length — don't make it much longer or shorter
- Don't add explanations or commentary, just rewrite the text
- Preserve any proper nouns, names, and technical terms that have no simpler equivalent
- Output ONLY the rewritten text, nothing else

Text to simplify:
${text}`
        }
      ]
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || "API error");
  }

  const data = await response.json();
  return data.content[0].text;
}

async function simplifyBatch(chunks, apiKey) {
  const joined = chunks.map((c, i) => `[${i}]: ${c}`).join("\n\n");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: `You are a plain English editor. Rewrite each numbered chunk of text using simple, everyday words and short sentences.

Rules:
- Replace complex or fancy words with simple common words
- Break long sentences into shorter ones
- Keep the same meaning — don't remove any important information
- Don't add explanations or commentary
- Preserve proper nouns, names, and technical terms with no simpler equivalent
- Output ONLY the rewritten chunks in the same numbered format [0]:, [1]:, etc.

Chunks:
${joined}`
        }
      ]
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || "API error");
  }

  const data = await response.json();
  const raw = data.content[0].text;

  // Parse the numbered chunks back into an array
  const result = [];
  const lines = raw.split("\n");
  let current = null;
  let currentLines = [];

  for (const line of lines) {
    const match = line.match(/^\[(\d+)\]:\s*(.*)/);
    if (match) {
      if (current !== null) result[current] = currentLines.join(" ").trim();
      current = parseInt(match[1]);
      currentLines = match[2] ? [match[2]] : [];
    } else if (current !== null && line.trim()) {
      currentLines.push(line.trim());
    }
  }
  if (current !== null) result[current] = currentLines.join(" ").trim();

  return result;
}
