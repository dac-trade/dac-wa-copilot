(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  const provider = {
    id: "anthropic",
    name: "Anthropic Claude",
    shortName: "Claude",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-haiku-5-5",
    models: [
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (Recommended)" },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
      { id: "claude-opus-5-5", label: "Claude Opus 5.5 (Flagship)" }
    ],
    keyUrl: "https://console.anthropic.com/settings/keys",
    requiresModel: true,
    allowLocalHttp: false,
    isKeyOptional() {
      return false;
    },
    buildEndpoint(config) {
      const base = String(config?.baseUrl || "https://api.anthropic.com/v1").trim().replace(/\/+$/, "");
      if (base.endsWith("/messages")) return base;
      return `${base}/messages`;
    },
    async translate(req, config, apiKey, fetchImpl = fetch) {
      const endpoint = this.buildEndpoint(config);
      const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: false });
      const model = String(config?.model || "").trim();
      if (!model) throw new Error("Please specify a Claude model name in Settings.");
      if (!apiKey) throw new Error("Please configure your Anthropic API Key in Settings.");

      const systemPrompt = req.systemPrompt || WAT.providers.buildSystemPrompt(req.targetEnglishName, req.customPrompt);
      let response;
      try {
        response = await fetchImpl(url.href, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          signal: req.signal,
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true"
          },
          body: JSON.stringify({
            model,
            max_tokens: 4096,
            system: systemPrompt,
            messages: [{ role: "user", content: req.text }]
          })
        });
      } catch (error) {
        throw new Error(
          error.name === "TimeoutError"
            ? "Request timed out. Please retry or shorten the text."
            : `Unable to reach ${url.origin}. Please check your network.`
        );
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          WAT.providers.formatHttpError("Anthropic", response.status, data.error?.type, data.error?.message)
        );
      }
      const result = (data.content || [])
        .filter(block => block.type === "text")
        .map(block => block.text)
        .join("\n")
        .trim();
      if (!result) throw new Error("Claude returned an empty translation.");
      return { text: result };
    }
  };

  if (WAT.providers && typeof WAT.providers.register === "function") {
    WAT.providers.register(provider);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = provider;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
