(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function mountMessageTranslations({ prefs, ui, request, getActiveChatKey }) {
    const { t } = WAT.i18n;
    const wa = WAT.wa;

    const css = `@keyframes watFadeIn{from{opacity:0;transform:translateY(-2px)}to{opacity:1;transform:none}}
      :host{display:block;clear:both;margin:4px 0 2px;font:12px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
      button{border:0;border-radius:999px;background:var(--wat-chip-bg);color:var(--wat-chip-fg);padding:2px 9px;font-size:11.5px;font-weight:600;letter-spacing:0.01em}
      button:hover:not(:disabled){background:var(--wat-chip-hover)}
      button:disabled{opacity:.6;cursor:default}
      output{display:block;margin:5px 0 2px;padding:6px 10px;border-inline-start:2.5px solid var(--wat-accent);background:var(--wat-out-bg);color:var(--wat-out-fg);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;font-size:13.5px;line-height:1.5;border-radius:0 8px 8px 0;animation:watFadeIn .16s ease}
      output:empty{display:none}`;

    const rows = new Map();
    const visible = new Set();
    const cache = new Map();
    const requests = new Map();
    let active = 0;

    function effectiveReadLang() {
      return WAT.prefs.resolveChatLanguages(prefs, getActiveChatKey()).readLanguage;
    }

    function currentModelKey() {
      const cfg = prefs.providerConfigs?.[prefs.providerId] || {};
      return `${prefs.providerId}:${cfg.model || ""}:${prefs.customPrompt || ""}`;
    }

    function translated(entry) {
      const lang = effectiveReadLang();
      const key = JSON.stringify([currentModelKey(), lang, entry.source]);
      if (cache.has(key)) return Promise.resolve(cache.get(key));
      if (!requests.has(key)) {
        requests.set(
          key,
          request(entry.source, "read", lang)
            .then(text => {
              if (cache.size >= 250) cache.delete(cache.keys().next().value);
              cache.set(key, text);
              return text;
            })
            .finally(() => requests.delete(key))
        );
      }
      return requests.get(key);
    }

    async function run(entry) {
      entry.tried = true;
      entry.button.disabled = true;
      entry.button.textContent = t("btnTranslating");
      try {
        const result = await translated(entry);
        if (rows.get(entry.row) !== entry) return;
        entry.result = result;
        entry.out.textContent = result;
        entry.button.textContent = t("btnHideTranslation");
      } catch (error) {
        entry.out.textContent = error.message;
        entry.button.textContent = t("btnRetry");
      } finally {
        entry.button.disabled = false;
      }
    }

    function pump() {
      if (!prefs.autoRead || document.hidden) return;
      for (const row of visible) {
        if (active >= 2) break;
        const entry = rows.get(row);
        if (!entry || entry.tried || !row.isConnected) continue;
        active++;
        run(entry).finally(() => {
          active--;
          pump();
        });
      }
    }

    const observed = new WeakMap();
    const viewport = new IntersectionObserver(entries => {
      for (const change of entries) {
        const entry = observed.get(change.target);
        if (!entry || rows.get(entry.row) !== entry) continue;
        if (change.isIntersecting) visible.add(entry.row);
        else visible.delete(entry.row);
      }
      pump();
    });
    document.addEventListener("visibilitychange", pump);

    function remove(row) {
      const entry = rows.get(row);
      if (!entry) return;
      viewport.unobserve(entry.body);
      observed.delete(entry.body);
      visible.delete(row);
      entry.host.remove();
      rows.delete(row);
    }

    function attach(row) {
      if (!row.isConnected || wa.rowOf(row) !== row) {
        remove(row);
        return;
      }
      const body = wa.messageBodyOf(row);
      const source = wa.extractPlainText(body);
      const id = row.getAttribute("data-id") || row.querySelector("[data-id]")?.getAttribute("data-id") || "";
      const direction = body ? wa.messageDirectionOf(row, body, id) : "";
      const old = rows.get(row);
      if (
        old?.host.isConnected &&
        old.body === body &&
        body.nextElementSibling === old.host &&
        old.source === source &&
        old.id === id &&
        old.direction === direction
      ) {
        return;
      }
      if (old) remove(row);
      if (!source) return;
      const { root, host } = ui(
        null,
        css,
        `<button type="button">${t("btnTranslate")}</button><output dir="auto" aria-live="polite"></output>`
      );
      body.after(host);
      const button = root.querySelector("button");
      const out = root.querySelector("output");
      const entry = { row, host, body, source, id, direction, button, out, tried: false, result: "" };
      rows.set(row, entry);
      observed.set(body, entry);
      viewport.observe(body);
      button.onclick = event => {
        if (!event.isTrusted) return;
        event.stopPropagation();
        if (!entry.result) {
          run(entry);
          return;
        }
        out.textContent = out.textContent ? "" : entry.result;
        button.textContent = out.textContent ? t("btnHideTranslation") : t("btnShowTranslation");
      };
    }

    const dirty = new Set();
    let frame = 0;
    let checkRemoved = false;

    function collect(el) {
      if (!el || el.hasAttribute(wa.OWN_ATTR)) return;
      const row = wa.rowOf(el);
      if (row) dirty.add(row);
      else el.querySelectorAll(wa.SELECTORS.messageRow).forEach(item => dirty.add(wa.rowOf(item)));
    }

    new MutationObserver(records => {
      for (const r of records) {
        const target = r.target.nodeType === Node.ELEMENT_NODE ? r.target : r.target.parentElement;
        const row = wa.rowOf(target);
        if (row) dirty.add(row);
        if (r.type === "attributes" && rows.has(target)) dirty.add(target);
        if (r.type !== "childList") continue;
        if (!row) {
          for (const node of r.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) collect(node);
          }
        }
        if (r.removedNodes.length) checkRemoved = true;
      }
      if ((dirty.size || checkRemoved) && !frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (checkRemoved) {
            for (const row of rows.keys()) {
              if (!row.isConnected) remove(row);
            }
          }
          checkRemoved = false;
          for (const row of dirty) attach(row);
          dirty.clear();
        });
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-id", "class", "data-testid", "data-icon", "role"]
    });

    function scan() {
      const found = new Set([...document.querySelectorAll(wa.SELECTORS.messageRow)].map(wa.rowOf));
      found.forEach(attach);
    }
    scan();

    return changes => {
      if (
        changes.readLanguage ||
        changes.providerId ||
        changes.providerConfigs ||
        changes.customPrompt ||
        changes.chatLanguages ||
        changes.perChatLanguage
      ) {
        for (const row of rows.keys()) remove(row);
        scan();
      }
      if ((changes.autoRead?.newValue || changes.apiKeyUpdatedAt) && prefs.autoRead) {
        for (const entry of rows.values()) {
          if (!entry.result && !entry.button.disabled) entry.tried = false;
        }
      }
      pump();
    };
  }

  WAT.mountMessageTranslations = mountMessageTranslations;
})(typeof globalThis !== "undefined" ? globalThis : self);
