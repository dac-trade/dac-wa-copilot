(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  const BACKUP_SCHEMA = "dac-wa-copilot-backup";
  const BACKUP_VERSION = 1;

  // Keys safe to export/import (EXPLICITLY excludes apiKey:* and crmAuth secrets!)
  const SAFE_PREF_KEYS = [
    "readLanguage",
    "replyLanguage",
    "autoRead",
    "autoDraft",
    "draftPosition",
    "customPrompt",
    "perChatLanguage",
    "chatLanguages",
    "chatMemories",
    "crmEnabled",
    "crmAdapterId",
    "crmConfig",
    "crmLocalRecords"
  ];

  function buildBackupPayload(storedData, extensionVersion = "2.2.0") {
    const data = {};
    for (const key of SAFE_PREF_KEYS) {
      if (storedData && storedData[key] !== undefined) {
        data[key] = storedData[key];
      }
    }
    return {
      schema: BACKUP_SCHEMA,
      version: BACKUP_VERSION,
      extensionVersion,
      exportedAt: new Date().toISOString(),
      note: "API keys and CRM access tokens are intentionally excluded for security.",
      data
    };
  }

  function parseBackupJson(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(String(rawText || ""));
    } catch {
      throw new Error("Invalid JSON backup file.");
    }
    if (!parsed || parsed.schema !== BACKUP_SCHEMA || !parsed.data || typeof parsed.data !== "object") {
      throw new Error("Unrecognized backup format. Please select a DaC WA Copilot backup JSON file.");
    }
    return parsed;
  }

  function mergeBackupData(currentData, backupPayload) {
    const incoming = backupPayload.data || {};
    const next = {};

    // Scalar preferences (only apply if present in backup)
    for (const key of [
      "readLanguage",
      "replyLanguage",
      "autoRead",
      "autoDraft",
      "draftPosition",
      "customPrompt",
      "perChatLanguage",
      "crmEnabled",
      "crmAdapterId"
    ]) {
      if (incoming[key] !== undefined) next[key] = incoming[key];
    }

    if (incoming.crmConfig && typeof incoming.crmConfig === "object") {
      next.crmConfig = { ...(currentData?.crmConfig || {}), ...incoming.crmConfig };
    }

    // Merge per-chat languages
    const mergedLangs = { ...(currentData?.chatLanguages || {}) };
    if (incoming.chatLanguages && typeof incoming.chatLanguages === "object") {
      Object.assign(mergedLangs, incoming.chatLanguages);
    }
    next.chatLanguages = mergedLangs;

    // Merge chatMemories (keep newer updatedAt per chatKey, preserve notes if newer lacks notes)
    const mergedMemories = { ...(currentData?.chatMemories || {}) };
    let memoriesImported = 0;
    if (incoming.chatMemories && typeof incoming.chatMemories === "object") {
      for (const [chatKey, incMem] of Object.entries(incoming.chatMemories)) {
        if (!incMem || typeof incMem !== "object") continue;
        const curMem = mergedMemories[chatKey];
        if (!curMem) {
          mergedMemories[chatKey] = incMem;
          memoriesImported++;
        } else {
          const curTime = Date.parse(curMem.updatedAt || "") || 0;
          const incTime = Date.parse(incMem.updatedAt || "") || 0;
          if (incTime >= curTime) {
            mergedMemories[chatKey] = {
              ...incMem,
              notes: incMem.notes || curMem.notes || ""
            };
            memoriesImported++;
          }
        }
      }
    }
    next.chatMemories = mergedMemories;

    // Merge crmLocalRecords (deduplicate by whatsapp number)
    const existingRecords = Array.isArray(currentData?.crmLocalRecords) ? [...currentData.crmLocalRecords] : [];
    const seenPhones = new Set(existingRecords.map(r => r.whatsapp).filter(Boolean));
    let customersImported = 0;
    if (Array.isArray(incoming.crmLocalRecords)) {
      for (const rec of incoming.crmLocalRecords) {
        if (!rec || typeof rec !== "object" || !rec.whatsapp) continue;
        if (!seenPhones.has(rec.whatsapp)) {
          existingRecords.push(rec);
          seenPhones.add(rec.whatsapp);
          customersImported++;
        }
      }
    }
    next.crmLocalRecords = existingRecords;

    return {
      nextStorageData: next,
      stats: {
        memoriesImported,
        customersImported,
        totalMemories: Object.keys(mergedMemories).length,
        totalCustomers: existingRecords.length
      }
    };
  }

  WAT.backup = {
    BACKUP_SCHEMA,
    BACKUP_VERSION,
    SAFE_PREF_KEYS,
    buildBackupPayload,
    parseBackupJson,
    mergeBackupData
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.backup;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
