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
    async saveCustomer({
      customer,
      chatKey = "",
      existingCustomerId = "",
      remoteId = "",
      upsert = false,
      storage = chrome.storage.local
    }) {
      const data = await storage.get(STORAGE_KEY);
      const records = Array.isArray(data[STORAGE_KEY]) ? [...data[STORAGE_KEY]] : [];
      const cleanChatKey = typeof chatKey === "string" ? chatKey.trim().slice(0, 200) : "";
      const cleanRemoteId = typeof remoteId === "string" ? remoteId.trim().slice(0, 120) : "";

      if (existingCustomerId) {
        const idx = records.findIndex(r => r.customer_id === existingCustomerId);
        if (idx !== -1) {
          const prev = records[idx];
          records[idx] = {
            ...prev,
            ...customer,
            customer_id: prev.customer_id,
            ...(cleanRemoteId || prev.remote_id ? { remote_id: cleanRemoteId || prev.remote_id } : {}),
            chat_key: cleanChatKey || prev.chat_key || "",
            created_at: prev.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          await storage.set({ [STORAGE_KEY]: records });
          return { status: "updated", customerId: prev.customer_id };
        }
      }

      const existingIdx = records.findIndex(r => r.whatsapp === customer.whatsapp);
      if (existingIdx !== -1) {
        const existing = records[existingIdx];
        if (upsert) {
          records[existingIdx] = {
            ...existing,
            ...customer,
            customer_id: existing.customer_id,
            ...(cleanRemoteId || existing.remote_id ? { remote_id: cleanRemoteId || existing.remote_id } : {}),
            chat_key: cleanChatKey || existing.chat_key || "",
            created_at: existing.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          await storage.set({ [STORAGE_KEY]: records });
          return { status: "updated", customerId: existing.customer_id };
        }
        if ((cleanChatKey && !existing.chat_key) || (cleanRemoteId && !existing.remote_id)) {
          records[existingIdx] = {
            ...existing,
            ...(cleanChatKey ? { chat_key: cleanChatKey } : {}),
            ...(cleanRemoteId ? { remote_id: cleanRemoteId } : {})
          };
          await storage.set({ [STORAGE_KEY]: records });
        }
        return { status: "existing", customerId: existing.customer_id };
      }
      const customerId = "LOC-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      records.push({
        customer_id: customerId,
        ...customer,
        ...(cleanRemoteId ? { remote_id: cleanRemoteId } : {}),
        ...(cleanChatKey ? { chat_key: cleanChatKey } : {}),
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
