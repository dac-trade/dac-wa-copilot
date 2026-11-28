(function () {
  const { t, applyI18n } = WAT.i18n;
  const $ = id => document.getElementById(id);

  applyI18n(document);

  let prefs = WAT.prefs.mergePreferences({});

  // Populate dropdowns
  for (const provider of WAT.providers.list()) {
    $("providerId").add(new Option(provider.name, provider.id));
  }
  for (const id of ["readLanguage", "replyLanguage"]) {
    WAT.prefs.fillLanguages($(id));
  }
  for (const adapter of WAT.crm.list()) {
    $("crmAdapterId").add(new Option(adapter.nameKey ? t(adapter.nameKey) : adapter.name, adapter.id));
  }

  // Tab switching
  const tabButtons = document.querySelectorAll(".tabs button");
  tabButtons.forEach(btn => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      tabButtons.forEach(b => b.setAttribute("aria-selected", String(b === btn)));
      document.querySelectorAll(".tab-panel").forEach(p => {
        p.hidden = p.id !== `panel-${target}`;
      });
    };
  });

  async function refreshKeyInfo(providerId) {
    const existing = await WAT.secrets.getSecret(`apiKey:${providerId}`, prefs.credentialStorage);
    const hasKey = Boolean(existing);
    $("clearKeyBtn").hidden = !hasKey;
    $("keyInfo").textContent = hasKey
      ? prefs.credentialStorage === "local"
        ? t("keySavedLocal")
        : t("keySavedSession")
      : t("keyNotSet");
  }

  const CUSTOM_MODEL_VALUE = "__custom__";

  function syncCustomModelVisibility(provider) {
    if (!provider?.requiresModel) {
      $("modelSelectRow").hidden = true;
      $("customModelRow").hidden = true;
      $("model").required = false;
      return;
    }
    const hasPresets = Array.isArray(provider.models) && provider.models.length > 0;
    $("modelSelectRow").hidden = !hasPresets;
    const useCustomInput = !hasPresets || $("modelSelect").value === CUSTOM_MODEL_VALUE;
    $("customModelRow").hidden = !useCustomInput;
    $("model").required = useCustomInput;
  }

  function renderProviderFields(providerId) {
    const provider = WAT.providers.get(providerId);
    const cfg = prefs.providerConfigs[providerId] || {};
    const savedModel = cfg.model || provider?.defaultModel || "";

    $("baseUrl").value = cfg.baseUrl || provider?.defaultBaseUrl || "";
    $("apiKey").value = "";
    $("advancedProviderDetails").open = Boolean(provider?.expandAdvanced);

    const select = $("modelSelect");
    select.textContent = "";
    const models = Array.isArray(provider?.models) ? provider.models : [];
    for (const m of models) {
      select.add(new Option(m.label, m.id));
    }
    if (models.length > 0) {
      select.add(new Option(t("customModelOption"), CUSTOM_MODEL_VALUE));
      const matched = models.some(m => m.id === savedModel);
      select.value = matched ? savedModel : CUSTOM_MODEL_VALUE;
      $("model").value = matched ? "" : savedModel;
    } else {
      $("model").value = savedModel;
    }
    syncCustomModelVisibility(provider);

    const keyLink = $("getKeyLink");
    if (provider?.keyUrl) {
      keyLink.href = provider.keyUrl;
      keyLink.textContent = t("getApiKeyLink", provider.shortName || provider.name);
      keyLink.hidden = false;
    } else {
      keyLink.hidden = true;
    }
    refreshKeyInfo(providerId);
  }

  function renderCrmFields() {
    const enabled = $("crmEnabled").checked;
    $("crmFields").hidden = !enabled;
    const adapterId = $("crmAdapterId").value;
    $("crmLocalSection").hidden = adapterId !== "local";
    $("crmWebhookSection").hidden = adapterId !== "webhook";

    const authType = $("crmAuthType").value;
    $("crmHeaderNameRow").hidden = authType !== "header";
    $("crmTokenRow").hidden = authType === "none";
    $("crmDisconnectBtn").hidden = adapterId !== "webhook" || !prefs.crmConfig.endpoint;
  }

  let localRecordsCache = [];
  let crmPage = 1;
  let crmPageSize = 10;

  function renderLocalCrmList() {
    const listEl = $("crmLocalList");
    const paginationEl = $("crmPagination");
    const query = $("crmSearchInput").value.trim().toLowerCase();
    listEl.textContent = "";

    if (!localRecordsCache.length) {
      paginationEl.hidden = true;
      const empty = document.createElement("div");
      empty.className = "crm-empty";
      empty.textContent = t("crmLocalEmpty");
      listEl.append(empty);
      return;
    }

    const filtered = [...localRecordsCache]
      .reverse()
      .filter(r => {
        if (!query) return true;
        return [r.name, r.whatsapp, r.company, r.country, r.email, r.inquiry, r.customer_id]
          .some(v => String(v || "").toLowerCase().includes(query));
      });

    if (!filtered.length) {
      paginationEl.hidden = true;
      const empty = document.createElement("div");
      empty.className = "crm-empty";
      empty.textContent = t("crmSearchEmpty");
      listEl.append(empty);
      return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / crmPageSize));
    if (crmPage > totalPages) crmPage = totalPages;
    if (crmPage < 1) crmPage = 1;
    const start = (crmPage - 1) * crmPageSize;
    const pageItems = filtered.slice(start, start + crmPageSize);

    paginationEl.hidden = filtered.length <= 10 && totalPages === 1;
    $("crmPageInfo").textContent = t("crmPageInfo", [String(crmPage), String(totalPages), String(filtered.length)]);
    $("crmPrevBtn").disabled = crmPage <= 1;
    $("crmNextBtn").disabled = crmPage >= totalPages;

    for (const r of pageItems) {
      const card = document.createElement("div");
      card.className = "crm-item";

      const head = document.createElement("div");
      head.className = "crm-item-head";

      const titleWrap = document.createElement("div");
      titleWrap.className = "crm-item-title";
      const nameEl = document.createElement("span");
      nameEl.className = "crm-item-name";
      nameEl.textContent = r.name || r.whatsapp;
      titleWrap.append(nameEl);
      if (r.country) {
        const badge = document.createElement("span");
        badge.className = "crm-badge";
        badge.textContent = r.country;
        titleWrap.append(badge);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "crm-del-btn";
      delBtn.textContent = t("crmDeleteItem");
      delBtn.onclick = async () => {
        const localAdapter = WAT.crm.get("local");
        const next = localRecordsCache.filter(item => item.customer_id !== r.customer_id);
        await chrome.storage.local.set({ [localAdapter.STORAGE_KEY]: next });
        await refreshLocalCrmStats();
      };

      head.append(titleWrap, delBtn);
      card.append(head);

      const meta = document.createElement("div");
      meta.className = "crm-item-meta";
      if (r.whatsapp) {
        const waLink = document.createElement("a");
        const digits = String(r.whatsapp).replace(/\D/g, "");
        waLink.href = `https://wa.me/${digits}`;
        waLink.target = "_blank";
        waLink.rel = "noreferrer";
        waLink.textContent = r.whatsapp;
        meta.append(waLink);
      }
      if (r.company) {
        const comp = document.createElement("span");
        comp.textContent = r.company;
        meta.append(comp);
      }
      if (r.email) {
        const mail = document.createElement("span");
        mail.textContent = r.email;
        meta.append(mail);
      }
      card.append(meta);

      if (r.inquiry) {
        const inq = document.createElement("div");
        inq.className = "crm-item-inquiry";
        inq.textContent = r.inquiry;
        card.append(inq);
      }

      const foot = document.createElement("div");
      foot.className = "crm-item-foot";
      const idSpan = document.createElement("span");
      idSpan.textContent = r.customer_id || "";
      const timeSpan = document.createElement("span");
      const d = r.created_at ? new Date(r.created_at) : null;
      timeSpan.textContent = d && !isNaN(d) ? d.toLocaleString() : "";
      foot.append(idSpan, timeSpan);
      card.append(foot);

      listEl.append(card);
    }
  }

  async function refreshLocalCrmStats() {
    const localAdapter = WAT.crm.get("local");
    const data = await chrome.storage.local.get(localAdapter.STORAGE_KEY);
    localRecordsCache = Array.isArray(data[localAdapter.STORAGE_KEY]) ? data[localAdapter.STORAGE_KEY] : [];
    const count = localRecordsCache.length;
    $("crmLocalStats").textContent = t("crmLocalStats", String(count));
    $("exportCsvBtn").disabled = count === 0;
    $("exportJsonBtn").disabled = count === 0;
    $("clearLocalBtn").disabled = count === 0;
    $("crmSearchInput").hidden = count === 0;
    renderLocalCrmList();
  }

  async function refreshCrmTokenInfo() {
    const crmAuth = await WAT.secrets.getSecret("crmAuth", prefs.credentialStorage);
    const hasToken = Boolean(crmAuth?.token && crmAuth.endpoint === prefs.crmConfig.endpoint);
    $("crmTokenInfo").textContent = hasToken
      ? prefs.credentialStorage === "local"
        ? t("keySavedLocal")
        : t("keySavedSession")
      : t("keyNotSet");
  }

  async function init() {
    const stored = await chrome.storage.local.get(null);
    prefs = WAT.prefs.mergePreferences(stored);

    $("providerId").value = prefs.providerId;
    renderProviderFields(prefs.providerId);
    $("readLanguage").value = prefs.readLanguage;
    $("replyLanguage").value = prefs.replyLanguage;
    $("autoRead").checked = prefs.autoRead;
    $("autoDraft").checked = prefs.autoDraft;
    $("draftPosition").value = prefs.draftPosition;

    $("crmEnabled").checked = prefs.crmEnabled;
    $("crmAdapterId").value = prefs.crmAdapterId;
    $("crmEndpoint").value = prefs.crmConfig.endpoint || "";
    $("crmAuthType").value = prefs.crmConfig.authType || "bearer";
    $("crmHeaderName").value = prefs.crmConfig.headerName || "X-API-Key";
    $("crmPayloadTemplate").value = prefs.crmConfig.payloadTemplate || "";
    renderCrmFields();
    await Promise.all([refreshLocalCrmStats(), refreshCrmTokenInfo()]);

    $("customPrompt").value = prefs.customPrompt || "";
    $("perChatLanguage").checked = Boolean(prefs.perChatLanguage);
    $("credentialStorage").value = prefs.credentialStorage || "session";
  }

  $("providerId").onchange = () => {
    renderProviderFields($("providerId").value);
    $("translationStatus").textContent = "";
  };

  $("modelSelect").onchange = () => {
    const provider = WAT.providers.get($("providerId").value);
    syncCustomModelVisibility(provider);
    if ($("modelSelect").value === CUSTOM_MODEL_VALUE) {
      $("model").focus();
    }
  };

  async function persistTranslationForm() {
    const providerId = $("providerId").value;
    const provider = WAT.providers.get(providerId);
    const baseUrl = $("baseUrl").value.trim();
    const hasPresets = Array.isArray(provider?.models) && provider.models.length > 0;
    const model = !provider?.requiresModel
      ? ""
      : hasPresets && $("modelSelect").value !== CUSTOM_MODEL_VALUE
        ? $("modelSelect").value
        : $("model").value.trim();
    const keyInput = $("apiKey").value.trim();

    if (keyInput && /\s/.test(keyInput)) {
      throw new Error("API Key contains whitespace. Please re-paste.");
    }

    const nextProviderCfg = {
      ...(prefs.providerConfigs[providerId] || {}),
      baseUrl,
      model
    };

    const existingKey = await WAT.secrets.getSecret(`apiKey:${providerId}`, prefs.credentialStorage);
    const effectiveKey = keyInput || existingKey || "";
    const endpoint = provider.buildEndpoint(nextProviderCfg, effectiveKey);
    const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: provider.allowLocalHttp });

    const granted = await chrome.permissions.request({ origins: [url.origin + "/*"] });
    if (!granted) throw new Error(t("errPermissionDenied"));

    if (keyInput) {
      await WAT.secrets.setSecret(`apiKey:${providerId}`, keyInput, prefs.credentialStorage);
      $("apiKey").value = "";
    }

    const nextConfigs = { ...prefs.providerConfigs, [providerId]: nextProviderCfg };
    await chrome.storage.local.set({
      providerId,
      providerConfigs: nextConfigs,
      readLanguage: $("readLanguage").value,
      replyLanguage: $("replyLanguage").value,
      autoRead: $("autoRead").checked,
      autoDraft: $("autoDraft").checked,
      draftPosition: $("draftPosition").value,
      ...(keyInput ? { apiKeyUpdatedAt: Date.now() } : {})
    });

    prefs.providerId = providerId;
    prefs.providerConfigs = nextConfigs;
    await refreshKeyInfo(providerId);
  }

  $("translationForm").onsubmit = async event => {
    event.preventDefault();
    try {
      await persistTranslationForm();
      $("translationStatus").textContent = t("statusSaved");
    } catch (error) {
      $("translationStatus").textContent = error.message;
    }
  };

  $("testBtn").onclick = async () => {
    $("testBtn").disabled = true;
    $("translationStatus").textContent = t("statusTesting");
    try {
      await persistTranslationForm();
      const reply = await chrome.runtime.sendMessage({
        kind: "testTranslate",
        providerId: $("providerId").value,
        language: $("readLanguage").value
      });
      if (!reply?.ok) throw new Error(reply?.error || "Test failed.");
      $("translationStatus").textContent = t("statusTestSuccess", reply.text);
    } catch (error) {
      $("translationStatus").textContent = error.message;
    } finally {
      $("testBtn").disabled = false;
    }
  };

  $("clearKeyBtn").onclick = async () => {
    try {
      await WAT.secrets.removeSecret(`apiKey:${$("providerId").value}`);
      $("apiKey").value = "";
      await refreshKeyInfo($("providerId").value);
      $("translationStatus").textContent = t("statusKeyCleared");
    } catch {
      $("translationStatus").textContent = t("statusLoadError");
    }
  };

  for (const name of ["autoRead", "autoDraft", "draftPosition"]) {
    $(name).onchange = async () => {
      const value = $(name).type === "checkbox" ? $(name).checked : $(name).value;
      try {
        await chrome.storage.local.set({ [name]: value });
        $("translationStatus").textContent = t("statusSavedLive");
      } catch {
        $("translationStatus").textContent = t("statusLoadError");
      }
    };
  }

  // CRM handlers
  $("crmEnabled").onchange = renderCrmFields;
  $("crmAdapterId").onchange = renderCrmFields;
  $("crmAuthType").onchange = renderCrmFields;

  $("copyCrmPromptBtn").onclick = async () => {
    const webhookAdapter = WAT.crm.get("webhook");
    const locale = chrome.i18n?.getUILanguage?.() || navigator.language || "zh";
    const prompt = webhookAdapter.buildIntegrationPrompt({
      authType: $("crmAuthType").value,
      headerName: $("crmHeaderName").value.trim() || "X-API-Key",
      locale
    });
    try {
      await navigator.clipboard.writeText(prompt);
      const btn = $("copyCrmPromptBtn");
      btn.textContent = t("crmPromptCopiedBtn");
      $("crmStatus").textContent = t("crmPromptCopiedStatus");
      setTimeout(() => {
        btn.textContent = t("crmCopyPromptBtn");
      }, 2200);
    } catch {
      $("crmStatus").textContent = t("statusLoadError");
    }
  };

  $("crmForm").onsubmit = async event => {
    event.preventDefault();
    try {
      const crmEnabled = $("crmEnabled").checked;
      const crmAdapterId = $("crmAdapterId").value;
      const crmConfig = {
        endpoint: $("crmEndpoint").value.trim(),
        authType: $("crmAuthType").value,
        headerName: $("crmHeaderName").value.trim() || "X-API-Key",
        payloadTemplate: $("crmPayloadTemplate").value.trim()
      };

      if (crmEnabled && crmAdapterId === "webhook") {
        const url = WAT.utils.validateEndpointUrl(crmConfig.endpoint, { allowLocalHttp: false });
        crmConfig.endpoint = url.href;
        if (crmConfig.payloadTemplate) {
          JSON.parse(crmConfig.payloadTemplate);
        }
        const granted = await chrome.permissions.request({ origins: [url.origin + "/*"] });
        if (!granted) throw new Error(t("errPermissionDenied"));

        const tokenInput = $("crmToken").value.trim();
        if (/\s/.test(tokenInput)) throw new Error("Token contains whitespace.");
        if (crmConfig.authType !== "none") {
          const existing = await WAT.secrets.getSecret("crmAuth", prefs.credentialStorage);
          if (!tokenInput && (!existing?.token || existing.endpoint !== url.href)) {
            throw new Error("Please enter an access token for this endpoint.");
          }
          if (tokenInput) {
            await WAT.secrets.setSecret("crmAuth", { endpoint: url.href, token: tokenInput }, prefs.credentialStorage);
            $("crmToken").value = "";
          }
        }
      }

      await chrome.storage.local.set({ crmEnabled, crmAdapterId, crmConfig });
      prefs.crmEnabled = crmEnabled;
      prefs.crmAdapterId = crmAdapterId;
      prefs.crmConfig = crmConfig;
      renderCrmFields();
      await refreshCrmTokenInfo();
      $("crmStatus").textContent = t("statusSaved");
    } catch (error) {
      $("crmStatus").textContent = error.message;
    }
  };

  $("crmDisconnectBtn").onclick = async () => {
    try {
      await WAT.secrets.removeSecret("crmAuth");
      const nextConfig = { ...prefs.crmConfig, endpoint: "" };
      await chrome.storage.local.set({ crmConfig: nextConfig });
      prefs.crmConfig = nextConfig;
      $("crmEndpoint").value = "";
      $("crmToken").value = "";
      renderCrmFields();
      await refreshCrmTokenInfo();
      $("crmStatus").textContent = t("statusSaved");
    } catch {
      $("crmStatus").textContent = t("statusLoadError");
    }
  };

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $("exportCsvBtn").onclick = async () => {
    const localAdapter = WAT.crm.get("local");
    const data = await chrome.storage.local.get(localAdapter.STORAGE_KEY);
    const records = data[localAdapter.STORAGE_KEY] || [];
    downloadFile(`whatsapp-customers-${new Date().toISOString().slice(0, 10)}.csv`, localAdapter.toCsv(records), "text/csv;charset=utf-8");
  };

  $("exportJsonBtn").onclick = async () => {
    const localAdapter = WAT.crm.get("local");
    const data = await chrome.storage.local.get(localAdapter.STORAGE_KEY);
    const records = data[localAdapter.STORAGE_KEY] || [];
    downloadFile(`whatsapp-customers-${new Date().toISOString().slice(0, 10)}.json`, localAdapter.toJson(records), "application/json;charset=utf-8");
  };

  $("crmSearchInput").oninput = () => {
    crmPage = 1;
    renderLocalCrmList();
  };

  $("crmPageSize").onchange = () => {
    crmPageSize = parseInt($("crmPageSize").value, 10) || 10;
    crmPage = 1;
    renderLocalCrmList();
    $("crmLocalList").scrollTop = 0;
  };

  $("crmPrevBtn").onclick = () => {
    if (crmPage > 1) {
      crmPage--;
      renderLocalCrmList();
      $("crmLocalList").scrollTop = 0;
    }
  };

  $("crmNextBtn").onclick = () => {
    crmPage++;
    renderLocalCrmList();
    $("crmLocalList").scrollTop = 0;
  };

  $("openFullCrmBtn").onclick = () => {
    window.open(chrome.runtime.getURL("src/options/settings.html#crm"), "_blank");
  };

  if (location.hash === "#crm") {
    const crmTab = document.querySelector('.tabs button[data-tab="crm"]');
    crmTab?.click();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    const localAdapter = WAT.crm.get("local");
    if (area === "local" && changes[localAdapter.STORAGE_KEY]) {
      refreshLocalCrmStats();
    }
  });

  $("clearLocalBtn").onclick = async () => {
    if (!window.confirm(t("crmClearConfirm"))) return;
    const localAdapter = WAT.crm.get("local");
    await chrome.storage.local.remove(localAdapter.STORAGE_KEY);
    await refreshLocalCrmStats();
    $("crmStatus").textContent = t("statusSaved");
  };

  // Advanced / Security handlers
  $("advancedForm").onsubmit = async event => {
    event.preventDefault();
    try {
      const nextMode = $("credentialStorage").value;
      if (nextMode !== prefs.credentialStorage) {
        const secretKeys = [...WAT.providers.list().map(p => `apiKey:${p.id}`), "crmAuth"];
        await WAT.secrets.migrateSecrets(secretKeys, nextMode);
      }
      await chrome.storage.local.set({
        customPrompt: $("customPrompt").value.trim(),
        perChatLanguage: $("perChatLanguage").checked,
        credentialStorage: nextMode
      });
      prefs.credentialStorage = nextMode;
      prefs.customPrompt = $("customPrompt").value.trim();
      prefs.perChatLanguage = $("perChatLanguage").checked;
      await Promise.all([refreshKeyInfo($("providerId").value), refreshCrmTokenInfo()]);
      $("advancedStatus").textContent = t("statusSaved");
    } catch (error) {
      $("advancedStatus").textContent = error.message || t("statusLoadError");
    }
  };

  // Version & GitHub Update Check
  const REPO_RELEASES_API = "https://api.github.com/repos/dac-trade/dac-wa-copilot/releases/latest";
  const REPO_RELEASES_PAGE = "https://github.com/dac-trade/dac-wa-copilot/releases/latest";
  const currentVersion = chrome.runtime?.getManifest?.().version || "2.0.2";
  $("versionLabel").textContent = "v" + currentVersion;

  $("checkUpdateBtn").onclick = async () => {
    const btn = $("checkUpdateBtn");
    btn.disabled = true;
    $("updateBanner").hidden = true;
    $("updateStatus").textContent = t("updateChecking");
    try {
      const res = await fetch(REPO_RELEASES_API, {
        credentials: "omit",
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const latestTag = String(data.tag_name || "").trim();
      if (!latestTag) throw new Error("Missing tag");
      if (WAT.utils.compareVersions(latestTag, currentVersion) > 0) {
        $("updateStatus").textContent = "";
        const link = $("updateBannerLink");
        link.href = data.html_url || REPO_RELEASES_PAGE;
        link.textContent = t("updateAvailable", latestTag);
        $("updateBanner").hidden = false;
      } else {
        $("updateStatus").textContent = t("updateUpToDate", "v" + currentVersion);
      }
    } catch {
      $("updateStatus").textContent = t("updateCheckFailed");
    } finally {
      btn.disabled = false;
    }
  };

  init().catch(() => {
    $("translationStatus").textContent = t("statusLoadError");
  });
})();
