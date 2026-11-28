(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function formatTranscript(messages, maxChars = 8000) {
    const lines = [];
    let total = 0;
    // Keep most recent messages within budget
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      const speaker = m.direction === "out" ? "Me" : "Customer";
      const timePart = m.time ? `[${m.time}] ` : "";
      const line = `${timePart}${speaker}: ${String(m.text || "").trim()}`;
      if (!line) continue;
      if (total + line.length + 1 > maxChars && lines.length > 0) break;
      lines.unshift(line);
      total += line.length + 1;
    }
    return lines.join("\n");
  }

  function buildSummaryPrompt({ messages, previousMemory, uiLocale }) {
    const useZh = String(uiLocale || "").toLowerCase().startsWith("zh");
    const langInstruction = useZh
      ? "Write all extracted values in concise Simplified Chinese (keep product model numbers, currencies, and Incoterms like FOB/CIF/EXW as-is)."
      : "Write all extracted values in concise English (keep product model numbers, currencies, and Incoterms as-is).";

    const stageExamples = useZh
      ? '"新询盘" | "已报价" | "议价中" | "寄样中" | "待付款" | "已成交" | "待跟进"'
      : '"New Inquiry" | "Quoted" | "Negotiating" | "Sampling" | "Pending Payment" | "Closed Won" | "Follow-up"';

    const systemPrompt =
      "You are an expert foreign-trade sales assistant analyzing a WhatsApp conversation between a salesperson (Me) and a customer (Customer). " +
      "Extract key commercial memory so the salesperson can recall quotes, requirements, and status days later without scrolling.\n" +
      `${langInstruction}\n` +
      "If previous saved memory is provided, MERGE and PRESERVE earlier quotes/facts unless explicitly superseded, and add new details from the latest messages.\n" +
      "Return ONLY valid JSON with this exact schema (no markdown fences, no commentary):\n" +
      `{\n` +
      `  "stage": ${stageExamples},\n` +
      `  "summary": "1-2 sentence overview of where the conversation stands",\n` +
      `  "quotes": ["each quote given with product, unit price, currency, MOQ/terms, date if mentioned"],\n` +
      `  "products": ["interested products, models, quantities, specs"],\n` +
      `  "requirements": ["customer requirements, target price, delivery time, certifications, payment terms, concerns"],\n` +
      `  "nextAction": "single actionable next follow-up step",\n` +
      `  "contact": { "company": "", "email": "", "country": "" }\n` +
      `}\n` +
      "Use empty arrays [] or empty strings \"\" when information is not mentioned. Never fabricate prices or details.";

    const parts = [];
    if (previousMemory && typeof previousMemory === "object") {
      const prevClean = {
        stage: previousMemory.stage || "",
        summary: previousMemory.summary || "",
        quotes: Array.isArray(previousMemory.quotes) ? previousMemory.quotes : [],
        products: Array.isArray(previousMemory.products) ? previousMemory.products : [],
        requirements: Array.isArray(previousMemory.requirements) ? previousMemory.requirements : [],
        nextAction: previousMemory.nextAction || "",
        contact: previousMemory.contact || {}
      };
      parts.push("PREVIOUS SAVED MEMORY:\n" + JSON.stringify(prevClean, null, 2));
    }
    parts.push("RECENT WHATSAPP MESSAGES:\n" + formatTranscript(messages));
    return {
      systemPrompt,
      userText: parts.join("\n\n")
    };
  }

  function toStringArray(val) {
    if (Array.isArray(val)) {
      return val.map(item => String(item || "").trim()).filter(Boolean).slice(0, 12);
    }
    if (typeof val === "string" && val.trim()) {
      return [val.trim()];
    }
    return [];
  }

  function parseSummaryResponse(rawText, previousMemory) {
    const text = String(rawText || "").trim();
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    let candidate = fenced ? fenced[1].trim() : text;
    if (!candidate.startsWith("{")) {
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

    const preservedNotes = typeof previousMemory?.notes === "string" ? previousMemory.notes : "";
    const now = new Date().toISOString();

    if (!parsed || typeof parsed !== "object") {
      return {
        stage: previousMemory?.stage || "",
        summary: text.slice(0, 1200),
        quotes: Array.isArray(previousMemory?.quotes) ? previousMemory.quotes : [],
        products: Array.isArray(previousMemory?.products) ? previousMemory.products : [],
        requirements: Array.isArray(previousMemory?.requirements) ? previousMemory.requirements : [],
        nextAction: previousMemory?.nextAction || "",
        contact: {
          company: previousMemory?.contact?.company || "",
          email: previousMemory?.contact?.email || "",
          country: previousMemory?.contact?.country || ""
        },
        notes: preservedNotes,
        updatedAt: now
      };
    }

    return {
      stage: String(parsed.stage || "").trim().slice(0, 40),
      summary: String(parsed.summary || "").trim().slice(0, 1000),
      quotes: toStringArray(parsed.quotes),
      products: toStringArray(parsed.products),
      requirements: toStringArray(parsed.requirements),
      nextAction: String(parsed.nextAction || "").trim().slice(0, 300),
      contact: {
        company: String(parsed.contact?.company || previousMemory?.contact?.company || "").trim().slice(0, 200),
        email: String(parsed.contact?.email || previousMemory?.contact?.email || "").trim().slice(0, 254),
        country: String(parsed.contact?.country || previousMemory?.contact?.country || "").trim().slice(0, 100)
      },
      notes: preservedNotes,
      updatedAt: now
    };
  }

  function formatMemoryForCrm(memory) {
    if (!memory) return "";
    const lines = [];
    if (memory.stage) lines.push(`[阶段] ${memory.stage}`);
    if (memory.summary) lines.push(`[摘要] ${memory.summary}`);
    if (memory.quotes?.length) lines.push(`[报价] ${memory.quotes.join("；")}`);
    if (memory.products?.length) lines.push(`[产品] ${memory.products.join("；")}`);
    if (memory.requirements?.length) lines.push(`[需求/顾虑] ${memory.requirements.join("；")}`);
    if (memory.nextAction) lines.push(`[待办] ${memory.nextAction}`);
    if (memory.notes?.trim()) lines.push(`[备注] ${memory.notes.trim()}`);
    return lines.join("\n").slice(0, 4000);
  }

  WAT.summary = {
    formatTranscript,
    buildSummaryPrompt,
    parseSummaryResponse,
    formatMemoryForCrm
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.summary;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
