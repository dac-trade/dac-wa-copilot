# Contributing to DaC WA Copilot (大C外贸助手)

Thank you for your interest in contributing! This project intentionally uses zero runtime/build dependencies so anyone can clone, edit, reload in Chrome/Edge, and run tests with Node.js.

## Local Development

1. Clone the repository.
2. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**, and click **Load unpacked** pointing to the repository root.
3. Run the unit test suite:
   ```bash
   npm test
   ```

## Common Contributions

### 1. Fixing WhatsApp Web DOM Selectors
WhatsApp Web updates its DOM structure periodically. All WhatsApp-specific selectors and DOM helpers are centralized in:
- `src/adapters/whatsapp-web.js`

Updating that single file fixes message detection, composer docking, and contact extraction across the entire extension.

### 2. Adding a New Translation Provider
1. Create a new file in `src/providers/<your-provider>.js` implementing `{ id, name, requiresModel, allowLocalHttp, isKeyOptional, buildEndpoint, translate }` and call `WAT.providers.register(provider)`.
2. Register the script in `src/background/worker.js` and `src/options/settings.html`, and add default config in `src/shared/preferences.js`.
3. Add unit tests in `tests/providers.test.js`.

### 3. Adding a New CRM Adapter
1. Create a new file in `src/crm/<your-crm>.js` implementing `{ id, name, saveCustomer }` and call `WAT.crm.register(adapter)`.
2. Register it in `src/background/worker.js` and `src/options/settings.html`.
3. Add unit tests in `tests/crm.test.js`.

### 4. Adding a New UI Locale
Copy `_locales/en/messages.json` to `_locales/<locale>/messages.json` and translate the `message` values.
