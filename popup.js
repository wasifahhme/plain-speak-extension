const apiKeyInput = document.getElementById("apiKey");
const saveKeyBtn = document.getElementById("saveKey");
const mainBtn = document.getElementById("mainBtn");
const btnLabel = document.getElementById("btnLabel");
const btnIcon = document.getElementById("btnIcon");
const progressWrap = document.getElementById("progressWrap");
const progressFill = document.getElementById("progressFill");
const progressLabel = document.getElementById("progressLabel");
const errorMsg = document.getElementById("errorMsg");
const statusPill = document.getElementById("statusPill");
const statusText = document.getElementById("statusText");
const dot = statusPill.querySelector(".dot");

let currentState = "idle"; // idle | processing | simplified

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

// Load saved API key and check page state
chrome.storage.local.get(["apiKey"], ({ apiKey }) => {
  if (apiKey) apiKeyInput.value = apiKey;
});

// Check if the current tab is already simplified
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { type: "GET_STATUS" }, (response) => {
    if (chrome.runtime.lastError) return;
    if (response?.simplified) setStatus("simplified");
    if (response?.isProcessing) setStatus("processing");
  });
});

// Listen for progress updates from content script
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "PROGRESS_UPDATE") {
    const pct = message.progress;
    progressFill.style.width = pct + "%";
    progressLabel.textContent = `Simplifying... ${pct}%`;
  }
});

// Save API key
saveKeyBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) return;
  chrome.storage.local.set({ apiKey: key }, () => {
    saveKeyBtn.textContent = "Saved ✓";
    setTimeout(() => { saveKeyBtn.textContent = "Save"; }, 1500);
  });
});

// Main simplify / restore button
mainBtn.addEventListener("click", async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    showError("Please enter your Anthropic API key first.");
    return;
  }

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
    if (chrome.runtime.lastError) {
      setStatus("idle");
      showError("Could not connect to the page. Try refreshing.");
      return;
    }

    if (response?.status === "done") {
      setStatus("simplified");
    } else if (response?.status === "error") {
      setStatus("idle");
      showError("Error: " + (response.error || "Something went wrong."));
    }
  });
});
