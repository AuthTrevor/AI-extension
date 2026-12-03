# AI Extension

AI Extension is a Chrome/Chromium Manifest V3 browser extension for chatting with AI providers and analyzing the text on the active webpage.

## Building

The source scripts are written in TypeScript:

- `background.ts`
- `popup.ts`

TypeScript is compiled by the Makefile into the JavaScript files that Chrome loads:

```bash
make check
make package
```

- `make check` validates the manifest and compiles/checks TypeScript.
- `make package` compiles the scripts and creates `dist/AI-extension.zip`.
- `make clean` removes generated build files.

## Supported providers

| Provider | API key required | Example models |
| --- | --- | --- |
| OpenAI | Yes | `gpt-4o-mini`, `gpt-4.1-mini` |
| Google Gemini | Yes | `gemini-2.0-flash`, `gemini-2.5-flash` |
| Anthropic Claude | Yes | `claude-3-5-haiku-latest`, `claude-sonnet-4-20250514` |
| Ollama | No | `llama3.2`, `qwen2.5`, or a model installed locally |

## Development

The extension is dependency-free at runtime:

- `manifest.json`: extension configuration
- `background.ts`: provider API adapters
- `popup.html`, `popup.css`, `popup.ts`: popup interface
- `Makefile`: TypeScript compilation, validation, and packaging

## License

Licensed under the Apache-2.0 License. See [LICENSE](LICENSE).
