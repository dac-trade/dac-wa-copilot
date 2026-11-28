const test = require("node:test");
const assert = require("node:assert/strict");

const summary = require("../src/shared/summary.js");

test("buildSummaryPrompt includes previous memory and recent messages", () => {
  const { systemPrompt, userText } = summary.buildSummaryPrompt({
    messages: [
      { direction: "in", time: "10:00", text: "Can you quote 100 pcs of Model X?" },
      { direction: "out", time: "10:05", text: "$15/pcs FOB Shenzhen, MOQ 50." }
    ],
    previousMemory: {
      stage: "新询盘",
      quotes: ["Model Y: $20/pcs"],
      notes: "VIP buyer from Germany"
    },
    uiLocale: "zh-CN"
  });

  assert.match(systemPrompt, /Simplified Chinese/);
  assert.match(userText, /PREVIOUS SAVED MEMORY/);
  assert.match(userText, /Model Y: \$20\/pcs/);
  assert.match(userText, /\[10:00\] Customer: Can you quote 100 pcs of Model X\?/);
  assert.match(userText, /\[10:05\] Me: \$15\/pcs FOB Shenzhen, MOQ 50\./);
});

test("parseSummaryResponse parses fenced JSON and preserves manual notes", () => {
  const raw = '```json\n{"stage":"已报价","summary":"已报 Model X 价格","quotes":["Model X: $15/pcs FOB Shenzhen"],"products":["Model X x100"],"requirements":["需要 CE 认证"],"nextAction":"3天后跟进确认","contact":{"company":"Acme GmbH","email":"buyer@acme.de","country":"德国"}}\n```';
  const result = summary.parseSummaryResponse(raw, {
    notes: "底价不能低于 $13.5",
    contact: { company: "", email: "", country: "" }
  });

  assert.equal(result.stage, "已报价");
  assert.deepEqual(result.quotes, ["Model X: $15/pcs FOB Shenzhen"]);
  assert.deepEqual(result.requirements, ["需要 CE 认证"]);
  assert.equal(result.contact.company, "Acme GmbH");
  assert.equal(result.notes, "底价不能低于 $13.5");
  assert.ok(result.updatedAt);
});

test("formatMemoryForCrm combines quotes, requirements, and manual notes", () => {
  const text = summary.formatMemoryForCrm({
    stage: "已报价",
    summary: "客户询价 100 套",
    quotes: ["Model X $15 FOB"],
    products: ["Model X"],
    requirements: ["交期 15 天"],
    nextAction: "确认运费",
    notes: "老客户推荐"
  });
  assert.match(text, /\[阶段\] 已报价/);
  assert.match(text, /\[报价\] Model X \$15 FOB/);
  assert.match(text, /\[需求\/顾虑\] 交期 15 天/);
  assert.match(text, /\[备注\] 老客户推荐/);
});
