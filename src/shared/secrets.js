(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function getSecretArea(mode) {
    return mode === "local" ? chrome.storage.local : chrome.storage.session;
  }

  async function getSecret(key, mode) {
    const preferred = getSecretArea(mode);
    const primary = await preferred.get(key);
    if (primary[key] !== undefined) return primary[key];
    // Fallback to the other area in case user switched mode before saving a new key
    const fallback = mode === "local" ? chrome.storage.session : chrome.storage.local;
    const secondary = await fallback.get(key);
    return secondary[key];
  }

  async function setSecret(key, value, mode) {
    const target = getSecretArea(mode);
    const other = mode === "local" ? chrome.storage.session : chrome.storage.local;
    await target.set({ [key]: value });
    await other.remove(key);
  }

  async function removeSecret(key) {
    await Promise.all([
      chrome.storage.session.remove(key),
      chrome.storage.local.remove(key)
    ]);
  }

  async function migrateSecrets(keys, targetMode) {
    const source = targetMode === "local" ? chrome.storage.session : chrome.storage.local;
    const dest = getSecretArea(targetMode);
    const existing = await source.get(keys);
    const toMove = {};
    for (const k of keys) {
      if (existing[k] !== undefined) toMove[k] = existing[k];
    }
    if (Object.keys(toMove).length > 0) {
      await dest.set(toMove);
      await source.remove(Object.keys(toMove));
    }
  }

  WAT.secrets = {
    getSecret,
    setSecret,
    removeSecret,
    migrateSecrets
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.secrets;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
