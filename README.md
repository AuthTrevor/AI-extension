# AI Extension

AI Extension is a Chrome/Chromium Manifest V3 browser extension for chatting with AI providers and analyzing the text on the active webpage.

## Features

- Chat with OpenAI, Google Gemini, Anthropic Claude, or a local Ollama model
- Analyze the readable text from the active page
- Keep provider API keys in the browser profile
- Custom model IDs for providers that expose them
- Copy, export, and clear chat controls
- Page-content privacy confirmation before analysis

## Supported providers

| Provider | API key required | Example models |
| --- | --- | --- |
| OpenAI | Yes | `gpt-4o-mini`, `gpt-4.1-mini` |
| Google Gemini | Yes | `gemini-2.0-flash`, `gemini-2.5-flash` |
| Anthropic Claude | Yes | `claude-3-5-haiku-latest`, `claude-sonnet-4-20250514` |
| Ollama | No | `llama3.2`, `qwen2.5`, or a model installed locally |

Model availability varies by account and region. You can enter a custom model ID in the extension.

## Install from source

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome or Edge.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the repository folder.

For local Ollama support:

```bash
ollama serve
ollama pull llama3.2
```

The Ollama server must be reachable at `http://localhost:11434`.

## Building

Use the included Makefile:

```bash
make check
make package
```

- `make check` validates the manifest and JavaScript syntax.
- `make package` creates `dist/AI-extension.zip`.
- `make clean` removes generated build files.

## Privacy

- Cloud providers receive prompts and, when requested, page text.
- API keys are stored using `chrome.storage.local`.
- Ollama requests remain local to the configured browser-accessible server.
- Chats are kept in memory by default and are cleared when the chat screen closes.

Review the provider's terms and data policies before entering private or confidential information. See [privacy-policy.html](privacy-policy.html).

## Development

The extension is intentionally dependency-free:

- `manifest.json`: extension configuration
- `background.js`: provider API adapters
- `popup.html`, `popup.css`, `popup.js`: popup interface
- `Makefile`: local validation and packaging

## License

Licensed under the Apache-2.0 License. See [LICENSE](LICENSE).
