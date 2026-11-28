const test = require("node:test");
const assert = require("node:assert/strict");

require("../src/shared/utils.js");
require("../src/shared/preferences.js");
const registry = require("../src/providers/registry.js");
require("../src/providers/openai-compatible.js");
const gemini = require("../src/providers/gemini.js");
const anthropic = require("../src/providers/anthropic.js");
const deepl = require("../src/providers/deepl.js");

function mockFetch(status, body) {
  let captured;
  const fn = async (url, init) => {
    captured = { url, init, jsonBody: JSON.parse(init.body) };
    return {
      ok: status >= 200 && status < 300,
      status,
      async json() {
        return body;
      }
    };
  };
  fn.getCaptured = () => captured;
  return fn;
}

test("all 10 built-in AI providers register cleanly", () => {
  const ids = registry.list().map(p => p.id);
  assert.deepEqual(ids, [
    "deepseek",
    "openai",
    "qwen",
    "moonshot",
    "openrouter",
    "ollama",
    "custom",
    "gemini",
    "anthropic",
    "deepl"
  ]);
});

test("deepseek uses built-in baseUrl/model and sends bearer auth", async () => {
  const deepseek = registry.get("deepseek");
  const mf = mockFetch(200, { choices: [{ message: { content: "你好，请问需要什么帮助？" } }] });
  const res = await deepseek.translate(
    { text: "Hello, how can I help?", targetLang: "zh", targetEnglishName: "Simplified Chinese", customPrompt: "Use polite business tone." },
    { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-flash" },
    "sk-ds-test",
    mf
  );
  assert.equal(res.text, "你好，请问需要什么帮助？");
  const req = mf.getCaptured();
  assert.equal(req.url, "https://api.deepseek.com/v1/chat/completions");
  assert.equal(req.init.headers.Authorization, "Bearer sk-ds-test");
  assert.match(req.jsonBody.messages[0].content, /Use polite business tone\./);
});

test("ollama allows localhost without API key", async () => {
  const ollama = registry.get("ollama");
  const mf = mockFetch(200, { choices: [{ message: { content: "你好" } }] });
  const res = await ollama.translate(
    { text: "Hello", targetLang: "zh", targetEnglishName: "Simplified Chinese" },
    { baseUrl: "http://localhost:11434/v1", model: "qwen3:8b" },
    "",
    mf
  );
  assert.equal(res.text, "你好");
  assert.equal(mf.getCaptured().init.headers.Authorization, undefined);
});

test("anthropic sends x-api-key and parses text blocks", async () => {
  const mf = mockFetch(200, { content: [{ type: "text", text: "Bonjour" }] });
  const res = await anthropic.translate(
    { text: "Hello", targetLang: "fr", targetEnglishName: "French" },
    { baseUrl: "https://api.anthropic.com/v1", model: "claude-haiku-5-5" },
    "sk-ant-test",
    mf
  );
  assert.equal(res.text, "Bonjour");
  assert.equal(mf.getCaptured().init.headers["x-api-key"], "sk-ant-test");
});

test("gemini sends x-goog-api-key and parses candidate parts", async () => {
  const mf = mockFetch(200, { candidates: [{ content: { parts: [{ text: "こんにちは" }] } }] });
  const res = await gemini.translate(
    { text: "Hello", targetLang: "ja", targetEnglishName: "Japanese" },
    { baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-3.8-flash" },
    "AIza-test",
    mf
  );
  assert.equal(res.text, "こんにちは");
  assert.equal(mf.getCaptured().init.headers["x-goog-api-key"], "AIza-test");
});

test("deepl maps target language and parses translations", async () => {
  const mf = mockFetch(200, { translations: [{ text: "Hallo" }] });
  const res = await deepl.translate(
    { text: "Hello", targetLang: "de", targetEnglishName: "German" },
    { baseUrl: "" },
    "key-123:fx",
    mf
  );
  assert.equal(res.text, "Hallo");
  assert.equal(mf.getCaptured().url, "https://api-free.deepl.com/v2/translate");
  assert.equal(mf.getCaptured().jsonBody.target_lang, "DE");
});
