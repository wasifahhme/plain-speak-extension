let simplified = false;
let originalTexts = new Map();
let simplifiedTexts = new Map();
let isProcessing = false;
let selectionPopup = null;

const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "IFRAME", "OBJECT", "EMBED",
  "INPUT", "TEXTAREA", "SELECT", "BUTTON", "CODE", "PRE",
  "MATH", "SVG", "HEAD", "META", "LINK"
]);

const MIN_WORDS = 5;

// ─── DOM WALKER ───────────────────────────────────────────────────────────────

function getTextNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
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
  });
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

// ─── FULL PAGE SIMPLIFY / RESTORE ────────────────────────────────────────────

function showLoadingState(spans) {
  spans.forEach(span => span.classList.add("plainspeak-loading"));
}

function applySimplified(spans, results) {
  spans.forEach((span, i) => {
    if (results[i]) {
      simplifiedTexts.set(span.dataset.plainspeakId, results[i]);
      span.textContent = results[i];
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
      span.classList.remove("plainspeak-done", "plainspeak-loading", "plainspeak-toggled-original");
      span.classList.add("plainspeak-original");
      span.dataset.toggleState = "";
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

// ─── FEATURE 1: INLINE SELECTION TOGGLE ──────────────────────────────────────

function isSelectAll(selection) {
  if (!selection || selection.isCollapsed) return false;
  const text = selection.toString().trim();
  const bodyText = document.body.innerText.trim();
  return text.length >= bodyText.length * 0.9;
}

function getSelectedSpans(selection) {
  if (!selection || selection.isCollapsed) return [];
  const range = selection.getRangeAt(0);
  const spans = [];
  document.querySelectorAll("[data-plainspeak-id]").forEach(span => {
    if (range.intersectsNode(span)) spans.push(span);
  });
  return spans;
}

function removeSelectionPopup() {
  if (selectionPopup) {
    selectionPopup.remove();
    selectionPopup = null;
  }
}

function createSelectionPopup(x, y, spans, selectedText) {
  removeSelectionPopup();

  const popup = document.createElement("div");
  popup.className = "plainspeak-selection-popup";
  popup.dataset.plainspeakUi = "true";

  const showingSimplified = spans.length > 0 &&
    spans.every(s => s.classList.contains("plainspeak-done") && s.dataset.toggleState !== "original");

  const hasSimplifiedVersion = spans.some(s => simplifiedTexts.has(s.dataset.plainspeakId));

  popup.innerHTML = `
    <div class="ps-popup-inner">
      ${hasSimplifiedVersion ? `
        <button class="ps-btn ps-toggle" data-action="toggle">
          ${showingSimplified ? "↺ Original" : "✦ Simplified"}
        </button>
        <div class="ps-divider"></div>
      ` : ""}
      <button class="ps-btn ps-clip" data-action="clip">⊕ Save</button>
      <div class="ps-divider"></div>
      <button class="ps-btn ps-share" data-action="share">↗ Share</button>
    </div>
  `;

  popup.style.cssText = `position:fixed;z-index:2147483647;left:${x}px;top:${y - 52}px;`;
  document.body.appendChild(popup);
  selectionPopup = popup;

  // Keep it on screen
  requestAnimationFrame(() => {
    const rect = popup.getBoundingClientRect();
    if (rect.right > window.innerWidth - 10) {
      popup.style.left = (window.innerWidth - rect.width - 10) + "px";
    }
    if (rect.top < 10) {
      popup.style.top = (y + 20) + "px";
    }
  });

  popup.querySelector("[data-action='toggle']")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleSpans(spans, showingSimplified);
    removeSelectionPopup();
    window.getSelection()?.removeAllRanges();
  });

  popup.querySelector("[data-action='clip']").addEventListener("click", (e) => {
    e.stopPropagation();
    saveToClipboard(spans, selectedText);
    removeSelectionPopup();
    window.getSelection()?.removeAllRanges();
  });

  popup.querySelector("[data-action='share']").addEventListener("click", (e) => {
    e.stopPropagation();
    shareSelection(spans, selectedText);
    removeSelectionPopup();
    window.getSelection()?.removeAllRanges();
  });
}

function toggleSpans(spans, currentlySimplified) {
  spans.forEach(span => {
    const id = span.dataset.plainspeakId;
    if (currentlySimplified) {
      const orig = originalTexts.get(id);
      if (orig) {
        span.textContent = orig;
        span.dataset.toggleState = "original";
        span.classList.add("plainspeak-toggled-original");
        span.classList.remove("plainspeak-done");
      }
    } else {
      const simp = simplifiedTexts.get(id);
      if (simp) {
        span.textContent = simp;
        span.dataset.toggleState = "simplified";
        span.classList.remove("plainspeak-toggled-original");
        span.classList.add("plainspeak-done");
      }
    }
  });
}

// ─── FEATURE 2: CLIPBOARD ────────────────────────────────────────────────────

function saveToClipboard(spans, selectedText) {
  let originalText = "";
  let simplifiedText = "";

  if (spans.length > 0) {
    originalText = spans.map(s => originalTexts.get(s.dataset.plainspeakId) || s.textContent).join(" ").trim();
    simplifiedText = spans.map(s => simplifiedTexts.get(s.dataset.plainspeakId) || "").filter(Boolean).join(" ").trim();
  } else {
    originalText = selectedText;
  }

  const entry = {
    id: crypto.randomUUID(),
    originalText,
    simplifiedText: simplifiedText || null,
    url: window.location.href,
    pageTitle: document.title,
    timestamp: Date.now()
  };

  chrome.storage.local.get(["clipboardEntries"], ({ clipboardEntries }) => {
    const entries = clipboardEntries || [];
    entries.unshift(entry);
    chrome.storage.local.set({ clipboardEntries: entries.slice(0, 50) });
  });

  showToast("Saved to PlainSpeak clipboard");
}

// ─── FEATURE 3: SHARE ────────────────────────────────────────────────────────

function shareSelection(spans, selectedText) {
  let originalText = "";
  let simplifiedText = "";

  if (spans.length > 0) {
    originalText = spans.map(s => originalTexts.get(s.dataset.plainspeakId) || s.textContent).join(" ").trim();
    simplifiedText = spans.map(s => simplifiedTexts.get(s.dataset.plainspeakId) || "").filter(Boolean).join(" ").trim();
  } else {
    originalText = selectedText;
  }

  const truncatedOriginal = originalText.length > 160 ? originalText.slice(0, 160) + "…" : originalText;

  let shareText = "";
  if (simplifiedText) {
    shareText = `✦ Simplified by PlainSpeak\n\n"${simplifiedText}"\n\nOriginal: "${truncatedOriginal}"\n\nSource: ${window.location.href}\n\nGet PlainSpeak → github.com/YOUR_USERNAME/plainspeak-extension`;
  } else {
    shareText = `✦ Via PlainSpeak\n\n"${originalText}"\n\nSource: ${window.location.href}\n\nGet PlainSpeak → github.com/wasifahhme/plainspeak-extension`;
  }

  navigator.clipboard.writeText(shareText).then(() => {
    showToast("Copied — ready to share!");
  }).catch(() => {
    showToast("Couldn't copy. Try again.");
  });
}

// ─── TOAST ────────────────────────────────────────────────────────────────────

function showToast(message) {
  document.querySelector(".plainspeak-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "plainspeak-toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add("plainspeak-toast-show"), 10);
  setTimeout(() => {
    toast.classList.remove("plainspeak-toast-show");
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// ─── SELECTION LISTENER ───────────────────────────────────────────────────────

document.addEventListener("mouseup", (e) => {
  if (e.target.closest("[data-plainspeak-ui]")) return;

  setTimeout(() => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) {
      removeSelectionPopup();
      return;
    }
    if (isSelectAll(selection)) {
      removeSelectionPopup();
      return;
    }

    const selectedText = selection.toString().trim();
    const spans = getSelectedSpans(selection);
    createSelectionPopup(e.clientX, e.clientY, spans, selectedText);
  }, 10);
});

document.addEventListener("mousedown", (e) => {
  if (!e.target.closest("[data-plainspeak-ui]")) removeSelectionPopup();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") removeSelectionPopup();
});

// ─── MESSAGE LISTENER ─────────────────────────────────────────────────────────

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
