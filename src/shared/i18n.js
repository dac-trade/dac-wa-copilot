(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  const cache = new Map();

  function t(key, substitutions) {
    try {
      if (typeof chrome !== "undefined" && chrome.runtime?.id && chrome.i18n && typeof chrome.i18n.getMessage === "function") {
        const msg = chrome.i18n.getMessage(key, substitutions);
        if (msg) {
          if (substitutions === undefined) cache.set(key, msg);
          return msg;
        }
      }
    } catch {
      if (substitutions === undefined && cache.has(key)) return cache.get(key);
    }
    if (substitutions === undefined && cache.has(key)) return cache.get(key);
    if (Array.isArray(substitutions) && substitutions.length) {
      return `${key} (${substitutions.join(", ")})`;
    }
    if (typeof substitutions === "string") {
      return `${key} (${substitutions})`;
    }
    return key;
  }

  function applyI18n(container) {
    const scope = container || document;
    for (const el of scope.querySelectorAll("[data-i18n]")) {
      el.textContent = t(el.getAttribute("data-i18n"));
    }
    for (const el of scope.querySelectorAll("[data-i18n-placeholder]")) {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    }
    for (const el of scope.querySelectorAll("[data-i18n-title]")) {
      el.setAttribute("title", t(el.getAttribute("data-i18n-title")));
    }
  }

  WAT.i18n = { t, applyI18n };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.i18n;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
