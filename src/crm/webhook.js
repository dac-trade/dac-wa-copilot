(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function renderPayloadTemplate(templateText, customer) {
    const vars = {
      ...customer,
      timestamp: new Date().toISOString()
    };
    let parsed;
    try {
      parsed = JSON.parse(templateText);
    } catch {
      throw new Error("Invalid custom JSON payload template in CRM settings.");
    }
    function walk(node) {
      if (typeof node === "string") {
        return node.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
          Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : ""
        );
      }
      if (Array.isArray(node)) return node.map(walk);
      if (node && typeof node === "object") {
        const out = {};
        for (const [k, v] of Object.entries(node)) out[k] = walk(v);
        return out;
      }
      return node;
    }
    return walk(parsed);
  }

  const adapter = {
    id: "webhook",
    name: "Custom Webhook / REST CRM (n8n / Make / Zapier / Custom API)",
    nameKey: "crmAdapterWebhook",
    renderPayloadTemplate,
    async saveCustomer({ customer, config, token, requestId, destination, fetchImpl = fetch, checkPermission }) {
      const endpoint = String(config?.endpoint || "").trim();
      if (!endpoint) throw new Error("Please configure a CRM Webhook endpoint in Settings.");
      const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: false });
      if (destination && url.href !== destination) {
        throw new Error("CRM endpoint changed. Please close and reopen the form.");
      }
      if (typeof checkPermission === "function") {
        const granted = await checkPermission(url.origin + "/*");
        if (!granted) throw new Error("Host permission missing for CRM endpoint. Please re-save in Settings.");
      }

      const authType = config?.authType || "bearer";
      const headers = {
        "Content-Type": "application/json",
        "Idempotency-Key": requestId
      };
      if (authType === "bearer") {
        if (!token) throw new Error("Please enter the Bearer token in CRM Settings.");
        headers.Authorization = `Bearer ${token}`;
      } else if (authType === "header") {
        const headerName = String(config?.headerName || "").trim();
        if (!/^[a-zA-Z0-9-]+$/.test(headerName)) {
          throw new Error("Invalid custom auth header name in CRM Settings.");
        }
        if (!token) throw new Error("Please enter the secret token in CRM Settings.");
        headers[headerName] = token;
      }

      const template = String(config?.payloadTemplate || "").trim();
      const payload = template ? renderPayloadTemplate(template, customer) : customer;

      let response;
      try {
        response = await fetchImpl(url.href, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(20000),
          headers,
          body: JSON.stringify(payload)
        });
      } catch {
        throw new Error("No confirmation received from CRM. Please check your CRM before retrying.");
      }

      const data = await response.json().catch(() => null);
      const rawId = data?.customer_id ?? data?.id ?? data?.recordId;
      const validId =
        typeof rawId === "string"
          ? rawId.trim()
          : Number.isSafeInteger(rawId) && rawId > 0
            ? String(rawId)
            : "";

      if (response.ok) {
        if (validId && data?.status === "existing") {
          return { status: "existing", customerId: validId.slice(0, 120) };
        }
        return {
          status: data?.status === "existing" ? "existing" : "created",
          customerId: (validId || requestId.slice(0, 8)).slice(0, 120)
        };
      }

      if (response.status === 409 && validId && data?.status === "existing") {
        return { status: "existing", customerId: validId.slice(0, 120) };
      }
      if (response.status === 401 || response.status === 403) {
        throw new Error("CRM rejected credentials. Please check your token and permissions.");
      }
      if (response.status === 409) {
        throw new Error("Customer record conflict (HTTP 409). Please check existing records in your CRM.");
      }
      if (response.status === 400 || response.status === 422) {
        throw new Error("CRM rejected fields (HTTP " + response.status + "). Please verify your payload mapping.");
      }
      throw new Error(`CRM returned HTTP ${response.status}. Please verify in your CRM before retrying.`);
    }
  };

  if (WAT.crm && typeof WAT.crm.register === "function") {
    WAT.crm.register(adapter);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = adapter;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
