(function (root) {
  const WAT = (root.WAT = root.WAT || {});
  const registry = new Map();

  const FIELD_LIMITS = {
    name: 120,
    company: 200,
    email: 254,
    country: 100,
    inquiry: 4000
  };

  function sanitizeCustomer(raw) {
    const customer = {};
    for (const [key, limit] of Object.entries(FIELD_LIMITS)) {
      const value = raw?.[key] ?? "";
      if (typeof value !== "string" || value.length > limit) {
        throw new Error(`Invalid or oversized field: ${key}`);
      }
      customer[key] = value.trim();
    }
    customer.whatsapp = WAT.utils.normalizePhone(raw?.whatsapp);
    if (!customer.whatsapp) {
      throw new Error("Please enter a valid WhatsApp number with country code.");
    }
    if (!customer.name) {
      customer.name = customer.whatsapp;
    }
    customer.source = "WhatsApp";
    return customer;
  }

  function register(adapter) {
    if (!adapter || !adapter.id) throw new Error("CRM adapter must have an id");
    registry.set(adapter.id, adapter);
  }

  function get(id) {
    return registry.get(id) || null;
  }

  function list() {
    return [...registry.values()];
  }

  WAT.crm = {
    register,
    get,
    list,
    sanitizeCustomer,
    FIELD_LIMITS
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.crm;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
