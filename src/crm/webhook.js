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

  function buildIntegrationPrompt({ authType = "bearer", headerName = "X-API-Key", locale = "zh" } = {}) {
    const useZh = String(locale || "").toLowerCase().startsWith("zh");
    const safeHeader = String(headerName || "X-API-Key").trim() || "X-API-Key";

    if (useZh) {
      const authLine =
        authType === "header"
          ? `- 认证方式：自定义请求头 \`${safeHeader}: <token>\`（不携带 Cookie）`
          : authType === "none"
            ? "- 认证方式：无认证请求头（建议仅在内网/可信 Webhook 地址使用，或改为 Bearer 令牌认证）"
            : "- 认证方式：`Authorization: Bearer <token>`（不携带 Cookie；Token 建议按员工签发、可撤销、数据库只存哈希）";
      return [
        "请帮我将当前项目对接到浏览器插件「大C外贸助手 (DaC WA Copilot)」的客户建档接口。如果项目已有客户建档接口，请优先检查并做最小兼容；如果没有，请新建接口。",
        "",
        "### 1. 请求规范（插件发出）",
        "- 方法：`POST`（HTTPS 地址，不要返回 301/302 重定向）",
        "- 请求头：`Content-Type: application/json`、`Idempotency-Key: <UUID v4>`",
        authLine,
        "- 默认请求体（JSON）：",
        '```json',
        '{"name":"Alex","whatsapp":"+12025550123","company":"Example Trading","email":"alex@example.com","country":"美国","inquiry":"询盘与报价备注","source":"WhatsApp"}',
        '```',
        "- 字段说明：`whatsapp` 为必填 E.164 国际格式（`^\\+[1-9]\\d{6,14}$`）；`name`≤120（空时用号码兜底）；`company`≤200；`email`≤254；`country`≤100；`inquiry`≤4000；`source` 默认 `WhatsApp`。",
        "- 如现有接口字段名不同且不想改后端，请顺便输出可直接填进插件「自定义 JSON 请求体模板」的映射模板（支持变量 `{{name}}` `{{whatsapp}}` `{{company}}` `{{email}}` `{{country}}` `{{inquiry}}` `{{source}}` `{{timestamp}}`）。",
        "",
        "### 2. 幂等、查重与响应规范",
        "- 相同 `Idempotency-Key` 重试时直接返回原结果，不重复建档；不同请求提交相同规范化 `whatsapp` 号码时按员工权限范围查重（用唯一约束或事务防并发重复）。",
        '- 新建成功：返回 HTTP `201`（或 `200`）+ `{"status":"created","customer_id":"C123"}`（`customer_id` 支持字符串或正整数）。',
        '- 已有客户：返回 HTTP `200` 或 `409` + `{"status":"existing","customer_id":"C123"}`。',
        "- 错误码：`401/403`（令牌无效或无权限）、`400/422`（字段校验失败）、`409`（数据冲突）。",
        "",
        "### 3. 云端查档回填与更新档案（多电脑同步 · 强烈建议支持）",
        "- **查档**：同一个 HTTPS 地址支持 `GET <建档接口>?whatsapp=<URL编码后的E.164号码>`，复用相同认证请求头，在当前令牌员工权限范围内按规范化 `whatsapp` 号码查询。",
        '  - 查到客户：返回 HTTP `200` + `{"status":"existing","customer_id":"C123","customer":{"name":"Alex","whatsapp":"+12025550123","company":"Example Trading","email":"alex@example.com","country":"美国","inquiry":"..."}}`。',
        '  - 未查到：返回 HTTP `404` 或 HTTP `200` + `{"status":"not_found"}`。',
        "- **更新已有客户**：同一个 HTTPS 地址支持 `PATCH <建档接口>`，请求体与 `POST` 相同（可选带 `customer_id`），按 `customer_id` 或规范化 `whatsapp` 在员工权限范围内更新客户姓名、公司、邮箱、国家与询盘备注，成功返回 HTTP `200` + `{\"status\":\"updated\",\"customer_id\":\"C123\"}`。",
        "",
        "### 4. 完成后请告诉我",
        "1) 最终可填进插件的 HTTPS 接口地址；",
        "2) 获取或签发访问令牌的方式；",
        "3) 如需字段映射，给出对应的自定义 JSON 模板，并补充接口自动化测试（覆盖新建、查重、幂等重试、GET 查档命中/未命中、PATCH 更新、401、400）。"
      ].join("\n");
    }

    const authLineEn =
      authType === "header"
        ? `- Auth: Custom header \`${safeHeader}: <token>\` (no cookies sent)`
        : authType === "none"
          ? "- Auth: None (recommended only for trusted webhook URLs; consider enabling Bearer auth)"
          : "- Auth: `Authorization: Bearer <token>` (no cookies sent; issue revocable per-user tokens stored hashed in DB)";

    return [
      "Please integrate this CRM project with the browser extension \"DaC WA Copilot\" customer filing webhook. If a customer creation endpoint already exists, check and adapt it with minimal changes; otherwise create one.",
      "",
      "### 1. Incoming Request Contract",
      "- Method: `POST` over HTTPS (no 301/302 redirects)",
      "- Headers: `Content-Type: application/json`, `Idempotency-Key: <UUID v4>`",
      authLineEn,
      "- Default JSON payload:",
      "```json",
      '{"name":"Alex","whatsapp":"+12025550123","company":"Example Trading","email":"alex@example.com","country":"United States","inquiry":"Quote & inquiry notes","source":"WhatsApp"}',
      "```",
      "- Constraints: `whatsapp` required E.164 (`^\\+[1-9]\\d{6,14}$`); `name`<=120; `company`<=200; `email`<=254; `country`<=100; `inquiry`<=4000; `source` defaults to `WhatsApp`.",
      "- If existing fields differ and you prefer not to change backend schema, provide a JSON payload template for the extension using `{{name}}`, `{{whatsapp}}`, `{{company}}`, `{{email}}`, `{{country}}`, `{{inquiry}}`, `{{source}}`, `{{timestamp}}`.",
      "",
      "### 2. Idempotency, Deduplication & Response Contract",
      "- Retries with the same `Idempotency-Key` must return the original result without duplicating records; deduplicate by normalized `whatsapp` within the token owner's scope using a unique constraint or transaction.",
      '- Created: HTTP `201` (or `200`) + `{"status":"created","customer_id":"C123"}` (string or positive integer).',
      '- Existing: HTTP `200` or `409` + `{"status":"existing","customer_id":"C123"}`.',
      "- Errors: `401/403` (auth/permission), `400/422` (validation), `409` (conflict).",
      "",
      "### 3. Cloud Lookup & Update (Multi-Device Sync · Recommended)",
      "- **Lookup**: Support `GET <same-endpoint>?whatsapp=<url-encoded E.164>` using the same auth header, scoped to the token owner's permissions.",
      '  - Found: HTTP `200` + `{"status":"existing","customer_id":"C123","customer":{"name":"Alex","whatsapp":"+12025550123","company":"Example Trading","email":"alex@example.com","country":"United States","inquiry":"..."}}`.',
      '  - Not found: HTTP `404` or HTTP `200` + `{"status":"not_found"}`.',
      '- **Update existing**: Support `PATCH <same-endpoint>` with the same JSON payload (plus optional `customer_id`), updating the existing record within the token owner\'s scope and returning HTTP `200` + `{"status":"updated","customer_id":"C123"}`.',
      "",
      "### 4. Deliverables",
      "Provide the final HTTPS endpoint URL, how to obtain the token, any optional JSON payload template, and automated tests covering created, existing, idempotent retry, GET lookup, PATCH update, 401, and 400."
    ].join("\n");
  }

  function buildAuthHeaders(config, token, extra = {}) {
    const authType = config?.authType || "bearer";
    const headers = { ...extra };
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
    return headers;
  }

  function extractLookupCustomer(data, fallbackPhone) {
    if (!data || typeof data !== "object") return null;
    if (data.found === false || data.status === "not_found" || data.customer === null) return null;
    const rawId = data.customer_id ?? data.id ?? data.recordId ?? data.customer?.customer_id ?? data.customer?.id;
    const customerId =
      typeof rawId === "string"
        ? rawId.trim()
        : Number.isSafeInteger(rawId) && rawId > 0
          ? String(rawId)
          : "";
    const src = data.customer && typeof data.customer === "object" ? data.customer : data;
    const hasIdentity = Boolean(
      customerId ||
        data.found === true ||
        data.status === "existing" ||
        (src && (src.name || src.company || src.email || src.inquiry))
    );
    if (!hasIdentity) return null;
    return {
      found: true,
      customerId: customerId.slice(0, 120),
      customer: {
        name: String(src.name || "").trim().slice(0, 120),
        whatsapp: WAT.utils.normalizePhone(src.whatsapp || fallbackPhone) || fallbackPhone,
        company: String(src.company || "").trim().slice(0, 200),
        email: String(src.email || "").trim().slice(0, 254),
        country: String(src.country || "").trim().slice(0, 100),
        inquiry: String(src.inquiry || "").trim().slice(0, 4000)
      }
    };
  }

  const adapter = {
    id: "webhook",
    name: "Custom Webhook / REST CRM (n8n / Make / Zapier / Custom API)",
    nameKey: "crmAdapterWebhook",
    renderPayloadTemplate,
    buildIntegrationPrompt,
    async lookupCustomer({ whatsapp, config, token, fetchImpl = fetch, checkPermission }) {
      const phone = WAT.utils.normalizePhone(whatsapp);
      if (!phone) return { found: false };
      const endpoint = String(config?.endpoint || "").trim();
      if (!endpoint) return { found: false };
      const baseUrl = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: false });
      if (typeof checkPermission === "function") {
        const granted = await checkPermission(baseUrl.origin + "/*");
        if (!granted) throw new Error("Host permission missing for CRM endpoint. Please re-save in Settings.");
      }

      const lookupUrl = new URL(baseUrl.href);
      lookupUrl.searchParams.set("whatsapp", phone);
      const headers = buildAuthHeaders(config, token, { Accept: "application/json" });

      let response;
      try {
        response = await fetchImpl(lookupUrl.href, {
          method: "GET",
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(10000),
          headers
        });
      } catch {
        throw new Error("Could not reach CRM for lookup. Please check network.");
      }

      if (response.status === 404) return { found: false };
      if (response.status === 405 || response.status === 501) return { found: false, unsupported: true };
      if (response.status === 401 || response.status === 403) {
        throw new Error("CRM rejected credentials. Please check your token and permissions.");
      }
      if (!response.ok) {
        throw new Error(`CRM lookup returned HTTP ${response.status}.`);
      }

      const data = await response.json().catch(() => null);
      const parsed = extractLookupCustomer(data, phone);
      return parsed || { found: false };
    },
    async saveCustomer({
      customer,
      config,
      token,
      requestId,
      destination,
      isUpdate = false,
      remoteCustomerId = "",
      fetchImpl = fetch,
      checkPermission
    }) {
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

      const headers = buildAuthHeaders(config, token, {
        "Content-Type": "application/json",
        "Idempotency-Key": requestId
      });

      const template = String(config?.payloadTemplate || "").trim();
      const basePayload = template ? renderPayloadTemplate(template, customer) : customer;

      const parseValidId = data => {
        const rawId = data?.customer_id ?? data?.id ?? data?.recordId;
        return typeof rawId === "string"
          ? rawId.trim()
          : Number.isSafeInteger(rawId) && rawId > 0
            ? String(rawId)
            : "";
      };

      // If updating an existing record, try PATCH on the same endpoint first; fall back to POST on 404/405/501.
      let patchUnsupported = false;
      if (isUpdate) {
        const patchBody =
          !template && remoteCustomerId
            ? { ...basePayload, customer_id: remoteCustomerId }
            : basePayload;
        let patchRes;
        try {
          patchRes = await fetchImpl(url.href, {
            method: "PATCH",
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.timeout(20000),
            headers,
            body: JSON.stringify(patchBody)
          });
        } catch {
          throw new Error("No confirmation received from CRM. Please check your CRM before retrying.");
        }

        if (patchRes.ok) {
          const patchData = await patchRes.json().catch(() => null);
          const validId = parseValidId(patchData) || String(remoteCustomerId || "").trim();
          return {
            status: "updated",
            customerId: (validId || requestId.slice(0, 8)).slice(0, 120)
          };
        }

        if (patchRes.status === 404 || patchRes.status === 405 || patchRes.status === 501) {
          patchUnsupported = true;
        } else if (patchRes.status === 401 || patchRes.status === 403) {
          throw new Error("CRM rejected credentials. Please check your token and permissions.");
        } else if (patchRes.status === 409) {
          throw new Error("Customer record conflict (HTTP 409). Please check existing records in your CRM.");
        } else if (patchRes.status === 400 || patchRes.status === 422) {
          throw new Error("CRM rejected fields (HTTP " + patchRes.status + "). Please verify your payload mapping.");
        } else {
          throw new Error(`CRM returned HTTP ${patchRes.status}. Please verify in your CRM before retrying.`);
        }
      }

      let response;
      try {
        response = await fetchImpl(url.href, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(20000),
          headers,
          body: JSON.stringify(basePayload)
        });
      } catch {
        throw new Error("No confirmation received from CRM. Please check your CRM before retrying.");
      }

      const data = await response.json().catch(() => null);
      const validId = parseValidId(data);

      if (response.ok) {
        if (data?.status === "updated") {
          return {
            status: "updated",
            customerId: (validId || remoteCustomerId || requestId.slice(0, 8)).slice(0, 120)
          };
        }
        if (validId && data?.status === "existing") {
          return {
            status: "existing",
            customerId: validId.slice(0, 120),
            ...(patchUnsupported ? { updateUnsupported: true } : {})
          };
        }
        return {
          status: data?.status === "existing" ? "existing" : "created",
          customerId: (validId || requestId.slice(0, 8)).slice(0, 120),
          ...(patchUnsupported && data?.status === "existing" ? { updateUnsupported: true } : {})
        };
      }

      if (response.status === 409 && validId && data?.status === "existing") {
        return {
          status: "existing",
          customerId: validId.slice(0, 120),
          ...(patchUnsupported ? { updateUnsupported: true } : {})
        };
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
