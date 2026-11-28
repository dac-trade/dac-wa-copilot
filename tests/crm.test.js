const test = require("node:test");
const assert = require("node:assert/strict");

require("../src/shared/utils.js");
const crm = require("../src/crm/registry.js");
const localCrm = require("../src/crm/local.js");
const webhookCrm = require("../src/crm/webhook.js");

function createMemoryStorage() {
  const store = {};
  return {
    async get(key) {
      return { [key]: store[key] };
    },
    async set(obj) {
      Object.assign(store, obj);
    }
  };
}

test("local CRM saves, deduplicates by whatsapp number, and exports safe CSV", async () => {
  const storage = createMemoryStorage();
  const customer = crm.sanitizeCustomer({
    name: "=EVIL()",
    whatsapp: "+1 202 555 0123",
    company: "Acme, Inc.",
    email: "a@acme.com",
    country: "US",
    inquiry: "Quote for 10 units"
  });

  const first = await localCrm.saveCustomer({ customer, storage });
  assert.equal(first.status, "created");
  assert.match(first.customerId, /^LOC-/);

  const dup = await localCrm.saveCustomer({ customer, storage });
  assert.equal(dup.status, "existing");
  assert.equal(dup.customerId, first.customerId);

  const { [localCrm.STORAGE_KEY]: records } = await storage.get(localCrm.STORAGE_KEY);
  const csv = localCrm.toCsv(records);
  assert.ok(csv.startsWith("\uFEFFcustomer_id,name,whatsapp"));
  assert.ok(csv.includes("'=EVIL()"));
  assert.ok(csv.includes('"Acme, Inc."'));
});

test("webhook CRM supports custom payload templates and custom auth headers", async () => {
  const customer = crm.sanitizeCustomer({
    name: "Alex",
    whatsapp: "+12025550123",
    company: "Example Co",
    email: "alex@example.com",
    country: "USA",
    inquiry: "Need pricing"
  });

  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, headers: init.headers, body: JSON.parse(init.body) };
    return {
      ok: true,
      status: 201,
      async json() {
        return { status: "created", customer_id: "C-999" };
      }
    };
  };

  const result = await webhookCrm.saveCustomer({
    customer,
    config: {
      endpoint: "https://crm.example.com/leads",
      authType: "header",
      headerName: "X-API-Key",
      payloadTemplate: '{"contact":{"full_name":"{{name}}","phone":"{{whatsapp}}"},"note":"{{inquiry}}"}'
    },
    token: "secret-key",
    requestId: "11111111-2222-3333-4444-555555555555",
    destination: "https://crm.example.com/leads",
    fetchImpl,
    checkPermission: async () => true
  });

  assert.deepEqual(result, { status: "created", customerId: "C-999" });
  assert.equal(sent.headers["X-API-Key"], "secret-key");
  assert.equal(sent.headers["Idempotency-Key"], "11111111-2222-3333-4444-555555555555");
  assert.deepEqual(sent.body, {
    contact: { full_name: "Alex", phone: "+12025550123" },
    note: "Need pricing"
  });
});

test("webhook CRM generates localized AI integration prompt matching auth mode", () => {
  const zhBearer = webhookCrm.buildIntegrationPrompt({ authType: "bearer", locale: "zh-CN" });
  assert.match(zhBearer, /Authorization: Bearer/);
  assert.match(zhBearer, /Idempotency-Key/);

  const enHeader = webhookCrm.buildIntegrationPrompt({ authType: "header", headerName: "X-CRM-Secret", locale: "en-US" });
  assert.match(enHeader, /X-CRM-Secret/);
  assert.match(enHeader, /customer_id/);
});
