const catalogs = {
  openai: [
    { label: "GPT-4o Mini", id: "gpt-4o-mini" },
    { label: "GPT-4.1 Mini", id: "gpt-4.1-mini" }
  ],
  gemini: [
    { label: "Gemini 2.0 Flash", id: "gemini-2.0-flash" },
    { label: "Gemini 2.5 Flash", id: "gemini-2.5-flash" }
  ],
  anthropic: [
    { label: "Claude 3.5 Haiku", id: "claude-3-5-haiku-latest" },
    { label: "Claude Sonnet 4", id: "claude-sonnet-4-20250514" }
  ],
  ollama: [
    { label: "Llama 3.2", id: "llama3.2" },
    { label: "Qwen 2.5", id: "qwen2.5" }
  ]
};

const providerSelect = document.querySelector("#provider");
const modelSelect = document.querySelector("#model");
const customModelInput = document.querySelector("#customModel");
const apiKeyInput = document.querySelector("#apiKey");
const apiKeyLabel = document.querySelector("#apiKeyLabel");
const ollamaRow = document.querySelector("#ollamaRow");
const ollamaUrlInput = document.querySelector("#ollamaUrl");
const keyStatus = document.querySelector("#keyStatus");

const setupScreen = document.querySelector("#setupScreen");
const chatScreen = document.querySelector("#chatScreen");
const chatLog = document.querySelector("#chatLog");
const chatForm = document.querySelector("#chatForm");
const messageInput = document.querySelector("#messageInput");
const chatStatus = document.querySelector("#chatStatus");
const sendButton = document.querySelector("#sendButton");

let activeProvider = "";
let activeModel = "";
let chatMessages = [];
let isSending = false;

function populateModels() {
  const provider = providerSelect.value;
  modelSelect.innerHTML = "";

  for (const model of catalogs[provider]) {
    const option = document.createElement("option");
    option.value = model.id;
    option.textContent = model.label;
    modelSelect.append(option);
  }

  const customOption = document.createElement("option");
  customOption.value = "__custom__";
  customOption.textContent = "Enter a custom model ID…";
  modelSelect.append(customOption);

  customModelInput.hidden = true;
  customModelInput.value = "";

  const isOllama = provider === "ollama";
  apiKeyLabel.hidden = isOllama;
  apiKeyInput.hidden = isOllama;
  document.querySelector("#keyButtons").hidden = isOllama;
  ollamaRow.hidden = !isOllama;
  refreshKeyStatus();
}

function selectedModel() {
  return modelSelect.value === "__custom__"
    ? customModelInput.value.trim()
    : modelSelect.value;
}

async function savedKeys() {
  const result = await chrome.storage.local.get("apiKeys");
  return result.apiKeys || {};
}

async function refreshKeyStatus() {
  if (providerSelect.value === "ollama") {
    const result = await chrome.storage.local.get("ollamaUrl");
    keyStatus.textContent = `Local server: ${result.ollamaUrl || "http://localhost:11434"}`;
    return;
  }

  const keys = await savedKeys();
  const exists = Boolean(keys[providerSelect.value]);
  keyStatus.textContent = exists
    ? "An API key is saved in this browser profile."
    : "No key saved for this provider yet.";
}

async function saveKey() {
  const key = apiKeyInput.value.trim();
  if (!key) {
    keyStatus.textContent = "Paste an API key first.";
    return;
  }

  const keys = await savedKeys();
  keys[providerSelect.value] = key;
  await chrome.storage.local.set({ apiKeys: keys });
  apiKeyInput.value = "";
  keyStatus.textContent = "API key saved in this browser profile.";
}

async function forgetKey() {
  const keys = await savedKeys();
  delete keys[providerSelect.value];
  await chrome.storage.local.set({ apiKeys: keys });
  apiKeyInput.value = "";
  keyStatus.textContent = "Saved API key removed.";
}

function addBubble(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `message ${role}`;
  bubble.textContent = text;
  chatLog.append(bubble);
  chatLog.scrollTop = chatLog.scrollHeight;
  return bubble;
}

async function startChat() {
  const provider = providerSelect.value;
  const model = selectedModel();

  if (!model) {
    keyStatus.textContent = "Choose or enter a model ID.";
    return;
  }

  if (provider === "ollama") {
    const ollamaUrl = ollamaUrlInput.value.trim().replace(/\/$/, "");
    await chrome.storage.local.set({ ollamaUrl: ollamaUrl || "http://localhost:11434" });
  } else {
    const typedKey = apiKeyInput.value.trim();
    if (typedKey) {
      const keys = await savedKeys();
      keys[provider] = typedKey;
      await chrome.storage.local.set({ apiKeys: keys });
      apiKeyInput.value = "";
    }

    const keys = await savedKeys();
    if (!keys[provider]) {
      keyStatus.textContent = "Save an API key for this provider first.";
      return;
    }
  }

  activeProvider = provider;
  activeModel = model;
  chatMessages = [];
  chatLog.replaceChildren();
  chatStatus.textContent = "";
  document.querySelector("#activeModel").textContent = model;

  setupScreen.hidden = true;
  chatScreen.hidden = false;
  messageInput.focus();
}

async function sendPrompt(text) {
  const prompt = text.trim();
  if (!prompt || isSending) return;

  chatMessages.push({ role: "user", content: prompt });
  addBubble("user", prompt);

  isSending = true;
  sendButton.disabled = true;
  chatStatus.textContent = "Thinking…";
  const pendingBubble = addBubble("assistant", "…");

  try {
    const result = await chrome.runtime.sendMessage({
      type: "CHAT",
      provider: activeProvider,
      model: activeModel,
      messages: chatMessages
    });

    if (!result?.ok) throw new Error(result?.error || "The model request failed.");

    pendingBubble.textContent = result.answer;
    chatMessages.push({ role: "assistant", content: result.answer });
    chatStatus.textContent = "";
  } catch (error) {
    pendingBubble.className = "message error";
    pendingBubble.textContent = `Error: ${error.message}`;
    chatStatus.textContent = "Check the provider, model ID, connection, and local Ollama server.";
  } finally {
    isSending = false;
    sendButton.disabled = false;
    messageInput.focus();
  }
}

async function analyzeCurrentPage() {
  if (!window.confirm("Send readable text from this webpage to the selected AI provider?")) return;
  chatStatus.textContent = "Reading the current page…";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active tab was found.");

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        title: document.title || "Untitled page",
        url: location.href,
        text: document.body?.innerText?.slice(0, 14000) || ""
      })
    });

    const page = results?.[0]?.result;
    if (!page?.text.trim()) throw new Error("No readable text was found on this page.");

    await sendPrompt(
      `Analyze this webpage. Give a concise summary, list the main points, identify key questions, and flag possible inaccuracies or missing context.\n\nPage title: ${page.title}\nPage URL: ${page.url}\n\nPage text:\n${page.text}`
    );
  } catch (error) {
    chatStatus.textContent = `Could not read this page: ${error.message}`;
  }
}

async function exportChat() {
  if (!chatMessages.length) {
    chatStatus.textContent = "There is no chat to export.";
    return;
  }

  const text = chatMessages
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n\n");

  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ai-extension-chat-${new Date().toISOString().slice(0, 10)}.txt`;
  link.click();
  URL.revokeObjectURL(url);
  chatStatus.textContent = "Chat exported.";
}

async function copyChat() {
  if (!chatMessages.length) {
    chatStatus.textContent = "There is no chat to copy.";
    return;
  }

  const text = chatMessages
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n\n");

  await navigator.clipboard.writeText(text);
  chatStatus.textContent = "Chat copied to the clipboard.";
}

providerSelect.addEventListener("change", populateModels);

modelSelect.addEventListener("change", () => {
  customModelInput.hidden = modelSelect.value !== "__custom__";
  if (!customModelInput.hidden) customModelInput.focus();
});

document.querySelector("#saveKey").addEventListener("click", saveKey);
document.querySelector("#forgetKey").addEventListener("click", forgetKey);
document.querySelector("#startChat").addEventListener("click", startChat);

document.querySelector("#changeModel").addEventListener("click", () => {
  chatMessages = [];
  setupScreen.hidden = false;
  chatScreen.hidden = true;
  chatStatus.textContent = "";
});

document.querySelector("#clearChat").addEventListener("click", () => {
  chatMessages = [];
  chatLog.replaceChildren();
  chatStatus.textContent = "Chat cleared.";
});

document.querySelector("#copyChat").addEventListener("click", copyChat);
document.querySelector("#exportChat").addEventListener("click", exportChat);
document.querySelector("#analyzePage").addEventListener("click", analyzeCurrentPage);

chatForm.addEventListener("submit", async (event) => {
  event.preventEvent?.();
  event.preventDefault();
  const text = messageInput.value;
  messageInput.value = "";
  await sendPrompt(text);
});

chrome.storage.local.get("ollamaUrl").then((result) => {
  ollamaUrlInput.value = result.ollamaUrl || "http://localhost:11434";
});

populateModels();
