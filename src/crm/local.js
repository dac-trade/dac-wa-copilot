(function (root) {
  const WAT = (root.WAT = root.WAT || {});
  const STORAGE_KEY = "crmLocalRecords";

  function escapeCsvCell(value) {
    const str = String(value ?? "");
    // Guard against spreadsheet formula injection (=, +, -, @)
    const safe = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  }

  function toCsv(records) {
    const headers = ["customer_id", "name", "whatsapp", "company", "email", "country", "inquiry", "source", "created_at"];
    const lines = [headers.join(",")];
    for (const r of records || []) {
      lines.push(headers.map(h => escapeCsvCell(r[h])).join(","));
    }
    return "\uFEFF" + lines.join("\r\n");
  }

  function toJson(records) {
    return JSON.stringify(records || [], null, 2);
  }

  const adapter = {
    id: "local",
    name: "Local Browser Storage (Zero-Backend · Export CSV/JSON)",
    nameKey: "crmAdapterLocal",
    STORAGE_KEY,
    toCsv,
    toJson,
    async saveCustomer({ customer, storage = chrome.storage.local }) {
      const data = await storage.get(STORAGE_KEY);
      const records = Array.isArray(data[STORAGE_KEY]) ? [...data[STORAGE_KEY]] : [];
      const existing = records.find(r => r.whatsapp === customer.whatsapp);
      if (existing) {
        return { status: "existing", customerId: existing.customer_id };
      }
      const customerId = "LOC-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      records.push({
        customer_id: customerId,
        ...customer,
        created_at: new Date().toISOString()
      });
      await storage.set({ [STORAGE_KEY]: records });
      return { status: "created", customerId };
    }
  };

  if (WAT.crm && typeof WAT.crm.register === "function") {
    WAT.crm.register(adapter);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = adapter;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
