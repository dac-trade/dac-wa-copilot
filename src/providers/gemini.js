(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  const provider = {
    id: "gemini",
    name: "Google Gemini",
    shortName: "Gemini",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-3.8-flash",
    models: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Recommended)" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra Fast)" },
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
      { id: "gemini-4-neon", label: "Gemini 4 Neon (Frontier)" }
    ],
    keyUrl: "https://aistudio.google.com/apikey",
    requiresModel: true,
    allowLocalHttp: false,
    isKeyOptional() {
      return false;
    },
    buildEndpoint(config) {
      const base = String(config?.baseUrl || "https://generativelanguage.googleapis.com/v1beta").trim().replace(/\/+$/, "");
      const model = encodeURIComponent(String(config?.model || "gemini-3.8-flash").trim());
      return `${base}/models/${model}:generateContent`;
    },
    async translate(req, config, apiKey, fetchImpl = fetch) {
      const endpoint = this.buildEndpoint(config);
      const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: false });
      const model = String(config?.model || "").trim();
      if (!model) throw new Error("Please specify a Gemini model name in Settings.");
      if (!apiKey) throw new Error("Please configure your Gemini API Key in Settings.");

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
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: req.text }] }]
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
          WAT.providers.formatHttpError("Gemini", response.status, data.error?.status, data.error?.message)
        );
      }
      const result = (data.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || "")
        .join("\n")
        .trim();
      if (!result) throw new Error("Gemini returned an empty translation.");
      return { text: result };
    },
    async transcribeAndTranslate(req, config, apiKey, fetchImpl = fetch) {
      const endpoint = this.buildEndpoint(config);
      const url = WAT.utils.validateEndpointUrl(endpoint, { allowLocalHttp: false });
      if (!apiKey) throw new Error("Please configure your Gemini API Key in Settings.");

      const prompt =
        `Listen to this WhatsApp voice message carefully.\n` +
        `1. Transcribe the exact spoken words in their original language under "transcript".\n` +
        `2. Translate the message naturally into ${req.targetEnglishName} under "translation" (if already in ${req.targetEnglishName}, reproduce it cleanly).\n` +
        `Return ONLY valid JSON: {"transcript":"...","translation":"..."}`;

      let response;
      try {
        response = await fetchImpl(url.href, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          signal: req.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: req.mimeType || "audio/ogg",
                      data: req.audioBase64
                    }
                  }
                ]
              }
            ]
          })
        });
      } catch (error) {
        throw new Error(
          error.name === "TimeoutError"
            ? "Voice transcription timed out. Please retry."
            : `Unable to reach ${url.origin}. Please check your network.`
        );
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          WAT.providers.formatHttpError("Gemini", response.status, data.error?.status, data.error?.message)
        );
      }
      const raw = (data.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || "")
        .join("\n")
        .trim();
      if (!raw) throw new Error("Gemini returned an empty transcription.");

      const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidate = fenced ? fenced[1].trim() : raw;
      try {
        const parsed = JSON.parse(candidate.slice(candidate.indexOf("{"), candidate.lastIndexOf("}") + 1));
        return {
          transcript: String(parsed.transcript || "").trim(),
          translation: String(parsed.translation || "").trim()
        };
      } catch {
        return { transcript: "", translation: raw };
      }
    }
  };

  if (WAT.providers && typeof WAT.providers.register === "function") {
    WAT.providers.register(provider);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = provider;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
