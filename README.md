# DaC WA Copilot (大C外贸助手) · Open-Source WhatsApp Web AI Translator & CRM

[中文文档](./README_ZH.md) | [Privacy Policy](./PRIVACY.md) | [Contributing](./CONTRIBUTING.md)

A lightweight, zero-dependency, Manifest V3 browser extension for **WhatsApp Web** built for international trade & cross-border teams: inline message translation, live draft reply translation, **AI customer memory (quote & requirement recall)**, and pluggable customer filing.

## Features

- **10 Built-In AI & Translation Providers (BYOK — Zero Proxy)**
  - Pick your provider and model directly from dropdowns (with custom model & custom Base URL support):
    - **DeepSeek** (`deepseek-flash`, `deepseek-v4-pro`)
    - **OpenAI** (`gpt-6.2-sol`, `gpt-6-luna`, `gpt-6.1-terra`, `gpt-6.2-astra`)
    - **Qwen / Alibaba Cloud** (`qwen3.5-flash`, `qwen3.7-plus`, `qwen3.8-max`)
    - **Kimi / Moonshot** (`kimi-k3.1-pro-highspeed`, `kimi-k3.1-pro`, `kimi-k3`)
    - **Google Gemini** (`gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`)
    - **Anthropic Claude** (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`)
    - **OpenRouter**, **DeepL (Free / Pro)**, **Ollama (Local LLM)**, and **Custom OpenAI-Compatible API**
  - Independent API key storage per provider, one-click **Test Translation**, and custom tone/glossary prompt support.
- **AI Customer Memory (Never Forget Quotes Again)**
  - One-click structured extraction from recent chat messages: **follow-up stage**, **quotes given**, **interested products & specs**, **customer requirements/concerns**, **next follow-up step**, and detected company/email/country.
  - Saved locally per chat — when you reopen a chat days later, the toolbar automatically highlights the stage badge (e.g., `Memory · Quoted`) for instant, zero-token recall.
  - Incremental merge on update so earlier quotes are preserved, plus a dedicated **Manual Notes** field that AI never overwrites.
  - One-click **Fill Customer Form** to carry extracted details straight into CRM filing.
- **Native-Feeling WhatsApp Web UX**
  - Inline translation for incoming & outgoing messages (manual or viewport auto-translate).
  - Composer draft bar with manual / live-on-pause translation and one-click **Use Translation**.
  - **Per-chat language memory** and automatic **Dark / Light Mode** synced with WhatsApp Web.
  - Full Shadow DOM isolation.
- **Optional Pluggable Customer CRM**
  - Toggleable in Settings; auto-fills **Country / Region** as you type a phone number (100+ E.164 country codes).
  - **Zero-Backend Local Storage**: deduplicates by normalized phone number and exports **CSV** (Excel-safe) or **JSON**.
  - **Universal Webhook / REST CRM**: supports `Bearer`, custom header (e.g. `X-API-Key`), or no auth, `Idempotency-Key`, and custom JSON payload templates (n8n / Make / Zapier / Feishu / Notion / custom ERP).
- **Privacy & Security First**
  - Zero telemetry, zero relay servers — direct browser-to-API requests only.
  - Configurable credential storage (local persistence or session-only high-security mode) and per-origin `optional_host_permissions`.

## Installation

1. Download the latest `dac-wa-copilot-v*.zip` from [GitHub Releases](../../releases) and unzip it (or clone this repo).
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Click the extension icon → pick an AI provider & model → enter your API key → click **Test Translation**.
5. Refresh `https://web.whatsapp.com`.

## Architecture

```text
├── manifest.json                 # Chrome MV3 manifest (i18n + dynamic host permissions)
├── _locales/                     # en, zh_CN translations
├── icons/                        # Extension icons (16, 48, 128)
├── src/
│   ├── adapters/whatsapp-web.js  # Centralized WhatsApp Web DOM adapter
│   ├── providers/                # Pluggable AI & translation providers
│   ├── crm/                      # Pluggable CRM sinks (local CSV/JSON, universal webhook)
│   ├── background/worker.js      # MV3 service worker router (translate, summarizeChat, CRM)
│   ├── content/                  # Shadow DOM UI (messages, draft bar, memory modal, customer modal)
│   ├── options/                  # Tabbed settings UI
│   └── shared/                   # i18n, preferences, summary parser, phone/country/URL utils, secrets
├── scripts/                      # Zero-dep icon generator & release zip packager
└── tests/                        # Node.js native test runner unit tests
```

## Development & Testing

Requires Node.js >= 20 (zero external `npm` dependencies):

```bash
npm test       # Run unit tests
npm run pack   # Build release zip into dist/
```

## Disclaimer & License

Independent open-source project; not affiliated with or endorsed by WhatsApp LLC. Licensed under the [MIT License](./LICENSE).
