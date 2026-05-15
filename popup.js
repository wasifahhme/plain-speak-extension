// ── Elements ──────────────────────────────────────────────────────────────────
const apiKeyInput   = document.getElementById("apiKey");
const saveKeyBtn    = document.getElementById("saveKey");
const mainBtn       = document.getElementById("mainBtn");
const btnLabel      = document.getElementById("btnLabel");
const btnIcon       = document.getElementById("btnIcon");
const progressWrap  = document.getElementById("progressWrap");
const progressFill  = document.getElementById("progressFill");
const progressLabel = document.getElementById("progressLabel");
const errorMsg      = document.getElementById("errorMsg");
const statusPill    = document.getElementById("statusPill");
const statusText    = document.getElementById("statusText");
const dot           = statusPill.querySelector(".dot");
const clipList      = document.getElementById("clipList");
const clipCount     = document.getElementById("clipCount");
const clearClipBtn  = document.getElementById("clearClip");
const clipBadge     = document.getElementById("clipBadge");

let currentState = "idle";

// ── Tab switching ─────────────────────────────────────────────────────────────
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById("panel-" + tab.dataset.tab).classList.add("active");
    if (tab.dataset.tab === "clipboard") renderClipboard();
  });
});

// ── Status ────────────────────────────────────────────────────────────────────
function setStatus(state) {
  currentState = state;

  if (state === "simplified") {
    statusPill.className = "status-pill active";
    dot.classList.add("pulse");
    statusText.textContent = "Simplified";
    mainBtn.className = "main-btn restore";
    btnIcon.textContent = "↺";
    btnLabel.textContent = "Restore original";
    mainBtn.disabled = false;
    progressWrap.classList.remove("visible");
    document.getElementById("tip").style.display = "none";

  } else if (state === "processing") {
    statusPill.className = "status-pill idle";
    dot.classList.remove("pulse");
    statusText.textContent = "Processing...";
    mainBtn.className = "main-btn simplify";
    btnIcon.textContent = "✦";
    btnLabel.textContent = "Simplifying...";
    mainBtn.disabled = true;
    progressWrap.classList.add("visible");
    progressFill.style.width = "0%";
    errorMsg.classList.remove("visible");

  } else {
    statusPill.className = "status-pill idle";
    dot.classList.remove("pulse");
    statusText.textContent = "Original text";
    mainBtn.className = "main-btn simplify";
    btnIcon.textContent = "✦";
    btnLabel.textContent = "Simplify this page";
    mainBtn.disabled = false;
    progressWrap.classList.remove("visible");
    document.getElementById("tip").style.display = "";
  }
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.add("visible");
}

// ── Clipboard rendering ───────────────────────────────────────────────────────
function timeAgo(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function shortUrl(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace("www.", "") + (u.pathname.length > 1 ? u.pathname.slice(0, 24) + (u.pathname.length > 24 ? "…" : "") : "");
  } catch {
    return url.slice(0, 30);
  }
}

function renderClipboard() {
  chrome.storage.local.get(["clipboardEntries"], ({ clipboardEntries }) => {
    const entries = clipboardEntries || [];
    updateBadge(entries.length);
    clipCount.textContent = `${entries.length} saved item${entries.length !== 1 ? "s" : ""}`;

    if (entries.length === 0) {
      clipList.innerHTML = `<div class="clip-empty">No saved items yet.<br>Highlight text on any page and hit <strong>Save</strong>.</div>`;
      return;
    }

    clipList.innerHTML = entries.map(entry => `
      <div class="clip-item" data-id="${entry.id}">
        <div class="clip-item-url">
          <div class="clip-url-dot"></div>
          <span class="clip-url-text" title="${entry.url}" data-url="${entry.url}">${shortUrl(entry.url)}</span>
          <span class="clip-timestamp">${timeAgo(entry.timestamp)}</span>
        </div>

        ${entry.simplifiedText ? `
          <div class="clip-text-block">
            <span class="clip-label simplified">✦ Simplified</span>
            <span class="clip-text simplified-text">${escHtml(entry.simplifiedText)}</span>
          </div>
          <hr class="clip-separator" />
          <div class="clip-text-block">
            <span class="clip-label original">Original</span>
            <span class="clip-text">${escHtml(entry.originalText)}</span>
          </div>
        ` : `
          <div class="clip-text-block">
            <span class="clip-label original">Saved text</span>
            <span class="clip-text">${escHtml(entry.originalText)}</span>
          </div>
        `}

        <div class="clip-actions">
          <button class="clip-action-btn" data-action="copy" data-id="${entry.id}">Copy</button>
          <button class="clip-action-btn share-btn" data-action="share" data-id="${entry.id}">↗ Share</button>
          <button class="clip-action-btn" data-action="delete" data-id="${entry.id}" style="margin-left:auto">✕</button>
        </div>
      </div>
    `).join("");

    // URL click opens the page
    clipList.querySelectorAll(".clip-url-text").forEach(el => {
      el.addEventListener("click", () => chrome.tabs.create({ url: el.dataset.url }));
    });

    // Action buttons
    clipList.querySelectorAll("[data-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        chrome.storage.local.get(["clipboardEntries"], ({ clipboardEntries }) => {
          const entries = clipboardEntries || [];
          const entry = entries.find(e => e.id === id);
          if (!entry) return;

          if (action === "copy") {
            const text = entry.simplifiedText || entry.originalText;
            navigator.clipboard.writeText(text).then(() => {
              btn.textContent = "Copied!";
              setTimeout(() => btn.textContent = "Copy", 1500);
            });
          }

          if (action === "share") {
            const truncOrig = entry.originalText.length > 160
              ? entry.originalText.slice(0, 160) + "…"
              : entry.originalText;

            let shareText = "";
            if (entry.simplifiedText) {
              shareText = `✦ Simplified by PlainSpeak\n\n"${entry.simplifiedText}"\n\nOriginal: "${truncOrig}"\n\nSource: ${entry.url}\n\nGet PlainSpeak → github.com/YOUR_USERNAME/plainspeak-extension`;
            } else {
              shareText = `✦ Via PlainSpeak\n\n"${entry.originalText}"\n\nSource: ${entry.url}\n\nGet PlainSpeak → github.com/wasifahhme/plainspeak-extension`;
            }

            navigator.clipboard.writeText(shareText).then(() => {
              btn.textContent = "Copied!";
              setTimeout(() => btn.textContent = "↗ Share", 1500);
            });
          }

          if (action === "delete") {
            const updated = entries.filter(e => e.id !== id);
            chrome.storage.local.set({ clipboardEntries: updated }, renderClipboard);
          }
        });
      });
    });
  });
}

function escHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function updateBadge(count) {
  clipBadge.textContent = count > 0 ? ` (${count})` : "";
}

// Clear all
clearClipBtn.addEventListener("click", () => {
  chrome.storage.local.set({ clipboardEntries: [] }, renderClipboard);
});

// ── Init ──────────────────────────────────────────────────────────────────────
chrome.storage.local.get(["apiKey", "clipboardEntries"], ({ apiKey, clipboardEntries }) => {
  if (apiKey) apiKeyInput.value = apiKey;
  updateBadge((clipboardEntries || []).length);
});

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { type: "GET_STATUS" }, (response) => {
    if (chrome.runtime.lastError) return;
    if (response?.simplified) setStatus("simplified");
    if (response?.isProcessing) setStatus("processing");
  });
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "PROGRESS_UPDATE") {
    progressFill.style.width = message.progress + "%";
    progressLabel.textContent = `Simplifying... ${message.progress}%`;
  }
});

saveKeyBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) return;
  chrome.storage.local.set({ apiKey: key }, () => {
    saveKeyBtn.textContent = "Saved ✓";
    setTimeout(() => { saveKeyBtn.textContent = "Save"; }, 1500);
  });
});

mainBtn.addEventListener("click", async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) { showError("Please enter your Anthropic API key first."); return; }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  if (currentState === "simplified") {
    chrome.tabs.sendMessage(tab.id, { type: "SIMPLIFY_PAGE", apiKey }, (response) => {
      if (chrome.runtime.lastError) return;
      if (response?.status === "restored") setStatus("idle");
    });
    return;
  }

  setStatus("processing");
  chrome.tabs.sendMessage(tab.id, { type: "SIMPLIFY_PAGE", apiKey }, (response) => {
    if (chrome.runtime.lastError) { setStatus("idle"); showError("Could not connect to the page. Try refreshing."); return; }
    if (response?.status === "done") setStatus("simplified");
    else if (response?.status === "error") { setStatus("idle"); showError("Error: " + (response.error || "Something went wrong.")); }
  });
});
