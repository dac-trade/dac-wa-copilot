const test = require("node:test");
const assert = require("node:assert/strict");

require("../src/shared/preferences.js");
const langDetect = require("../src/shared/lang-detect.js");

test("detects French from real Belgian customer messages", () => {
  const sample = "Rue desgain 108 6042 Lodelinsart Belgique\nSuper merci\nD'accord, je te donnerai le prix demain.";
  assert.equal(langDetect.pickBestLanguage({ text: sample, readLanguage: "zh" }), "fr");
});

test("uses Chrome CLD3 result when reliable and maps regional codes", () => {
  const res = langDetect.pickBestLanguage({
    cldResult: { isReliable: true, languages: [{ language: "fr-BE", percentage: 92 }] },
    text: "Super merci",
    readLanguage: "zh"
  });
  assert.equal(res, "fr");

  const pt = langDetect.pickBestLanguage({
    cldResult: { isReliable: true, languages: [{ language: "pt-BR", percentage: 98 }] },
    text: "Obrigado",
    readLanguage: "zh"
  });
  assert.equal(pt, "pt");
});

test("detects Spanish, German, Arabic, Russian, Japanese, and skips user's readLanguage", () => {
  assert.equal(langDetect.pickBestLanguage({ text: "Hola, ¿cuánto cuesta el envío por favor?", readLanguage: "zh" }), "es");
  assert.equal(langDetect.pickBestLanguage({ text: "Vielen Dank! Wie ist der Preis für 100 Stück?", readLanguage: "zh" }), "de");
  assert.equal(langDetect.pickBestLanguage({ text: "مرحبا كم السعر", readLanguage: "zh" }), "ar");
  assert.equal(langDetect.pickBestLanguage({ text: "Здравствуйте, какая цена?", readLanguage: "zh" }), "ru");
  assert.equal(langDetect.pickBestLanguage({ text: "こんにちは、価格を教えてください", readLanguage: "zh" }), "ja");
  // Should not switch reply language to user's own readLanguage (zh)
  assert.equal(langDetect.pickBestLanguage({ text: "你好，请问价格多少", readLanguage: "zh" }), "");
});
