const test = require("node:test");
const assert = require("node:assert/strict");

const utils = require("../src/shared/utils.js");
const prefs = require("../src/shared/preferences.js");

test("normalizePhone handles international formats and strips bidi marks", () => {
  assert.equal(utils.normalizePhone("0086 138-0000-0000"), "+8613800000000");
  assert.equal(utils.normalizePhone("\u200e+1 (202) 555-0123\u200f"), "+12025550123");
  assert.equal(utils.normalizePhone("\u202a+86 138\u20110000\u20110000\u202c"), "+8613800000000");
  assert.equal(utils.normalizePhone("\u2066+44 7700 900077\u2069"), "+447700900077");
  assert.equal(utils.normalizePhone("12345"), "");
  assert.equal(utils.normalizePhone("+012345678"), "");
});

test("countryFromPhone resolves E.164 prefixes with longest-prefix match and locale", () => {
  assert.equal(utils.countryFromPhone("+86 138 0000 0000", "zh-CN"), "中国");
  assert.equal(utils.countryFromPhone("+86 138 0000 0000", "en-US"), "China");
  assert.equal(utils.countryFromPhone("+852 9123 4567", "zh-CN"), "中国香港");
  assert.equal(utils.countryFromPhone("+852 9123 4567", "en"), "Hong Kong");
  assert.equal(utils.countryFromPhone("+971 50 123 4567", "zh"), "阿联酋");
  assert.equal(utils.countryFromPhone("+49 170 1234567", "en"), "Germany");
  assert.equal(utils.countryFromPhone("+1 202 555 0123", "zh"), "美国 / 加拿大");
  assert.equal(utils.countryFromPhone("invalid", "zh"), "");
});

test("validateEndpointUrl enforces HTTPS and rejects embedded credentials", () => {
  assert.equal(utils.validateEndpointUrl("https://api.example.com/v1").origin, "https://api.example.com");
  assert.throws(() => utils.validateEndpointUrl("http://api.example.com/v1"));
  assert.throws(() => utils.validateEndpointUrl("https://user:pass@api.example.com/v1"));
  assert.throws(() => utils.validateEndpointUrl("https://api.example.com/v1?api_key=123"));
  assert.equal(
    utils.validateEndpointUrl("http://localhost:11434/v1/chat/completions", { allowLocalHttp: true }).origin,
    "http://localhost:11434"
  );
  assert.throws(() => utils.validateEndpointUrl("http://192.168.1.10:11434/v1", { allowLocalHttp: true }));
});

test("extractInquiryFields parses multilingual email, company, and country", () => {
  const sample = `Hi!
Company Name: Acme Global Ltd.
Country: Germany
Contact: buyer@acme.de`;
  const extracted = utils.extractInquiryFields(sample);
  assert.equal(extracted.company, "Acme Global Ltd.");
  assert.equal(extracted.country, "Germany");
  assert.equal(extracted.email, "buyer@acme.de");

  const zhSample = "公司名称：星海贸易\n国家或地区：新加坡\n邮箱：sales@xinghai.sg";
  const zh = utils.extractInquiryFields(zhSample);
  assert.equal(zh.company, "星海贸易");
  assert.equal(zh.country, "新加坡");
  assert.equal(zh.email, "sales@xinghai.sg");
});

test("compareVersions handles semver strings with or without v prefix", () => {
  assert.equal(utils.compareVersions("v2.0.2", "2.0.1"), 1);
  assert.equal(utils.compareVersions("2.0.1", "v2.0.1"), 0);
  assert.equal(utils.compareVersions("2.0.1", "2.1.0"), -1);
  assert.equal(utils.compareVersions("v2.10.0", "v2.2.9"), 1);
});

test("resolveChatLanguages uses per-chat override when enabled", () => {
  const merged = prefs.mergePreferences({
    readLanguage: "zh",
    replyLanguage: "en",
    perChatLanguage: true,
    chatLanguages: {
      "34123456789@c.us": { replyLanguage: "es" }
    }
  });
  assert.deepEqual(prefs.resolveChatLanguages(merged, "34123456789@c.us"), {
    readLanguage: "zh",
    replyLanguage: "es"
  });
  assert.deepEqual(prefs.resolveChatLanguages(merged, "unknown@c.us"), {
    readLanguage: "zh",
    replyLanguage: "en"
  });
});
