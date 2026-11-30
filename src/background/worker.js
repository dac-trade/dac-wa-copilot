importScripts(
  "../shared/preferences.js",
  "../shared/utils.js",
  "../shared/secrets.js",
  "../shared/lang-detect.js",
  "../shared/summary.js",
  "../shared/reply-suggest.js",
  "../providers/registry.js",
  "../providers/openai-compatible.js",
  "../providers/gemini.js",
  "../providers/anthropic.js",
  "../providers/deepl.js",
  "../crm/registry.js",
  "../crm/local.js",
  "../crm/webhook.js"
);

async function getPrefs() {
  const stored = await chrome.storage.local.get(null);
  return WAT.prefs.mergePreferences(stored);
}

function tMsg(key, substitutions, fallback) {
  const localized = chrome.i18n?.getMessage?.(key, substitutions);
  return localized || fallback;
}

async function handleTranslate(msg) {
  const source = typeof msg.text === "string" ? msg.text.trim() : "";
  if (!source || source.length > 12000) {
    throw new Error("Please provide 1 to 12,000 characters of text.");
  }
  if (!["read", "reply"].includes(msg.mode)) {
    throw new Error("Invalid translation mode.");
  }

  const prefs = await getPrefs();
  const providerId = msg.providerId || prefs.providerId;
  const provider = WAT.providers.get(providerId);
  if (!provider) {
    throw new Error(`Unknown translation provider: ${providerId}`);
  }

  const providerConfig = prefs.providerConfigs?.[providerId] || {};
  const language = msg.language || (msg.mode === "read" ? prefs.readLanguage : prefs.replyLanguage);
  const langMeta = WAT.prefs.languages[language];
  if (!langMeta) {
    throw new Error("Unsupported target language. Please re-select in Settings.");
  }

  const apiKey = await WAT.secrets.getSecret(`apiKey:${providerId}`, prefs.credentialStorage);
  if (!apiKey && !provider.isKeyOptional(providerConfig)) {
    throw new Error("Please open extension Settings and enter your API Key.");
  }

  const endpoint = provider.buildEndpoint(providerConfig, apiKey);
  const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: provider.allowLocalHttp });
  const hasPerm = await chrome.permissions.contains({ origins: [url.origin + "/*"] });
  if (!hasPerm) {
    throw new Error(`Permission required for ${url.origin}. Please re-save in Settings.`);
  }

  return provider.translate(
    {
      text: source,
      mode: msg.mode,
      targetLang: language,
      targetEnglishName: langMeta[1],
      customPrompt: prefs.customPrompt,
      signal: AbortSignal.timeout(30000)
    },
    providerConfig,
    apiKey || ""
  );
}

async function handleCreateCustomer(msg) {
  const prefs = await getPrefs();
  if (!prefs.crmEnabled) {
    throw new Error("Customer CRM feature is disabled in Settings.");
  }
  if (!/^[a-f0-9-]{36}$/i.test(msg.requestId || "")) {
    throw new Error("Invalid request ID. Please reopen the customer form.");
  }

  const customer = WAT.crm.sanitizeCustomer(msg.customer);
  const adapterId = prefs.crmAdapterId || "local";
  const adapter = WAT.crm.get(adapterId);
  if (!adapter) {
    throw new Error(`Unknown CRM adapter: ${adapterId}`);
  }

  if (adapterId === "local") {
    return adapter.saveCustomer({
      customer,
      chatKey: typeof msg.chatKey === "string" ? msg.chatKey : "",
      existingCustomerId: typeof msg.existingCustomerId === "string" ? msg.existingCustomerId : "",
      storage: chrome.storage.local
    });
  }

  const crmAuth = await WAT.secrets.getSecret("crmAuth", prefs.credentialStorage);
  const endpoint = String(prefs.crmConfig?.endpoint || "").trim();
  const token = crmAuth && crmAuth.endpoint === endpoint ? crmAuth.token : "";

  const result = await adapter.saveCustomer({
    customer,
    config: prefs.crmConfig,
    token,
    requestId: msg.requestId,
    destination: msg.destination,
    isUpdate: Boolean(msg.isUpdate),
    remoteCustomerId: typeof msg.remoteCustomerId === "string" ? msg.remoteCustomerId : "",
    checkPermission: originPattern => chrome.permissions.contains({ origins: [originPattern] })
  });

  // Sync latest profile into local cache so reopening modal & local time pill stay up to date
  try {
    const localAdapter = WAT.crm.get("local");
    if (localAdapter) {
      await localAdapter.saveCustomer({
        customer,
        chatKey: typeof msg.chatKey === "string" ? msg.chatKey : "",
        existingCustomerId: typeof msg.existingCustomerId === "string" ? msg.existingCustomerId : "",
        remoteId: result?.customerId || "",
        upsert: true,
        storage: chrome.storage.local
      });
    }
  } catch {}

  return result;
}

async function handleLookupCustomer(msg) {
  const prefs = await getPrefs();
  if (!prefs.crmEnabled || prefs.crmAdapterId !== "webhook") {
    return { found: false };
  }
  const phone = WAT.utils.normalizePhone(msg.whatsapp);
  if (!phone) return { found: false };

  const adapter = WAT.crm.get("webhook");
  if (!adapter || typeof adapter.lookupCustomer !== "function") {
    return { found: false };
  }

  const crmAuth = await WAT.secrets.getSecret("crmAuth", prefs.credentialStorage);
  const endpoint = String(prefs.crmConfig?.endpoint || "").trim();
  const token = crmAuth && crmAuth.endpoint === endpoint ? crmAuth.token : "";

  const result = await adapter.lookupCustomer({
    whatsapp: phone,
    config: prefs.crmConfig,
    token,
    checkPermission: originPattern => chrome.permissions.contains({ origins: [originPattern] })
  });

  // Cache cloud CRM record locally so other features (local time pill, reopening modal) stay synced
  if (result?.found && result.customer) {
    try {
      const localAdapter = WAT.crm.get("local");
      if (localAdapter) {
        const syncedCustomer = WAT.crm.sanitizeCustomer(result.customer);
        await localAdapter.saveCustomer({
          customer: syncedCustomer,
          chatKey: typeof msg.chatKey === "string" ? msg.chatKey : "",
          remoteId: result.customerId || "",
          upsert: true,
          storage: chrome.storage.local
        });
      }
    } catch {}
  }

  return result;
}

async function handleSummarizeChat(msg) {
  const messages = Array.isArray(msg.messages) ? msg.messages : [];
  if (messages.length === 0) {
    throw new Error("No messages found in the current chat to summarize.");
  }

  const prefs = await getPrefs();
  const providerId = prefs.providerId;
  const provider = WAT.providers.get(providerId);
  if (!provider) {
    throw new Error(`Unknown provider: ${providerId}`);
  }
  if (!WAT.providers.getCapabilities(provider).aiAssistant) {
    const pName = provider.shortName || provider.name || providerId;
    throw new Error(
      tMsg(
        "errMemoryUnsupported",
        pName,
        `AI Customer Memory requires an LLM provider (e.g. DeepSeek, Doubao, OpenAI, Qwen, Gemini, Claude). ${pName} only supports translation.`
      )
    );
  }

  const providerConfig = prefs.providerConfigs?.[providerId] || {};
  const apiKey = await WAT.secrets.getSecret(`apiKey:${providerId}`, prefs.credentialStorage);
  if (!apiKey && !provider.isKeyOptional(providerConfig)) {
    throw new Error("Please open extension Settings and enter your API Key.");
  }

  const endpoint = provider.buildEndpoint(providerConfig, apiKey);
  const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: provider.allowLocalHttp });
  const hasPerm = await chrome.permissions.contains({ origins: [url.origin + "/*"] });
  if (!hasPerm) {
    throw new Error(`Permission required for ${url.origin}. Please re-save in Settings.`);
  }

  const uiLocale = chrome.i18n?.getUILanguage?.() || "en";
  const { systemPrompt, userText } = WAT.summary.buildSummaryPrompt({
    messages,
    previousMemory: msg.previousMemory || null,
    uiLocale
  });

  const raw = await provider.translate(
    {
      text: userText,
      systemPrompt,
      signal: AbortSignal.timeout(45000)
    },
    providerConfig,
    apiKey || ""
  );

  const memory = WAT.summary.parseSummaryResponse(raw.text, msg.previousMemory || null);
  return { memory };
}

async function handleSuggestReplies(msg) {
  const messages = Array.isArray(msg.messages) ? msg.messages : [];
  if (messages.length === 0 && !String(msg.intent || "").trim()) {
    throw new Error("No recent messages found in this chat. Enter an intent or open an active conversation.");
  }

  const prefs = await getPrefs();
  const providerId = prefs.providerId;
  const provider = WAT.providers.get(providerId);
  if (!provider) {
    throw new Error(`Unknown provider: ${providerId}`);
  }
  if (!WAT.providers.getCapabilities(provider).aiAssistant) {
    const pName = provider.shortName || provider.name || providerId;
    throw new Error(
      tMsg(
        "errSuggestUnsupported",
        pName,
        `AI Reply Suggestions require an LLM provider (e.g. DeepSeek, Doubao, OpenAI, Qwen, Gemini, Claude). ${pName} only supports translation.`
      )
    );
  }

  const providerConfig = prefs.providerConfigs?.[providerId] || {};
  const apiKey = await WAT.secrets.getSecret(`apiKey:${providerId}`, prefs.credentialStorage);
  if (!apiKey && !provider.isKeyOptional(providerConfig)) {
    throw new Error("Please open extension Settings and enter your API Key.");
  }

  const endpoint = provider.buildEndpoint(providerConfig, apiKey);
  const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: provider.allowLocalHttp });
  const hasPerm = await chrome.permissions.contains({ origins: [url.origin + "/*"] });
  if (!hasPerm) {
    throw new Error(`Permission required for ${url.origin}. Please re-save in Settings.`);
  }

  const replyLang = msg.replyLanguage || prefs.replyLanguage;
  const readLang = msg.readLanguage || prefs.readLanguage;
  const replyLangName = WAT.prefs.languages[replyLang]?.[1] || "English";
  const readLangName = WAT.prefs.languages[readLang]?.[1] || "Simplified Chinese";
  const uiLocale = chrome.i18n?.getUILanguage?.() || "en";

  const { systemPrompt, userText } = WAT.replySuggest.buildReplySuggestPrompt({
    messages,
    memory: msg.memory || null,
    replyLanguageName: replyLangName,
    readLanguageName: readLangName,
    intent: msg.intent || "",
    customPrompt: prefs.customPrompt,
    uiLocale
  });

  const raw = await provider.translate(
    {
      text: userText,
      systemPrompt,
      signal: AbortSignal.timeout(45000)
    },
    providerConfig,
    apiKey || ""
  );

  const suggestions = WAT.replySuggest.parseReplySuggestions(raw.text);
  if (!suggestions.length) {
    throw new Error("Model did not return reply suggestions. Please retry.");
  }
  return { suggestions };
}

async function handleTranscribeVoice(msg) {
  const audioBase64 = typeof msg.audioBase64 === "string" ? msg.audioBase64.trim() : "";
  if (!audioBase64) throw new Error("No audio data captured.");
  if (audioBase64.length > 16 * 1024 * 1024) {
    throw new Error("Voice message is too large (over 12 MB).");
  }

  const prefs = await getPrefs();
  const providerId = prefs.providerId;
  const provider = WAT.providers.get(providerId);
  if (!provider) throw new Error(`Unknown provider: ${providerId}`);

  const canGemini = typeof provider.transcribeAndTranslate === "function";
  const canOpenAI = Boolean(provider.supportsAudioTranscribe && typeof provider.transcribeAudio === "function");
  if (!canGemini && !canOpenAI) {
    const pName = provider.shortName || provider.name || providerId;
    throw new Error(
      tMsg(
        "errVoiceUnsupported",
        pName,
        `${pName} does not support voice transcription & translation. Please switch to Google Gemini or OpenAI in Settings → Translation.`
      )
    );
  }

  const providerConfig = prefs.providerConfigs?.[providerId] || {};
  const apiKey = await WAT.secrets.getSecret(`apiKey:${providerId}`, prefs.credentialStorage);
  if (!apiKey && !provider.isKeyOptional(providerConfig)) {
    throw new Error("Please open extension Settings and enter your API Key.");
  }

  const endpoint = provider.buildEndpoint(providerConfig, apiKey);
  const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: provider.allowLocalHttp });
  const hasPerm = await chrome.permissions.contains({ origins: [url.origin + "/*"] });
  if (!hasPerm) {
    throw new Error(`Permission required for ${url.origin}. Please re-save in Settings.`);
  }

  const language = msg.language || prefs.readLanguage;
  const targetEnglishName = WAT.prefs.languages[language]?.[1] || "Simplified Chinese";
  const mimeType = String(msg.mimeType || "audio/ogg").split(";")[0].trim() || "audio/ogg";

  if (canGemini) {
    return provider.transcribeAndTranslate(
      {
        audioBase64,
        mimeType,
        targetEnglishName,
        customPrompt: prefs.customPrompt,
        signal: AbortSignal.timeout(45000)
      },
      providerConfig,
      apiKey || ""
    );
  }

  const { transcript } = await provider.transcribeAudio(
    { audioBase64, mimeType, signal: AbortSignal.timeout(45000) },
    providerConfig,
    apiKey || ""
  );
  const translated = await provider.translate(
    {
      text: transcript,
      mode: "read",
      targetLang: language,
      targetEnglishName,
      customPrompt: prefs.customPrompt,
      signal: AbortSignal.timeout(30000)
    },
    providerConfig,
    apiKey || ""
  );
  return { transcript, translation: translated.text };
}

async function handleDetectLanguage(msg) {
  const sample = String(msg.text || "").trim().slice(0, 2000);
  if (!sample) return { language: "" };
  let cldResult = null;
  try {
    if (chrome.i18n && typeof chrome.i18n.detectLanguage === "function") {
      cldResult = await chrome.i18n.detectLanguage(sample);
    }
  } catch {
    cldResult = null;
  }
  const language = WAT.langDetect.pickBestLanguage({
    cldResult,
    text: sample,
    readLanguage: msg.readLanguage || ""
  });
  return { language };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;

  const isWhatsApp =
    sender.url?.startsWith("https://web.whatsapp.com/") && sender.frameId === 0;
  const isExtensionPage = sender.url?.startsWith(chrome.runtime.getURL(""));

  let task;
  if (isWhatsApp) {
    if (message.kind === "settings") task = chrome.runtime.openOptionsPage();
    else if (message.kind === "translate") task = handleTranslate(message);
    else if (message.kind === "summarizeChat") task = handleSummarizeChat(message);
    else if (message.kind === "suggestReplies") task = handleSuggestReplies(message);
    else if (message.kind === "transcribeVoice") task = handleTranscribeVoice(message);
    else if (message.kind === "detectLanguage") task = handleDetectLanguage(message);
    else if (message.kind === "createCustomer") task = handleCreateCustomer(message);
    else if (message.kind === "lookupCustomer") task = handleLookupCustomer(message);
    else return;
  } else if (isExtensionPage && message.kind === "testTranslate") {
    task = handleTranslate({
      text: "Hello, how can I help you today?",
      mode: "read",
      language: message.language,
      providerId: message.providerId
    });
  } else {
    return;
  }

  task.then(
    result => respond({ ok: true, ...(result && typeof result === "object" ? result : {}) }),
    error => respond({ ok: false, error: error?.message || "Unexpected error" })
  );
  return true;
});
