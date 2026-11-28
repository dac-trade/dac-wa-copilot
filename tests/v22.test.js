const test = require("node:test");
const assert = require("node:assert/strict");

require("../src/shared/utils.js");
require("../src/shared/preferences.js");
require("../src/providers/registry.js");
const timezone = require("../src/shared/timezone.js");
const backup = require("../src/shared/backup.js");
const gemini = require("../src/providers/gemini.js");
const { providers: compatProviders } = require("../src/providers/openai-compatible.js");

test("timezone resolves country names and calling codes with business/night status", () => {
  // 2026-06-15 12:00 UTC -> Berlin is 14:00 (working), Tokyo is 21:00 (offpeak)
  const sampleDate = new Date("2026-06-15T12:00:00Z");
  const de = timezone.getLocalTimeInfo({ country: "德国", now: sampleDate, locale: "zh-CN" });
  assert.equal(de.tz, "Europe/Berlin");
  assert.equal(de.time, "14:00");
  assert.equal(de.status, "working");

  const jp = timezone.getLocalTimeInfo({ phone: "+81 90 1234 5678", now: sampleDate, locale: "en-US" });
  assert.equal(jp.tz, "Asia/Tokyo");
  assert.equal(jp.time, "21:00");
  assert.equal(jp.status, "offpeak");

  // 2026-06-15 06:00 UTC -> New York is 02:00 (night)
  const usNight = timezone.getLocalTimeInfo({ country: "United States", now: new Date("2026-06-15T06:00:00Z"), locale: "zh" });
  assert.equal(usNight.status, "night");
});

test("backup payload excludes all secrets and smart-merges memories and local CRM", () => {
  const exported = backup.buildBackupPayload({
    readLanguage: "zh",
    customPrompt: "Polite B2B tone",
    "apiKey:deepseek": "sk-secret-must-not-leak",
    "apiKey:openai": "sk-openai-secret",
    crmAuth: { endpoint: "https://crm.example.com", token: "secret-bearer" },
    chatMemories: {
      "chat1": { stage: "已报价", quotes: ["$15"], notes: "", updatedAt: "2026-11-28T10:00:00Z" }
    },
    crmLocalRecords: [
      { customer_id: "LOC-1", name: "Alice", whatsapp: "+491701234567" }
    ]
  });

  const serialized = JSON.stringify(exported);
  assert.ok(!serialized.includes("sk-secret-must-not-leak"));
  assert.ok(!serialized.includes("secret-bearer"));
  assert.equal(exported.schema, "dac-wa-copilot-backup");

  const parsed = backup.parseBackupJson(serialized);
  const { nextStorageData, stats } = backup.mergeBackupData(
    {
      chatMemories: {
        "chat1": { stage: "新询盘", quotes: [], notes: "Keep my floor price note", updatedAt: "2026-11-25T10:00:00Z" }
      },
      crmLocalRecords: [
        { customer_id: "LOC-1", name: "Alice", whatsapp: "+491701234567" }
      ]
    },
    parsed
  );

  assert.equal(stats.memoriesImported, 1);
  assert.equal(stats.customersImported, 0); // deduplicated by whatsapp
  assert.equal(nextStorageData.chatMemories.chat1.stage, "已报价");
  assert.equal(nextStorageData.chatMemories.chat1.notes, "Keep my floor price note");
});

test("gemini transcribeAndTranslate sends inline_data audio and parses JSON", async () => {
  let captured;
  const mockFetch = async (url, init) => {
    captured = { url, body: JSON.parse(init.body) };
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          candidates: [
            {
              content: {
                parts: [{ text: '{"transcript":"Hello, what is the MOQ?","translation":"你好，起订量是多少？"}' }]
              }
            }
          ]
        };
      }
    };
  };

  const res = await gemini.transcribeAndTranslate(
    { audioBase64: "T2dnUw==", mimeType: "audio/ogg", targetEnglishName: "Simplified Chinese" },
    { baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-3.8-flash" },
    "AIza-test",
    mockFetch
  );
  assert.equal(res.transcript, "Hello, what is the MOQ?");
  assert.equal(res.translation, "你好，起订量是多少？");
  assert.equal(captured.body.contents[0].parts[1].inline_data.mime_type, "audio/ogg");
});

test("openai transcribeAudio posts FormData to /audio/transcriptions", async () => {
  const openai = compatProviders.find(p => p.id === "openai");
  assert.equal(openai.supportsAudioTranscribe, true);
  let capturedUrl = "";
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    assert.ok(init.body instanceof FormData);
    return {
      ok: true,
      status: 200,
      async json() {
        return { text: "Please send me the price list." };
      }
    };
  };
  const res = await openai.transcribeAudio(
    { audioBase64: "T2dnUw==", mimeType: "audio/ogg" },
    { baseUrl: "https://api.openai.com/v1", model: "gpt-6.2-sol" },
    "sk-test",
    mockFetch
  );
  assert.equal(capturedUrl, "https://api.openai.com/v1/audio/transcriptions");
  assert.equal(res.transcript, "Please send me the price list.");
});
