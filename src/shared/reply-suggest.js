(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function buildReplySuggestPrompt({
    messages,
    memory,
    replyLanguageName,
    readLanguageName,
    intent,
    customPrompt,
    uiLocale
  }) {
    const useZh = String(uiLocale || "").toLowerCase().startsWith("zh");
    const labelExample = useZh
      ? '"专业推进" / "灵活协商" / "简短礼貌"'
      : '"Professional" / "Flexible" / "Concise"';
    const sameLang = replyLanguageName === readLanguageName;

    let systemPrompt =
      "You are an experienced, natural-sounding international trade & B2B sales specialist drafting WhatsApp replies for the salesperson (Me) to send to the customer (Customer).\n" +
      `Draft 3 distinct, ready-to-send reply options in ${replyLanguageName} based on the conversation context.\n` +
      "Rules:\n" +
      "- Sound like a real human chatting on WhatsApp (concise, warm, professional, no robotic email headers like 'Dear Sir/Madam' or 'Best regards').\n" +
      "- Respect any previously quoted prices, product specs, or floor-price notes in the saved customer memory. Never fabricate prices or promises not supported by context.\n" +
      "- Offer 3 genuinely different angles (e.g. direct/professional, consultative/question-asking, concise/friendly).\n" +
      `- Write each option's short strategy label in ${useZh ? "Simplified Chinese" : "English"} (e.g. ${labelExample}).\n` +
      (sameLang
        ? '- Leave "translation" as an empty string "".\n'
        : `- Provide a clear meaning translation of each reply in ${readLanguageName} under "translation" so the salesperson can verify before sending.\n`) +
      "Return ONLY valid JSON with this exact schema (no markdown fences, no commentary):\n" +
      '{\n  "suggestions": [\n    { "label": "short strategy tag", "reply": "ready-to-send message", "translation": "meaning in reading language" }\n  ]\n}';

    const extra = typeof customPrompt === "string" ? customPrompt.trim() : "";
    if (extra) {
      systemPrompt += "\nAdditional user tone / glossary instructions:\n" + extra.slice(0, 1200);
    }

    const parts = [];
    if (memory && typeof memory === "object") {
      const memSnapshot = {
        stage: memory.stage || "",
        quotes: Array.isArray(memory.quotes) ? memory.quotes : [],
        products: Array.isArray(memory.products) ? memory.products : [],
        requirements: Array.isArray(memory.requirements) ? memory.requirements : [],
        notes: memory.notes || ""
      };
      const hasMem =
        memSnapshot.stage ||
        memSnapshot.quotes.length ||
        memSnapshot.products.length ||
        memSnapshot.requirements.length ||
        memSnapshot.notes;
      if (hasMem) {
        parts.push("SAVED CUSTOMER MEMORY (including internal notes/floor price — do not reveal internal notes verbatim):\n" + JSON.stringify(memSnapshot, null, 2));
      }
    }

    const transcript = WAT.summary
      ? WAT.summary.formatTranscript(messages, 6500)
      : messages.map(m => `${m.direction === "out" ? "Me" : "Customer"}: ${m.text}`).join("\n");
    parts.push("RECENT WHATSAPP CONVERSATION:\n" + transcript);

    const userIntent = typeof intent === "string" ? intent.trim() : "";
    if (userIntent) {
      parts.push("SALESPERSON'S SPECIFIC INTENT FOR THIS REPLY:\n" + userIntent.slice(0, 800));
    }

    return {
      systemPrompt,
      userText: parts.join("\n\n")
    };
  }

  function parseReplySuggestions(rawText) {
    const text = String(rawText || "").trim();
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    let candidate = fenced ? fenced[1].trim() : text;
    if (!candidate.startsWith("{") && !candidate.startsWith("[")) {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start !== -1 && end > start) candidate = candidate.slice(start, end + 1);
    }

    let parsed = null;
    try {
      parsed = JSON.parse(candidate);
    } catch {
      parsed = null;
    }

    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.suggestions)
        ? parsed.suggestions
        : null;

    if (list && list.length > 0) {
      const cleaned = list
        .map((item, idx) => ({
          label: String(item?.label || `Option ${idx + 1}`).trim().slice(0, 40),
          reply: String(item?.reply || "").trim().slice(0, 3000),
          translation: String(item?.translation || "").trim().slice(0, 3000)
        }))
        .filter(item => item.reply)
        .slice(0, 4);
      if (cleaned.length > 0) return cleaned;
    }

    if (text) {
      return [{ label: "AI", reply: text.slice(0, 3000), translation: "" }];
    }
    return [];
  }

  WAT.replySuggest = {
    buildReplySuggestPrompt,
    parseReplySuggestions
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.replySuggest;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
