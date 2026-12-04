(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function mountMessageTranslations({ prefs, ui, request, getActiveChatKey }) {
    const { t } = WAT.i18n;
    const wa = WAT.wa;

    const css = `@keyframes watFadeIn{from{opacity:0;transform:translateY(-2px)}to{opacity:1;transform:none}}
      :host{display:block;clear:both;margin:4px 0 2px;font:12px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;-webkit-user-select:text;user-select:text}
      .controls{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}
      button{border:0;border-radius:999px;background:var(--wat-chip-bg);color:var(--wat-chip-fg);padding:2px 9px;font-size:11.5px;font-weight:600;letter-spacing:0.01em;-webkit-user-select:none;user-select:none}
      button:hover:not(:disabled){background:var(--wat-chip-hover)}
      button:disabled{opacity:.6;cursor:default}
      .copy-btn[hidden]{display:none}
      output{display:block;margin:5px 0 2px;padding:6px 10px;border-inline-start:2.5px solid var(--wat-accent);background:var(--wat-out-bg);color:var(--wat-out-fg);white-space:pre-wrap;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text;cursor:text;font-size:13.5px;line-height:1.5;border-radius:0 8px 8px 0;animation:watFadeIn .16s ease}
      output *{-webkit-user-select:text;user-select:text;cursor:text}
      output:empty{display:none}
      .voice-orig{display:block;font-size:12px;color:var(--wat-muted);margin-bottom:4px;padding-bottom:4px;border-bottom:1px dashed var(--wat-border)}`;

    function makeSelectable(host, out) {
      host.style.userSelect = "text";
      host.style.webkitUserSelect = "text";
      for (const type of ["mousedown", "pointerdown", "mouseup", "click", "dblclick", "contextmenu", "selectstart", "copy"]) {
        out.addEventListener(type, e => e.stopPropagation());
      }
    }

    function wireCopyButton(copyBtn, getText) {
      let resetTimer = 0;
      copyBtn.onclick = async event => {
        if (!event.isTrusted) return;
        event.stopPropagation();
        const text = String(getText() || "").trim();
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = t("panelCopied");
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            copyBtn.textContent = t("panelCopy");
          }, 1500);
        } catch {}
      };
    }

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
        if (entry.copyBtn) entry.copyBtn.hidden = !result;
      } catch (error) {
        entry.out.textContent = error.message;
        entry.button.textContent = t("btnRetry");
        if (entry.copyBtn) entry.copyBtn.hidden = true;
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

    function renderVoiceResult(out, data) {
      out.textContent = "";
      if (data.transcript && data.transcript !== data.translation) {
        const orig = document.createElement("span");
        orig.className = "voice-orig";
        orig.textContent = `${t("voiceTranscriptPrefix")}${data.transcript}`;
        out.append(orig);
      }
      const trans = document.createElement("span");
      trans.textContent = data.translation || data.transcript || "";
      out.append(trans);
    }

    async function runVoice(entry) {
      entry.button.disabled = true;
      entry.button.textContent = t("btnTranscribing");
      try {
        const { audioBase64, mimeType } = await wa.captureVoiceAudio(entry.row);
        const reply = await chrome.runtime.sendMessage({
          kind: "transcribeVoice",
          audioBase64,
          mimeType,
          language: effectiveReadLang()
        });
        if (rows.get(entry.row) !== entry) return;
        if (!reply?.ok) throw new Error(reply?.error || "Voice transcription failed.");
        entry.voiceResult = { transcript: reply.transcript || "", translation: reply.translation || "" };
        renderVoiceResult(entry.out, entry.voiceResult);
        entry.button.textContent = t("btnHideTranslation");
        if (entry.copyBtn) entry.copyBtn.hidden = false;
      } catch (error) {
        entry.out.textContent = error.message || t("errDisconnected");
        entry.button.textContent = t("btnRetry");
        if (entry.copyBtn) entry.copyBtn.hidden = true;
      } finally {
        entry.button.disabled = false;
      }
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

      if (source) {
        if (
          old?.kind === "text" &&
          old.host.isConnected &&
          old.body === body &&
          body.nextElementSibling === old.host &&
          old.source === source &&
          old.id === id &&
          old.direction === direction
        ) {
          return;
        }
        if (old) remove(row);
        const { root, host } = ui(
          null,
          css,
          `<div class="controls"><button type="button" class="toggle-btn">${t("btnTranslate")}</button><button type="button" class="copy-btn" hidden>${t("panelCopy")}</button></div><output dir="auto" aria-live="polite"></output>`
        );
        body.after(host);
        const button = root.querySelector(".toggle-btn");
        const copyBtn = root.querySelector(".copy-btn");
        const out = root.querySelector("output");
        makeSelectable(host, out);
        const entry = { kind: "text", row, host, body, source, id, direction, button, copyBtn, out, tried: false, result: "" };
        wireCopyButton(copyBtn, () => entry.result || out.textContent);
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
          copyBtn.hidden = !out.textContent;
        };
        return;
      }

      // Voice note fallback when there is no text body
      const voiceAnchor = wa.voiceAnchorOf(row);
      if (!voiceAnchor) {
        if (old) remove(row);
        return;
      }
      if (old?.kind === "voice" && old.host.isConnected && old.body === voiceAnchor) {
        return;
      }
      if (old) remove(row);
      const { root, host } = ui(
        null,
        css,
        `<div class="controls"><button type="button" class="toggle-btn">${t("btnTranscribeVoice")}</button><button type="button" class="copy-btn" hidden>${t("panelCopy")}</button></div><output dir="auto" aria-live="polite"></output>`
      );
      voiceAnchor.after(host);
      const button = root.querySelector(".toggle-btn");
      const copyBtn = root.querySelector(".copy-btn");
      const out = root.querySelector("output");
      makeSelectable(host, out);
      const entry = { kind: "voice", row, host, body: voiceAnchor, source: "", id, direction: "", button, copyBtn, out, tried: true, voiceResult: null };
      wireCopyButton(copyBtn, () => entry.voiceResult?.translation || entry.voiceResult?.transcript || out.textContent);
      rows.set(row, entry);
      button.onclick = event => {
        if (!event.isTrusted) return;
        event.stopPropagation();
        if (!entry.voiceResult) {
          runVoice(entry);
          return;
        }
        if (out.textContent) {
          out.textContent = "";
          button.textContent = t("btnShowTranslation");
          copyBtn.hidden = true;
        } else {
          renderVoiceResult(out, entry.voiceResult);
          button.textContent = t("btnHideTranslation");
          copyBtn.hidden = false;
        }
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
