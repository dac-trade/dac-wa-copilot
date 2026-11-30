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

test("local CRM stores chat_key and updates existing customer profile", async () => {
  const storage = createMemoryStorage();
  const initial = crm.sanitizeCustomer({
    name: "David",
    whatsapp: "+49 30 1234567",
    company: "Berlin Co",
    email: "david@berlin.de",
    country: "Germany",
    inquiry: "Initial inquiry"
  });

  const created = await localCrm.saveCustomer({ customer: initial, chatKey: "chat-david-01", storage });
  assert.equal(created.status, "created");

  const edited = crm.sanitizeCustomer({
    name: "David Mueller",
    whatsapp: "+49 30 1234567",
    company: "Berlin Tech GmbH",
    email: "david@berlin.de",
    country: "Germany",
    inquiry: "Updated quote $15"
  });
  const updated = await localCrm.saveCustomer({
    customer: edited,
    chatKey: "chat-david-01",
    existingCustomerId: created.customerId,
    storage
  });
  assert.equal(updated.status, "updated");
  assert.equal(updated.customerId, created.customerId);

  const { [localCrm.STORAGE_KEY]: records } = await storage.get(localCrm.STORAGE_KEY);
  assert.equal(records.length, 1);
  assert.equal(records[0].chat_key, "chat-david-01");
  assert.equal(records[0].name, "David Mueller");
  assert.equal(records[0].company, "Berlin Tech GmbH");
  assert.ok(records[0].updated_at);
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
  assert.match(zhBearer, /GET <建档接口>\?whatsapp=/);

  const enHeader = webhookCrm.buildIntegrationPrompt({ authType: "header", headerName: "X-CRM-Secret", locale: "en-US" });
  assert.match(enHeader, /X-CRM-Secret/);
  assert.match(enHeader, /customer_id/);
  assert.match(enHeader, /GET <same-endpoint>\?whatsapp=/);
});

test("webhook CRM lookupCustomer parses existing records and handles 404/405 gracefully", async () => {
  let requestedUrl = "";
  let requestedAuth = "";
  const fetchFound = async (url, init) => {
    requestedUrl = url;
    requestedAuth = init.headers.Authorization;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          status: "existing",
          customer_id: 456,
          customer: {
            name: "Maria",
            whatsapp: "+34612345678",
            company: "Iberia Trade",
            email: "maria@iberia.es",
            country: "西班牙",
            inquiry: "Quoted $18 FOB"
          }
        };
      }
    };
  };

  const found = await webhookCrm.lookupCustomer({
    whatsapp: "+34 612 345 678",
    config: { endpoint: "https://crm.example.com/api/customers", authType: "bearer" },
    token: "tok-123",
    fetchImpl: fetchFound,
    checkPermission: async () => true
  });
  assert.equal(requestedUrl, "https://crm.example.com/api/customers?whatsapp=%2B34612345678");
  assert.equal(requestedAuth, "Bearer tok-123");
  assert.equal(found.found, true);
  assert.equal(found.customerId, "456");
  assert.equal(found.customer.company, "Iberia Trade");

  const notFound = await webhookCrm.lookupCustomer({
    whatsapp: "+34612345678",
    config: { endpoint: "https://crm.example.com/api/customers", authType: "bearer" },
    token: "tok-123",
    fetchImpl: async () => ({ ok: false, status: 404, async json() { return {}; } }),
    checkPermission: async () => true
  });
  assert.deepEqual(notFound, { found: false });

  const unsupported = await webhookCrm.lookupCustomer({
    whatsapp: "+34612345678",
    config: { endpoint: "https://crm.example.com/api/customers", authType: "bearer" },
    token: "tok-123",
    fetchImpl: async () => ({ ok: false, status: 405, async json() { return {}; } }),
    checkPermission: async () => true
  });
  assert.deepEqual(unsupported, { found: false, unsupported: true });
});

test("webhook CRM sends PATCH when updating and falls back cleanly to POST on 405", async () => {
  const customer = crm.sanitizeCustomer({
    name: "Maria",
    whatsapp: "+34612345678",
    company: "Iberia Trade",
    email: "maria@iberia.es",
    country: "西班牙",
    inquiry: "Updated quote $17 FOB"
  });

  // Case 1: PATCH supported
  let patchMethod = "";
  let patchBody = null;
  const updated = await webhookCrm.saveCustomer({
    customer,
    config: { endpoint: "https://crm.example.com/api/customers", authType: "bearer" },
    token: "tok-123",
    requestId: "22222222-2222-3333-4444-555555555555",
    destination: "https://crm.example.com/api/customers",
    isUpdate: true,
    remoteCustomerId: "456",
    fetchImpl: async (_url, init) => {
      patchMethod = init.method;
      patchBody = JSON.parse(init.body);
      return { ok: true, status: 200, async json() { return { status: "updated", customer_id: 456 }; } };
    },
    checkPermission: async () => true
  });
  assert.equal(patchMethod, "PATCH");
  assert.equal(patchBody.customer_id, "456");
  assert.deepEqual(updated, { status: "updated", customerId: "456" });

  // Case 2: PATCH returns 405 -> falls back to POST and flags updateUnsupported when POST returns existing
  const methods = [];
  const fallback = await webhookCrm.saveCustomer({
    customer,
    config: { endpoint: "https://crm.example.com/api/customers", authType: "bearer" },
    token: "tok-123",
    requestId: "33333333-2222-3333-4444-555555555555",
    destination: "https://crm.example.com/api/customers",
    isUpdate: true,
    remoteCustomerId: "456",
    fetchImpl: async (_url, init) => {
      methods.push(init.method);
      if (init.method === "PATCH") return { ok: false, status: 405, async json() { return {}; } };
      return { ok: true, status: 200, async json() { return { status: "existing", customer_id: 456 }; } };
    },
    checkPermission: async () => true
  });
  assert.deepEqual(methods, ["PATCH", "POST"]);
  assert.deepEqual(fallback, { status: "existing", customerId: "456", updateUnsupported: true });
});
