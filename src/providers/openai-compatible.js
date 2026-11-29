(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function createOpenAICompatibleProvider({
    id,
    name,
    shortName,
    defaultBaseUrl,
    defaultModel,
    models = [],
    keyUrl = "",
    allowLocalHttp = false,
    keyOptional = false,
    expandAdvanced = false,
    supportsAudioTranscribe = false
  }) {
    return {
      id,
      name,
      shortName: shortName || name,
      defaultBaseUrl,
      defaultModel,
      models,
      keyUrl,
      requiresModel: true,
      allowLocalHttp,
      expandAdvanced,
      supportsAudioTranscribe,
      isKeyOptional(config) {
        if (keyOptional) return true;
        const url = String(config?.baseUrl || defaultBaseUrl || "").trim();
        return allowLocalHttp && /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?/i.test(url);
      },
      buildEndpoint(config) {
        const base = String(config?.baseUrl || defaultBaseUrl || "").trim().replace(/\/+$/, "");
        if (!base) throw new Error("Please enter an API Base URL in Settings.");
        if (base.endsWith("/chat/completions")) return base;
        return `${base}/chat/completions`;
      },
      async translate(req, config, apiKey, fetchImpl = fetch) {
        const endpoint = this.buildEndpoint(config);
        const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp });
        const model = String(config?.model || defaultModel || "").trim();
        if (!model) throw new Error("Please specify a model name in Settings.");
        if (!apiKey && !this.isKeyOptional(config)) {
          throw new Error(`Please enter your ${shortName || name} API Key in Settings.`);
        }

        const headers = { "Content-Type": "application/json" };
        if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

        const systemPrompt = req.systemPrompt || WAT.providers.buildSystemPrompt(req.targetEnglishName, req.customPrompt);
        let response;
        try {
          response = await fetchImpl(url.href, {
            method: "POST",
            credentials: "omit",
            redirect: "error",
            signal: req.signal,
            headers,
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: req.text }
              ]
            })
          });
        } catch (error) {
          throw new Error(
            error.name === "TimeoutError"
              ? "Request timed out. Please retry or shorten the text."
              : `Unable to reach ${url.origin}. Please check network and host permissions.`
          );
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            WAT.providers.formatHttpError(shortName || name, response.status, data.error?.code, data.error?.message)
          );
        }

        const content = data.choices?.[0]?.message?.content;
        const result = Array.isArray(content)
          ? content.map(part => (typeof part === "string" ? part : part?.text || "")).join("\n").trim()
          : String(content || "").trim();
        if (!result) throw new Error("Model returned an empty translation.");
        return { text: result };
      },
      async transcribeAudio(req, config, apiKey, fetchImpl = fetch) {
        const base = String(config?.baseUrl || defaultBaseUrl || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
        if (!base) throw new Error("Please enter an API Base URL in Settings.");
        const url = WAT.utils.validateEndpointUrl(`${base}/audio/transcriptions`, { allowLocalHttp });
        if (!apiKey && !this.isKeyOptional(config)) {
          throw new Error(`Please enter your ${shortName || name} API Key in Settings.`);
        }

        const binary = atob(req.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const mime = req.mimeType || "audio/ogg";
        const ext = mime.includes("mp4") || mime.includes("m4a") ? "m4a" : mime.includes("mpeg") || mime.includes("mp3") ? "mp3" : mime.includes("webm") ? "webm" : "ogg";
        const formData = new FormData();
        formData.append("file", new Blob([bytes], { type: mime }), `voice.${ext}`);
        formData.append("model", "whisper-1");

        const headers = {};
        if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

        let response;
        try {
          response = await fetchImpl(url.href, {
            method: "POST",
            credentials: "omit",
            redirect: "error",
            signal: req.signal,
            headers,
            body: formData
          });
        } catch (error) {
          throw new Error(
            error.name === "TimeoutError"
              ? "Voice transcription timed out. Please retry."
              : `Unable to reach ${url.origin}. Please check network and host permissions.`
          );
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            WAT.providers.formatHttpError(shortName || name, response.status, data.error?.code, data.error?.message)
          );
        }
        const transcript = String(data.text || "").trim();
        if (!transcript) throw new Error("Empty audio transcription returned.");
        return { transcript };
      }
    };
  }

  const BUILTIN_COMPAT = [
    {
      id: "deepseek",
      name: "DeepSeek",
      shortName: "DeepSeek",
      defaultBaseUrl: "https://api.deepseek.com/v1",
      defaultModel: "deepseek-flash",
      models: [
        { id: "deepseek-flash", label: "DeepSeek Flash (V4.1 · Recommended)" },
        { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro" }
      ],
      keyUrl: "https://platform.deepseek.com/api_keys"
    },
    {
      id: "openai",
      name: "OpenAI (ChatGPT)",
      shortName: "OpenAI",
      defaultBaseUrl: "https://api.openai.com/v1",
      defaultModel: "gpt-6.2-sol",
      models: [
        { id: "gpt-6.2-sol", label: "GPT-6.2 Sol (Recommended)" },
        { id: "gpt-6-luna", label: "GPT-6 Luna (Fast & Low Cost)" },
        { id: "gpt-6.1-terra", label: "GPT-6.1 Terra" },
        { id: "gpt-6.2-astra", label: "GPT-6.2 Astra (Flagship)" }
      ],
      keyUrl: "https://platform.openai.com/api-keys",
      supportsAudioTranscribe: true
    },
    {
      id: "qwen",
      name: "通义千问 Qwen (阿里云百炼)",
      shortName: "Qwen",
      defaultBaseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      defaultModel: "qwen3.5-flash",
      models: [
        { id: "qwen3.5-flash", label: "Qwen 3.5 Flash (Recommended)" },
        { id: "qwen3.7-plus", label: "Qwen 3.7 Plus" },
        { id: "qwen3.8-max", label: "Qwen 3.8 Max (Flagship)" }
      ],
      keyUrl: "https://bailian.console.aliyun.com/"
    },
    {
      id: "moonshot",
      name: "Kimi (Moonshot)",
      shortName: "Kimi",
      defaultBaseUrl: "https://api.moonshot.cn/v1",
      defaultModel: "kimi-k3.1-pro-highspeed",
      models: [
        { id: "kimi-k3.1-pro-highspeed", label: "Kimi K3.1 Pro Highspeed (Recommended)" },
        { id: "kimi-k3.1-pro", label: "Kimi K3.1 Pro (Flagship)" },
        { id: "kimi-k3", label: "Kimi K3" }
      ],
      keyUrl: "https://platform.kimi.ai/console/api-keys"
    },
    {
      id: "doubao",
      name: "豆包 Doubao (火山方舟)",
      shortName: "豆包",
      defaultBaseUrl: "https://ark.cn-beijing.volces.com/api/v3",
      defaultModel: "doubao-seed-2-0-lite-260215",
      models: [
        { id: "doubao-seed-2-0-lite-260215", label: "Doubao Seed 2.0 Lite (Recommended)" },
        { id: "doubao-seed-2-0-mini-260215", label: "Doubao Seed 2.0 Mini (Ultra Fast)" },
        { id: "doubao-seed-2-0-pro-260215", label: "Doubao Seed 2.0 Pro (Flagship)" }
      ],
      keyUrl: "https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey"
    },
    {
      id: "openrouter",
      name: "OpenRouter",
      shortName: "OpenRouter",
      defaultBaseUrl: "https://openrouter.ai/api/v1",
      defaultModel: "openai/gpt-6.2-sol",
      models: [
        { id: "openai/gpt-6.2-sol", label: "OpenAI GPT-6.2 Sol" },
        { id: "deepseek/deepseek-flash", label: "DeepSeek Flash" },
        { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash" },
        { id: "anthropic/claude-haiku-5-5", label: "Claude Haiku 5.5" }
      ],
      keyUrl: "https://openrouter.ai/keys"
    },
    {
      id: "ollama",
      name: "Ollama (本地模型 / Local)",
      shortName: "Ollama",
      defaultBaseUrl: "http://localhost:11434/v1",
      defaultModel: "qwen3:8b",
      models: [
        { id: "qwen3:8b", label: "Qwen 3 8B" },
        { id: "llama4:latest", label: "Llama 4" },
        { id: "gemma3:4b", label: "Gemma 3 4B" }
      ],
      allowLocalHttp: true,
      keyOptional: true,
      expandAdvanced: true
    },
    {
      id: "custom",
      name: "自定义 OpenAI 兼容接口 (Custom)",
      shortName: "Custom",
      defaultBaseUrl: "",
      defaultModel: "",
      models: [],
      allowLocalHttp: true,
      expandAdvanced: true,
      supportsAudioTranscribe: true
    }
  ];

  const providers = BUILTIN_COMPAT.map(createOpenAICompatibleProvider);
  if (WAT.providers && typeof WAT.providers.register === "function") {
    for (const p of providers) WAT.providers.register(p);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { createOpenAICompatibleProvider, providers };
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
