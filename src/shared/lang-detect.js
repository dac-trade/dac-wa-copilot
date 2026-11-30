(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function normalizeLangCode(code) {
    const raw = String(code || "").trim().toLowerCase().replace(/_/g, "-");
    if (!raw || raw === "und") return "";
    if (raw === "zh-hant" || raw === "zh-tw" || raw === "zh-hk" || raw === "zh-mo") return "zh-Hant";
    if (raw === "zh" || raw.startsWith("zh-")) return "zh";
    const base = raw.split("-")[0];
    const supported = WAT.prefs?.languages || {
      zh: 1, "zh-Hant": 1, en: 1, es: 1, fr: 1, de: 1, pt: 1, ja: 1,
      ko: 1, ar: 1, ru: 1, it: 1, vi: 1, id: 1, th: 1, tr: 1, hi: 1, nl: 1, pl: 1
    };
    return supported[base] ? base : "";
  }

  function heuristicDetect(text) {
    const s = String(text || "").trim();
    if (!s) return "";

    // 1. Distinct non-Latin scripts
    if (/[\u3040-\u30ff]/.test(s)) return "ja";
    if (/[\uac00-\ud7af\u1100-\u11ff]/.test(s)) return "ko";
    if (/[\u0600-\u06ff]/.test(s)) return "ar";
    if (/[\u0400-\u04ff]/.test(s)) return "ru";
    if (/[\u0e00-\u0e7f]/.test(s)) return "th";
    if (/[\u0900-\u097f]/.test(s)) return "hi";
    if (/[\u4e00-\u9fff]/.test(s)) return "zh";

    const lower = s.toLowerCase();

    // 2. Distinctive Latin diacritics & high-signal chat vocabulary
    const rules = [
      ["vi", /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỷỹ]|\b(?:cảm ơn|xin chào|báo giá|bao nhiêu)\b/i],
      ["pl", /[ąćęłńśźż]|\b(?:dziękuję|proszę|dzień dobry|cena)\b/i],
      ["tr", /[ğışçöü]|\b(?:merhaba|teşekkür|teşekkürler|fiyat|kargo|evet)\b/i],
      ["fr", /\b(?:merci|bonjour|bonsoir|salut|d'accord|demain|belgique|france|prix|livraison|commande|de rien|s'il vous plaît|très|je|vous|nous|avec|pour|c'est|voici|bien)\b|[œçàèùêîôû]/i],
      ["es", /[¿¡ñ]|\b(?:hola|gracias|buenos días|buenas tardes|precio|envío|cuánto|por favor|pedido|quiero|disponible|mañana|sí)\b/i],
      ["de", /[ßäöü]|\b(?:danke|bitte|hallo|guten tag|preis|lieferung|versand|bestellung|gerne|morgen|deutschland|vielen dank)\b/i],
      ["pt", /[ãõç]|\b(?:olá|obrigado|obrigada|preço|envio|quanto|por favor|pedido|amanhã|você|não|tudo bem|bom dia)\b/i],
      ["it", /\b(?:ciao|grazie|buongiorno|prezzo|spedizione|quanto|per favore|ordine|domani|va bene|prego|italia)\b/i],
      ["nl", /\b(?:bedankt|dank je|hallo|graag|prijs|verzending|bestelling|morgen|nederland|alstublieft|goedemorgen)\b/i],
      ["id", /\b(?:terima kasih|halo|selamat|harga|kirim|ongkir|pesan|berapa|bisa|tolong|sudah)\b/i]
    ];

    let bestLang = "";
    let bestScore = 0;
    for (const [lang, pattern] of rules) {
      const globalRe = new RegExp(pattern.source, "gi");
      const matches = lower.match(globalRe);
      const score = matches ? matches.length : 0;
      if (score > bestScore) {
        bestScore = score;
        bestLang = lang;
      }
    }
    if (bestLang && bestScore >= 1) return bestLang;

    if (/\b(?:hello|hi|thanks|thank you|price|quote|shipping|order|please|how much|moq|sample|tomorrow|delivery)\b/i.test(lower)) {
      return "en";
    }
    return "";
  }

  function pickBestLanguage({ cldResult, text, readLanguage } = {}) {
    const cleanText = String(text || "").trim();
    if (!cleanText) return "";

    let detected = "";
    const cldLangs = Array.isArray(cldResult?.languages) ? cldResult.languages : [];
    if (cldLangs.length > 0) {
      const top = cldLangs[0];
      const mapped = normalizeLangCode(top?.language);
      if (mapped && (cldResult.isReliable || (top.percentage || 0) >= 60)) {
        detected = mapped;
      }
    }

    if (!detected) {
      detected = heuristicDetect(cleanText);
    }

    if (!detected) return "";
    // Do not auto-switch reply language to the user's own reading language (e.g. zh)
    if (readLanguage && detected === readLanguage) return "";
    return detected;
  }

  WAT.langDetect = {
    normalizeLangCode,
    heuristicDetect,
    pickBestLanguage
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.langDetect;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
