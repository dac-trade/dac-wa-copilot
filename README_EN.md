# DaC WA Copilot (大C外贸助手) · Open-Source WhatsApp Web AI Translator & CRM

[📖 Illustrated guide · 图文使用教程 (中文)](./docs/GUIDE.md) | [简体中文](./README.md) | [Privacy Policy](./PRIVACY.md) | [Contributing](./CONTRIBUTING.md) | [Download Release](https://github.com/dac-trade/dac-wa-copilot/releases/latest)

A lightweight, zero-dependency, Manifest V3 browser extension for **WhatsApp Web** built for international trade & cross-border teams: inline message translation, live draft reply translation, **AI customer memory (quote & requirement recall)**, and pluggable customer filing.

![Inline message translation above a live English draft preview in WhatsApp Web](./docs/images/03-wa-inline-translate.png)

## Features

- **11 Built-In AI & Translation Options (BYOK — Zero Proxy)**
  - Pick your provider and model directly from dropdowns (with custom model & custom Base URL support):
    - **Doubao (Volcengine Ark / 火山方舟)** (`doubao-seed-2-0-lite-260215` by default, `doubao-seed-2-0-mini-260215`, `doubao-seed-2-0-pro-260215`)
    - **DeepSeek** (`deepseek-flash`, `deepseek-v4-pro`)
    - **OpenAI** (`gpt-6.2-sol`, `gpt-6-luna`, `gpt-6.1-terra`, `gpt-6.2-astra`)
    - **Qwen / Alibaba Cloud** (`qwen3.5-flash`, `qwen3.7-plus`, `qwen3.8-max`)
    - **Kimi / Moonshot** (`kimi-k3.1-pro-highspeed`, `kimi-k3.1-pro`, `kimi-k3`)
    - **Google Gemini** (`gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`)
    - **Anthropic Claude** (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`)
    - **OpenRouter**, **DeepL (Free / Pro)**, **Ollama (Local LLM)**, and **Custom OpenAI-Compatible API**
  - Independent API key storage per provider, one-click **Test Translation**, and custom tone/glossary prompt support.
- **AI Reply Suggestions (Context & Memory Aware)**
  - Reads the last 30 messages + saved customer memory (previous quotes & floor-price notes) to draft **3 natural WhatsApp reply options** in the chat's target language, each paired with a translation in your reading language.
  - Supports typing a quick intent override (e.g., `"min $14, excl. shipping, 7 days"`) and one-click **Insert into Chat**.
- **AI Customer Memory (Never Forget Quotes Again)**
  - One-click structured extraction from recent chat messages: **follow-up stage**, **quotes given**, **summary**, **interested products & specs**, **customer requirements/concerns**, **next follow-up step**, and detected company/email/country.
  - Saved locally per chat — when you reopen a chat days later, the toolbar automatically highlights the stage badge (e.g., `Memory · Quoted`) for instant, zero-token recall.
  - Incremental merge on update so earlier quotes are preserved, plus a dedicated **Manual Notes** field that AI never overwrites.
  - One-click **Fill Customer Form** to carry extracted details straight into CRM filing.
- **🎙️ Voice Note Transcription & Translation**
  - Click **Transcribe & Translate** right below WhatsApp voice bubbles to display both the original transcript and translation (supported via Google Gemini native audio or OpenAI Audio Transcriptions).
- **📌 Follow-up Customer Board & 🌍 Customer Local Time**
  - Dedicated **Follow-up** tab in Settings aggregates all saved customer memories with stage filters, 3+ day stale reminders, search, and pagination.
  - Real-time customer local time badge (with business hours / night indicator) powered purely locally via IANA timezones.
- **📦 One-Click Backup & Migration**
  - Export and smart-merge customer memories, local CRM records, glossaries, and language preferences as JSON (API keys & tokens are strictly excluded).
- **Native-Feeling WhatsApp Web UX**
  - Inline translation for incoming & outgoing messages (manual or viewport auto-translate).
  - Composer draft bar with manual / live-on-pause translation and one-click **Use Translation** overwrite.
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

1. Download the latest `dac-wa-copilot-v*.zip` from [GitHub Releases](https://github.com/dac-trade/dac-wa-copilot/releases/latest) and unzip it (or clone this repo).
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Click the extension icon → pick an AI provider & model → enter your API key → click **Test Translation**.
5. Refresh `https://web.whatsapp.com`.

## Development & Testing

Requires Node.js >= 20 (zero external `npm` dependencies):

```bash
npm test       # Run unit tests
npm run pack   # Build release zip into dist/
```

## Disclaimer & License

Independent open-source project; not affiliated with or endorsed by WhatsApp LLC. Licensed under the [MIT License](./LICENSE).
