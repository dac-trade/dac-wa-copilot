(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  const DEFAULT_PREFERENCES = {
    providerId: "deepseek",
    providerConfigs: {
      deepseek: { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-flash" },
      openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-6.2-sol" },
      qwen: { baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen3.5-flash" },
      moonshot: { baseUrl: "https://api.moonshot.cn/v1", model: "kimi-k3.1-pro-highspeed" },
      doubao: { baseUrl: "https://ark.cn-beijing.volces.com/api/v3", model: "doubao-seed-2-0-lite-260215" },
      gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-3.8-flash" },
      anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-haiku-5-5" },
      openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-6.2-sol" },
      deepl: { baseUrl: "https://api-free.deepl.com/v2", model: "" },
      ollama: { baseUrl: "http://localhost:11434/v1", model: "qwen3:8b" },
      custom: { baseUrl: "", model: "" }
    },
    readLanguage: "zh",
    replyLanguage: "en",
    autoRead: false,
    autoDraft: false,
    draftPosition: "above",
    customPrompt: "",
    credentialStorage: "local", // "local" | "session"
    perChatLanguage: true,
    chatLanguages: {}, // { [chatKey]: { readLanguage?, replyLanguage? } }
    chatMemories: {}, // { [chatKey]: { stage, summary, quotes, products, requirements, nextAction, contact, notes, updatedAt } }
    crmEnabled: true,
    crmAdapterId: "local", // "local" | "webhook"
    crmConfig: {
      endpoint: "",
      authType: "bearer", // "bearer" | "header" | "none"
      headerName: "X-API-Key",
      payloadTemplate: ""
    }
  };

  // [nativeLabel, englishName, deeplCode]
  const LANGUAGES = {
    zh: ["简体中文", "Simplified Chinese", "ZH-HANS"],
    "zh-Hant": ["繁體中文", "Traditional Chinese", "ZH-HANT"],
    en: ["English", "English", "EN-US"],
    es: ["Español", "Spanish", "ES"],
    fr: ["Français", "French", "FR"],
    de: ["Deutsch", "German", "DE"],
    pt: ["Português", "Portuguese", "PT-BR"],
    ja: ["日本語", "Japanese", "JA"],
    ko: ["한국어", "Korean", "KO"],
    ar: ["العربية", "Arabic", "AR"],
    ru: ["Русский", "Russian", "RU"],
    it: ["Italiano", "Italian", "IT"],
    vi: ["Tiếng Việt", "Vietnamese", ""],
    id: ["Bahasa Indonesia", "Indonesian", "ID"],
    th: ["ไทย", "Thai", ""],
    tr: ["Türkçe", "Turkish", "TR"],
    hi: ["हिन्दी", "Hindi", ""],
    nl: ["Nederlands", "Dutch", "NL"],
    pl: ["Polski", "Polish", "PL"]
  };

  function fillLanguages(select) {
    select.textContent = "";
    for (const [value, [label]] of Object.entries(LANGUAGES)) {
      select.add(new Option(label, value));
    }
  }

  function mergePreferences(stored) {
    const raw = stored || {};
    const mergedProviderConfigs = {};
    for (const [id, defaults] of Object.entries(DEFAULT_PREFERENCES.providerConfigs)) {
      mergedProviderConfigs[id] = {
        ...defaults,
        ...(raw.providerConfigs && raw.providerConfigs[id] ? raw.providerConfigs[id] : {})
      };
    }
    const providerId = mergedProviderConfigs[raw.providerId] ? raw.providerId : DEFAULT_PREFERENCES.providerId;
    return {
      ...DEFAULT_PREFERENCES,
      ...raw,
      providerId,
      providerConfigs: mergedProviderConfigs,
      crmConfig: {
        ...DEFAULT_PREFERENCES.crmConfig,
        ...(raw.crmConfig || {})
      },
      chatLanguages: {
        ...(raw.chatLanguages || {})
      },
      chatMemories: {
        ...(raw.chatMemories || {})
      }
    };
  }

  function resolveChatLanguages(prefs, chatKey) {
    const override = prefs.perChatLanguage && chatKey && prefs.chatLanguages?.[chatKey];
    return {
      readLanguage: override && LANGUAGES[override.readLanguage] ? override.readLanguage : prefs.readLanguage,
      replyLanguage: override && LANGUAGES[override.replyLanguage] ? override.replyLanguage : prefs.replyLanguage
    };
  }

  WAT.prefs = {
    defaults: DEFAULT_PREFERENCES,
    languages: LANGUAGES,
    fillLanguages,
    mergePreferences,
    resolveChatLanguages
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.prefs;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
