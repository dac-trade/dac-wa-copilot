# Privacy Policy

DaC WA Copilot (大C外贸助手) is an open-source, local-first browser extension.

## Zero Telemetry & Zero Relay Servers
- This extension does **not** collect analytics, telemetry, or usage logs.
- There is **no** developer-operated backend or proxy server.
- All translation requests go **directly** from your browser to the API endpoint you configure (e.g., OpenAI, DeepSeek, Anthropic, Gemini, DeepL, or your local Ollama instance).
- All customer filing requests either stay **locally** in your browser (`chrome.storage.local`) or go **directly** to the HTTPS Webhook / CRM endpoint you configure.

## Credential Storage
- By default, API keys and CRM tokens are stored locally in `chrome.storage.local` on your device so you do not need to re-enter them after restarting the browser.
- Users who prefer in-memory-only credentials may switch to `chrome.storage.session` (cleared when the browser closes) in **Settings → General**.

## Minimal Permissions
- `storage`: Save preferences, per-chat language choices, and optional local customer records.
- `host_permissions` / `optional_host_permissions`: Requested explicitly per-origin only when you save a translation or CRM endpoint.
