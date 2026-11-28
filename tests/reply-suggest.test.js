const test = require("node:test");
const assert = require("node:assert/strict");

require("../src/shared/summary.js");
const replySuggest = require("../src/shared/reply-suggest.js");

test("buildReplySuggestPrompt includes conversation, memory notes, and intent", () => {
  const { systemPrompt, userText } = replySuggest.buildReplySuggestPrompt({
    messages: [
      { direction: "in", time: "14:00", text: "Can you give me $12/pcs for 100 units?" }
    ],
    memory: {
      stage: "已报价",
      quotes: ["Model X: $15/pcs FOB Shenzhen"],
      notes: "底价 $14"
    },
    replyLanguageName: "English",
    readLanguageName: "Simplified Chinese",
    intent: "最低14美金，运费另算",
    customPrompt: "Keep replies concise and warm.",
    uiLocale: "zh-CN"
  });

  assert.match(systemPrompt, /English/);
  assert.match(systemPrompt, /Simplified Chinese/);
  assert.match(systemPrompt, /Keep replies concise and warm\./);
  assert.match(userText, /SAVED CUSTOMER MEMORY/);
  assert.match(userText, /底价 \$14/);
  assert.match(userText, /SALESPERSON'S SPECIFIC INTENT/);
  assert.match(userText, /最低14美金/);
});

test("parseReplySuggestions extracts 3 options from fenced JSON and falls back cleanly", () => {
  const raw = '```json\n{"suggestions":[{"label":"专业推进","reply":"Thanks for checking! For 100 units our best price is $14/pc FOB.","translation":"感谢咨询！100件我们最低可以做到 $14/件 FOB。"},{"label":"灵活协商","reply":"If you can reach 200 units, we can discuss $13.5/pc.","translation":"如果数量到 200 件，我们可以谈到 $13.5/件。"}]}\n```';
  const parsed = replySuggest.parseReplySuggestions(raw);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].label, "专业推进");
  assert.match(parsed[0].reply, /\$14\/pc/);
  assert.match(parsed[0].translation, /100件/);

  const fallback = replySuggest.parseReplySuggestions("Sure, let me check and get back to you shortly!");
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].reply, "Sure, let me check and get back to you shortly!");
});
