(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  const provider = {
    id: "deepl",
    name: "DeepL (Free / Pro)",
    shortName: "DeepL",
    keyUrl: "https://www.deepl.com/account/summary",
    requiresModel: false,
    supportsLLM: false,
    allowLocalHttp: false,
    isKeyOptional() {
      return false;
    },
    buildEndpoint(config, apiKey) {
      if (config?.baseUrl && String(config.baseUrl).trim()) {
        const base = String(config.baseUrl).trim().replace(/\/+$/, "");
        return base.endsWith("/translate") ? base : `${base}/translate`;
      }
      const isFree = String(apiKey || "").endsWith(":fx");
      return isFree ? "https://api-free.deepl.com/v2/translate" : "https://api.deepl.com/v2/translate";
    },
    async translate(req, config, apiKey, fetchImpl = fetch) {
      if (!apiKey) throw new Error("Please configure your DeepL API Key in Settings.");
      const endpoint = this.buildEndpoint(config, apiKey);
      const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: false });
      const langMeta = WAT.prefs?.languages?.[req.targetLang];
      const deeplTarget = langMeta?.[2];
      if (!deeplTarget) {
        throw new Error(`DeepL does not support target language "${req.targetEnglishName}".`);
      }

      let response;
      try {
        response = await fetchImpl(url.href, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          signal: req.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `DeepL-Auth-Key ${apiKey}`
          },
          body: JSON.stringify({
            text: [req.text],
            target_lang: deeplTarget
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
        throw new Error(WAT.providers.formatHttpError("DeepL", response.status, null, data.message));
      }
      const result = String(data.translations?.[0]?.text || "").trim();
      if (!result) throw new Error("DeepL returned an empty translation.");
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
