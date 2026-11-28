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
        "### 3. 完成后请告诉我",
        "1) 最终可填进插件的 HTTPS 接口地址；",
        "2) 获取或签发访问令牌的方式；",
        "3) 如需字段映射，给出对应的自定义 JSON 模板，并补充接口自动化测试（覆盖新建、查重、幂等重试、401、400）。"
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
      "### 3. Deliverables",
      "Provide the final HTTPS endpoint URL, how to obtain the token, any optional JSON payload template, and automated tests covering created, existing, idempotent retry, 401, and 400."
    ].join("\n");
  }

  const adapter = {
    id: "webhook",
    name: "Custom Webhook / REST CRM (n8n / Make / Zapier / Custom API)",
    nameKey: "crmAdapterWebhook",
    renderPayloadTemplate,
    buildIntegrationPrompt,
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
