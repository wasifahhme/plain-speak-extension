let simplified = false;
let originalTexts = new Map();
let isProcessing = false;

const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "IFRAME", "OBJECT", "EMBED",
  "INPUT", "TEXTAREA", "SELECT", "BUTTON", "CODE", "PRE",
  "MATH", "SVG", "HEAD", "META", "LINK"
]);

const MIN_WORDS = 5;

function getTextNodes(root) {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest("script, style, noscript, code, pre")) return NodeFilter.FILTER_REJECT;
        if (parent.dataset.plainspeakId) return NodeFilter.FILTER_ACCEPT;
        const text = node.textContent.trim();
        if (!text || text.split(/\s+/).length < MIN_WORDS) return NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const nodes = [];
  let node;
  while ((node = walker.nextNode())) nodes.push(node);
  return nodes;
}

function wrapNode(node) {
  const span = document.createElement("span");
  span.dataset.plainspeakId = crypto.randomUUID();
  span.classList.add("plainspeak-original");
  span.textContent = node.textContent;
  node.parentNode.replaceChild(span, node);
  return span;
}

function showLoadingState(spans) {
  spans.forEach(span => {
    span.classList.add("plainspeak-loading");
  });
}

function applySimplified(spans, simplified) {
  spans.forEach((span, i) => {
    if (simplified[i]) {
      span.textContent = simplified[i];
      span.classList.remove("plainspeak-loading");
      span.classList.add("plainspeak-done");
    } else {
      span.classList.remove("plainspeak-loading");
    }
  });
}

function restoreOriginal() {
  document.querySelectorAll("[data-plainspeak-id]").forEach(span => {
    const original = originalTexts.get(span.dataset.plainspeakId);
    if (original !== undefined) {
      span.textContent = original;
      span.classList.remove("plainspeak-done", "plainspeak-loading");
      span.classList.add("plainspeak-original");
    }
  });
  simplified = false;
}

async function simplifyPage(apiKey, onProgress) {
  if (isProcessing) return;
  isProcessing = true;

  const textNodes = getTextNodes(document.body);
  const spans = textNodes.map(node => {
    const span = wrapNode(node);
    originalTexts.set(span.dataset.plainspeakId, span.textContent);
    return span;
  });

  const BATCH_SIZE = 8;
  let processed = 0;

  showLoadingState(spans);

  for (let i = 0; i < spans.length; i += BATCH_SIZE) {
    const batch = spans.slice(i, i + BATCH_SIZE);
    const texts = batch.map(s => s.textContent.trim());

    try {
      const response = await chrome.runtime.sendMessage({
        type: "SIMPLIFY_BATCH",
        chunks: texts,
        apiKey
      });

      if (response.success) {
        applySimplified(batch, response.simplified);
      } else {
        batch.forEach(s => s.classList.remove("plainspeak-loading"));
        throw new Error(response.error);
      }
    } catch (err) {
      batch.forEach(s => s.classList.remove("plainspeak-loading"));
      isProcessing = false;
      throw err;
    }

    processed += batch.length;
    onProgress(Math.round((processed / spans.length) * 100));

    await new Promise(r => setTimeout(r, 100));
  }

  simplified = true;
  isProcessing = false;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SIMPLIFY_PAGE") {
    if (simplified) {
      restoreOriginal();
      sendResponse({ status: "restored" });
      return;
    }

    simplifyPage(message.apiKey, (progress) => {
      chrome.runtime.sendMessage({ type: "PROGRESS_UPDATE", progress }).catch(() => {});
    })
      .then(() => sendResponse({ status: "done" }))
      .catch(err => sendResponse({ status: "error", error: err.message }));

    return true;
  }

  if (message.type === "GET_STATUS") {
    sendResponse({ simplified, isProcessing });
  }
});
