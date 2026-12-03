type Role = "user" | "assistant" | "system";

interface ChatMessage {
  role: Role;
  content: string;
}

interface ChatRequest {
  type: "CHAT";
  provider: Provider;
  model: string;
  messages: ChatMessage[];
}

interface ChatResponse {
  ok: boolean;
  answer?: string;
  error?: string;
}

type Provider = "openai" | "gemini" | "anthropic" | "ollama" | "lmstudio" | "llamacpp";

async function readJson(response: Response): Promise<any> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || data?.error || data?.message || `Request failed with status ${response.status}`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }
  return data;
}

async function apiKeyFor(provider: Provider): Promise<string> {
  const result = await chrome.storage.local.get("apiKeys");
  const key = (result.apiKeys as Record<string, string> | undefined)?.[provider];
  if (!key) throw new Error(`No API key saved for ${provider}.`);
  return key;
}

async function callOpenAI(model: string, messages: ChatMessage[], apiKey: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages })
  });
  const data = await readJson(response);
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned no text response.");
  return text;
}

async function callGemini(model: string, messages: ChatMessage[], apiKey: string): Promise<string> {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + `${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: messages.map(({ role, content }) => ({
        role: role === "assistant" ? "model" : "user",
        parts: [{ text: content }]
      }))
    })
  });
  const data = await readJson(response);
  const text = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("");
  if (!text) throw new Error("Gemini returned no text response.");
  return text;
}

async function callAnthropic(model: string, messages: ChatMessage[], apiKey: string): Promise<string> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      system: "You are a helpful AI assistant.",
      messages: messages.filter(({ role }) => role === "user" || role === "assistant")
    })
  });
  const data = await readJson(response);
  const text = data.content?.filter((block: { type: string }) => block.type === "text")
    .map((block: { text: string }) => block.text).join("");
  if (!text) throw new Error("Claude returned no text response.");
  return text;
}

async function callOllama(model: string, messages: ChatMessage[]): Promise<string> {
  const result = await chrome.storage.local.get("ollamaUrl");
  const baseUrl = ((result.ollamaUrl as string) || "http://localhost:11434").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, stream: false, messages })
  });
  const data = await readJson(response);
  const text = data.message?.content;
  if (!text) throw new Error("Ollama returned no text response.");
  return text;
}

async function callOpenAICompatible(provider: "lmstudio" | "llamacpp", model: string, messages: ChatMessage[]): Promise<string> {
  const defaults: Record<"lmstudio" | "llamacpp", string> = {
    lmstudio: "http://localhost:1234",
    llamacpp: "http://localhost:8080"
  };
  const storageKey = `${provider}Url`;
  const result = await chrome.storage.local.get(storageKey);
  const baseUrl = ((result[storageKey] as string) || defaults[provider]).replace(/\/$/, "");

  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false })
  });

  const data = await readJson(response);
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${provider === "lmstudio" ? "LM Studio" : "llama.cpp"} returned no text response.`);
  return text;
}

async function handleChat(message: ChatRequest): Promise<string> {
  const { provider, model, messages } = message;
  if (!["openai", "gemini", "anthropic", "ollama", "lmstudio", "llamacpp"].includes(provider)) {
    throw new Error("Unsupported provider.");
  }
  if (typeof model !== "string" || !model.trim()) throw new Error("Choose a valid model ID.");
  if (!Array.isArray(messages) || messages.length === 0) throw new Error("Send a message first.");

  const safeMessages: ChatMessage[] = messages
    .filter((item): item is ChatMessage => ["user", "assistant", "system"].includes(item.role) && typeof item.content === "string")
    .slice(-30)
    .map(({ role, content }) => ({ role, content: content.slice(0, 10000) }));

  if (provider === "ollama") return callOllama(model, safeMessages);
  if (provider === "lmstudio" || provider === "llamacpp") {
    return callOpenAICompatible(provider, model, safeMessages);
  }

  const apiKey = await apiKeyFor(provider);
  if (provider === "openai") return callOpenAI(model, safeMessages, apiKey);
  if (provider === "gemini") return callGemini(model, safeMessages, apiKey);
  return callAnthropic(model, safeMessages, apiKey);
}

chrome.runtime.onMessage.addListener((message: ChatRequest, _sender, sendResponse) => {
  if (message?.type !== "CHAT") return false;
  handleChat(message)
    .then((answer) => sendResponse({ ok: true, answer } satisfies ChatResponse))
    .catch((error: Error) => sendResponse({ ok: false, error: error.message } satisfies ChatResponse));
  return true;
});
