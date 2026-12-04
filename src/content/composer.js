(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function mountDraftTranslation({ prefs, ui, request, openPanel, captureSelection, dockPanel, onChatChange }) {
    const { t } = WAT.i18n;
    const wa = WAT.wa;

    const css = `:host{display:flex;flex-direction:column;flex:none;width:100%;min-width:0;box-sizing:border-box;grid-column:1/-1;align-self:stretch;position:relative;z-index:20;transition:margin-bottom .12s ease;font:12.5px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:var(--wat-fg);background:var(--wat-bar-bg);border-top:1px solid var(--wat-border)}
      .bar,.group,.preview{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
      .bar{padding:6px 12px;gap:6px 10px}
      .group{padding:2px 8px;border-radius:9px;background:var(--wat-surface);border:1px solid var(--wat-border);gap:7px}
      label{display:inline-flex;align-items:center;gap:5px;color:var(--wat-muted);font-weight:500;white-space:nowrap}
      input[type="checkbox"]{margin:0;accent-color:var(--wat-primary);width:13.5px;height:13.5px;cursor:pointer}
      select{font:inherit;font-size:12px;font-weight:600;color:var(--wat-fg);border:0;background:transparent;border-radius:6px;padding:3px 2px;cursor:pointer}
      button{font:inherit;font-size:12px;font-weight:600;color:var(--wat-fg);border:1px solid var(--wat-border);background:var(--wat-surface);border-radius:8px;padding:4px 10px;cursor:pointer}
      button:hover:not(:disabled){background:var(--wat-chip-bg);border-color:var(--wat-accent);color:var(--wat-chip-fg)}
      .action{background:var(--wat-primary);color:#ffffff;border-color:transparent;box-shadow:0 1px 3px rgba(0,128,105,0.22)}
      .action:hover:not(:disabled){background:var(--wat-primary-hover);color:#ffffff;border-color:transparent}
      #memory.has-memory{border-color:var(--wat-accent);background:var(--wat-chip-bg);color:var(--wat-chip-fg)}
      .time-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:11.5px;font-weight:600;background:var(--wat-surface);border:1px solid var(--wat-border);color:var(--wat-muted);white-space:nowrap}
      .time-pill[data-status="working"]{color:var(--wat-chip-fg);border-color:var(--wat-accent)}
      .time-pill[data-status="night"]{color:#dc2626;border-color:rgba(239,68,68,0.45);background:rgba(239,68,68,0.08)}
      :host([data-theme="dark"]) .time-pill[data-status="night"]{color:#fca5a5}
      .brand-badge{margin-left:auto;display:inline-flex;align-items:center;justify-content:center;padding:4px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--wat-muted);flex-shrink:0}
      .brand-badge:hover{background:var(--wat-surface);border-color:var(--wat-border);color:var(--wat-fg)}
      .brand-badge svg{width:18px;height:18px;flex-shrink:0;border-radius:4px;display:block}
      button:disabled{opacity:.48;cursor:default}
      :host([data-placement="below"]) .preview{order:-1}
      .preview{border-top:1px solid var(--wat-border);background:var(--wat-surface);padding:8px 14px 8px 12px;gap:10px;flex-wrap:nowrap;width:100%;max-width:100%;box-sizing:border-box}
      .preview[hidden],[hidden]{display:none!important}
      .preview #apply{flex-shrink:0;white-space:nowrap}
      output{flex:1;min-width:0;max-height:16vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text;cursor:text;font-size:13.5px;line-height:1.5;color:var(--wat-fg);padding-inline-start:8px;border-inline-start:2.5px solid var(--wat-accent)}`;

    const BRAND_SVG = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0d1118"/><path d="M20.2 8.5H12.8L7.5 13.8V18.2L12.8 23.5H20.8L24.5 19.8V18.2H21.4L19.1 20.5H14.1L10.5 16.9V15.1L14.1 11.5H18.4L20.2 8.5Z" fill="#ffffff"/><path d="M19.8 11.5L22.3 8.5H25V13.8L22.2 16.6V11.5H19.8Z" fill="#f15a24"/></svg>`;

    const markup = `<div class="bar">
      <div class="group"><label>${t("barRead")}<select id="readLanguage" aria-label="${t("readLangLabel")}"></select></label>
        <label><input type="checkbox" id="autoRead">${t("barAutoRead")}</label></div>
      <div class="group"><label>${t("barReply")}<select id="replyLanguage" aria-label="${t("replyLangLabel")}"></select></label>
        <label><input type="checkbox" id="autoDraft">${t("barAutoDraft")}</label>
        <button type="button" class="action" id="run">${t("barTranslateDraft")}</button></div>
      <label>${t("barPosition")}<select id="draftPosition"><option value="above">${t("posAbove")}</option><option value="below">${t("posBelow")}</option></select></label>
      <button type="button" id="suggest">${t("barSuggest")}</button>
      <button type="button" id="memory">${t("barMemory")}</button>
      <button type="button" id="customer">${t("barCustomer")}</button>
      <span id="localTime" class="time-pill" hidden></span>
      <button type="button" id="brand" class="brand-badge" title="DaC WA Copilot · ${t("panelSettings")}" aria-label="DaC WA Copilot · ${t("panelSettings")}">${BRAND_SVG}</button>
      </div><div class="preview" hidden><output aria-live="polite" dir="auto"></output>
      <button type="button" class="action" id="apply" hidden>${t("barUseTranslation")}</button></div>`;

    const { root, host } = ui(null, css, markup);
    const q = selector => root.querySelector(selector);
    const runButton = q("#run");
    const applyButton = q("#apply");
    const suggestButton = q("#suggest");
    const memoryButton = q("#memory");
    const customerButton = q("#customer");
    const localTimeEl = q("#localTime");
    const output = q("output");
    host.style.userSelect = "text";
    host.style.webkitUserSelect = "text";
    for (const type of ["mousedown", "pointerdown", "mouseup", "click", "dblclick", "contextmenu", "selectstart", "copy"]) {
      output.addEventListener(type, e => e.stopPropagation());
    }

    let editor = null;
    let chat = "";
    let chatKey = "";
    let draft = "";
    let result = "";
    let error = "";
    let appliedText = "";
    let revision = 0;
    let timer = 0;
    let running = null;
    let queued = false;
    let composing = false;
    let applying = false;

    for (const key of ["readLanguage", "replyLanguage", "autoRead", "autoDraft", "draftPosition"]) {
      const control = q("#" + key);
      if (key === "readLanguage" || key === "replyLanguage") WAT.prefs.fillLanguages(control);
      control.onchange = async event => {
        if (!event.isTrusted) return;
        const value = control.tagName === "SELECT" ? control.value : control.checked;
        try {
          if ((key === "readLanguage" || key === "replyLanguage") && prefs.perChatLanguage && chatKey) {
            const nextMap = { ...(prefs.chatLanguages || {}) };
            nextMap[chatKey] = {
              ...(nextMap[chatKey] || {}),
              [key]: value,
              ...(key === "replyLanguage" ? { replyManual: true } : {})
            };
            // Cap stored chat language overrides to prevent unbounded storage growth
            const keys = Object.keys(nextMap);
            if (keys.length > 200) delete nextMap[keys[0]];
            await chrome.storage.local.set({ chatLanguages: nextMap });
          } else {
            await chrome.storage.local.set({ [key]: value });
          }
        } catch {
          syncControls();
          error = t("statusLoadError");
          render();
        }
      };
    }

    function extractJidPhone(key) {
      const m = String(key || "").match(/^(\d{7,15})@(?:c\.us|s\.whatsapp\.net)$/i);
      return m ? `+${m[1]}` : "";
    }

    function findCrmRecord() {
      const records = Array.isArray(prefs.crmLocalRecords) ? prefs.crmLocalRecords : [];
      if (!records.length) return null;
      const titlePhone = chat ? WAT.utils.normalizePhone(chat) : "";
      const jidPhone = extractJidPhone(chatKey);
      return (
        records.find(r => chatKey && r.chat_key && r.chat_key === chatKey) ||
        records.find(
          r =>
            (jidPhone && r.whatsapp === jidPhone) ||
            (titlePhone && r.whatsapp === titlePhone) ||
            (chat && r.name === chat)
        ) ||
        null
      );
    }

    function updateLocalTimePill() {
      if (!WAT.timezone) {
        localTimeEl.hidden = true;
        return;
      }
      const mem = chatKey ? prefs.chatMemories?.[chatKey] : null;
      const crmMatch = findCrmRecord();
      const country = mem?.contact?.country || crmMatch?.country || "";
      const phone = crmMatch?.whatsapp || extractJidPhone(chatKey) || chat || "";
      const info = WAT.timezone.getLocalTimeInfo({ country, phone });
      if (!info) {
        localTimeEl.hidden = true;
        return;
      }
      localTimeEl.hidden = false;
      localTimeEl.dataset.status = info.status;
      localTimeEl.textContent = `🕒 ${info.label} ${info.time}`;
      localTimeEl.title = `${info.label} ${info.time} (${info.statusLabel})`;
    }

    let detectTimer = 0;
    let lastDetectedChatKey = "";

    async function autoDetectChatReplyLanguage(targetChatKey, attempt = 0) {
      if (!targetChatKey || targetChatKey !== chatKey || !prefs.perChatLanguage) return;
      const saved = prefs.chatLanguages?.[targetChatKey];
      if (saved?.replyManual) return;

      const messages = wa.getRecentMessages(12);
      if (!messages.length) {
        if (attempt < 3) {
          detectTimer = setTimeout(() => autoDetectChatReplyLanguage(targetChatKey, attempt + 1), 600);
        }
        return;
      }

      const incoming = messages.filter(m => m.direction === "in").map(m => m.text).filter(Boolean);
      const outgoing = messages.filter(m => m.direction === "out").map(m => m.text).filter(Boolean);
      // Prioritize customer's incoming messages; include outgoing if incoming text is short
      let sample = incoming.slice(-6).join("\n");
      if (sample.length < 40 && outgoing.length) {
        sample = [...incoming.slice(-6), ...outgoing.slice(-4)].join("\n");
      }
      if (!sample.trim()) return;

      const resolved = WAT.prefs.resolveChatLanguages(prefs, targetChatKey);
      let detected = "";
      try {
        const reply = await chrome.runtime.sendMessage({
          kind: "detectLanguage",
          text: sample.slice(0, 1500),
          readLanguage: resolved.readLanguage
        });
        if (reply?.ok && reply.language) detected = reply.language;
      } catch {
        // Fallback to local heuristic if worker call fails
        detected = WAT.langDetect?.pickBestLanguage({ text: sample, readLanguage: resolved.readLanguage }) || "";
      }

      if (targetChatKey !== chatKey || !detected || !WAT.prefs.languages[detected]) return;
      lastDetectedChatKey = targetChatKey;
      if (detected === resolved.replyLanguage) return;

      const nextMap = { ...(prefs.chatLanguages || {}) };
      nextMap[targetChatKey] = { ...(nextMap[targetChatKey] || {}), replyLanguage: detected, replyManual: false };
      const keys = Object.keys(nextMap);
      if (keys.length > 200) delete nextMap[keys[0]];
      try {
        await chrome.storage.local.set({ chatLanguages: nextMap });
      } catch {}
    }

    function scheduleLanguageDetect() {
      clearTimeout(detectTimer);
      if (!chatKey || !prefs.perChatLanguage) return;
      const saved = prefs.chatLanguages?.[chatKey];
      if (saved?.replyManual || lastDetectedChatKey === chatKey) return;
      const targetKey = chatKey;
      detectTimer = setTimeout(() => autoDetectChatReplyLanguage(targetKey, 0), 350);
    }

    function syncControls() {
      const resolved = WAT.prefs.resolveChatLanguages(prefs, chatKey);
      q("#readLanguage").value = resolved.readLanguage;
      q("#replyLanguage").value = resolved.replyLanguage;
      q("#draftPosition").value = prefs.draftPosition;
      q("#autoRead").checked = prefs.autoRead;
      q("#autoDraft").checked = prefs.autoDraft;
      customerButton.hidden = !prefs.crmEnabled;
      const crmMatch = findCrmRecord();
      customerButton.textContent = crmMatch ? `${t("barCustomer")} ●` : t("barCustomer");
      const mem = chatKey ? prefs.chatMemories?.[chatKey] : null;
      const hasMem = Boolean(mem && (mem.stage || mem.summary || mem.quotes?.length || mem.notes));
      memoryButton.classList.toggle("has-memory", hasMem);
      memoryButton.textContent = mem?.stage ? `${t("barMemory")} · ${mem.stage}` : hasMem ? `${t("barMemory")} ●` : t("barMemory");
      updateLocalTimePill();
    }

    const localTimeTimer = setInterval(() => {
      if (typeof chrome !== "undefined" && !chrome.runtime?.id) {
        clearInterval(localTimeTimer);
        return;
      }
      updateLocalTimePill();
    }, 60000);

    function render() {
      const busy = queued || running === revision;
      runButton.disabled = busy || composing || !draft;
      runButton.textContent = busy ? t("btnTranslating") : t("barTranslateDraft");
      output.textContent = error || result;
      q(".preview").hidden = !output.textContent;
      applyButton.hidden = !result;
    }

    function reset() {
      clearTimeout(timer);
      revision++;
      queued = false;
      result = error = "";
    }

    function schedule() {
      clearTimeout(timer);
      if (editor && draft && prefs.autoDraft && !composing && !document.hidden && draft !== appliedText) {
        timer = setTimeout(translateDraft, 1000);
      }
    }

    let footerAnchor = null;
    const dockSize = typeof ResizeObserver === "function" ? new ResizeObserver(queueSync) : null;
    dockSize?.observe(host);

    function getFooterTopOverflow(footer) {
      const footerBox = footer.getBoundingClientRect();
      if (!footerBox.width) return 0;
      let minTop = footerBox.top;

      // 1. Check children inside footer that overflow above footerBox.top (e.g. WhatsApp quoted reply bar)
      const descendants = footer.querySelectorAll("div, section, aside");
      for (const el of descendants) {
        if (el === host || el.hasAttribute(wa.OWN_ATTR)) continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const r = el.getBoundingClientRect();
        if (r.height < 20 || r.height > 260 || r.width < footerBox.width * 0.4) continue;
        if (r.top < minTop - 2 && r.bottom >= footerBox.top - 12 && r.bottom <= footerBox.bottom + 12) {
          minTop = r.top;
        }
      }

      // 2. Check absolutely/fixed-positioned sibling overlays anchored above footer
      const parent = footer.parentElement;
      if (parent) {
        for (const el of parent.children) {
          if (el === footer || el === host || el.hasAttribute(wa.OWN_ATTR)) continue;
          const style = getComputedStyle(el);
          if (style.position !== "absolute" && style.position !== "fixed") continue;
          if (style.display === "none" || style.visibility === "hidden") continue;
          const r = el.getBoundingClientRect();
          if (r.height < 20 || r.height > 260 || r.width < footerBox.width * 0.4) continue;
          if (r.top < minTop - 2 && r.bottom >= footerBox.top - 12 && r.bottom <= footerBox.bottom + 12) {
            minTop = r.top;
          }
        }
      }

      return Math.max(0, Math.round(footerBox.top - minTop));
    }

    function placeDock(footer) {
      if (footer !== footerAnchor) {
        if (footerAnchor) dockSize?.unobserve(footerAnchor);
        footerAnchor = footer;
        if (footer) dockSize?.observe(footer);
      }
      if (!footer) {
        host.remove();
        return;
      }
      const layout = getComputedStyle(footer.parentElement);
      const native = getComputedStyle(footer);
      const below = prefs.draftPosition === "below";
      const column = layout.display.includes("flex") && layout.flexDirection.startsWith("column");
      const topOverflow = getFooterTopOverflow(footer);
      if (column && native.position !== "fixed" && native.position !== "absolute") {
        if (host.dataset.dock !== "stack") {
          host.removeAttribute("style");
          host.dataset.dock = "stack";
        }
        host.style.order = native.order;
        host.dataset.placement = below ? "below" : "above";
        const before = layout.flexDirection === "column-reverse" ? below : !below;
        host.style.marginBottom = !below && topOverflow > 0 ? `${topOverflow}px` : "";
        if (before && footer.previousElementSibling !== host) footer.before(host);
        if (!before && footer.nextElementSibling !== host) footer.after(host);
        return;
      }

      host.dataset.dock = "floating";
      if (host.parentNode !== document.body) document.body.append(host);
      const box = footer.getBoundingClientRect();
      const effectiveTop = Math.max(0, box.top - topOverflow);
      const height = window.innerHeight;
      const left = Math.max(0, box.left);
      host.style.left = left + "px";
      host.style.width = Math.max(0, Math.min(window.innerWidth, box.right) - left) + "px";
      const aboveSpace = Math.max(0, Math.min(height, effectiveTop));
      const belowSpace = Math.max(0, height - Math.max(0, box.bottom));
      const needed = Math.min(host.scrollHeight, height * 0.3);
      const useBelow = below
        ? belowSpace >= needed || belowSpace > aboveSpace
        : aboveSpace < needed && belowSpace > aboveSpace;
      host.dataset.placement = useBelow ? "below" : "above";
      host.style.top = useBelow ? Math.max(0, box.bottom) + "px" : "auto";
      host.style.bottom = useBelow ? "auto" : height - aboveSpace + "px";
      host.style.maxHeight = Math.min(useBelow ? belowSpace : aboveSpace, height * 0.3) + "px";
    }

    function sync() {
      const { footer, editor: next, title: nextChat, chatKey: nextKey } = wa.getComposerElements();
      const switched = editor !== next || chat !== nextChat || chatKey !== nextKey;
      const value = wa.extractPlainText(next);
      if (applying && !switched) {
        placeDock(next ? footer : null);
        dockPanel(Boolean(next));
        return;
      }
      if (switched || value !== draft) {
        reset();
        if (switched) composing = false;
        if (switched || value !== appliedText) appliedText = "";
        editor = next;
        chat = nextChat;
        chatKey = nextKey;
        draft = value;
        if (switched) {
          lastDetectedChatKey = "";
          onChatChange?.(chatKey);
          syncControls();
          scheduleLanguageDetect();
        }
        schedule();
        render();
      }
      placeDock(next ? footer : null);
      dockPanel(Boolean(next));
    }

    async function translateDraft() {
      sync();
      clearTimeout(timer);
      if (!editor || !draft || composing) return;
      if (running !== null) {
        queued = running !== revision;
        render();
        return;
      }
      queued = false;
      const seq = revision;
      running = seq;
      result = error = "";
      render();
      try {
        const lang = WAT.prefs.resolveChatLanguages(prefs, chatKey).replyLanguage;
        const text = await request(draft, "reply", lang);
        sync();
        if (seq === revision) result = text;
      } catch (failure) {
        if (seq === revision) error = failure.message;
      } finally {
        running = null;
        render();
        if (queued) translateDraft();
      }
    }

    runButton.onclick = event => {
      if (event.isTrusted) translateDraft();
    };

    async function applyTextToEditor(text) {
      if (applying || !text) return false;
      sync();
      if (!editor) return false;
      const target = editor;
      const initialChat = chat;
      if (text === draft) {
        appliedText = text;
        result = error = "";
        render();
        return true;
      }

      applying = true;
      applyButton.disabled = true;
      try {
        appliedText = text;
        await wa.replaceEditorText(target, text);
      } finally {
        applying = false;
        applyButton.disabled = false;
        if (editor === target && chat === initialChat) {
          const finalValue = wa.extractPlainText(target);
          draft = finalValue;
          if (finalValue === text) {
            appliedText = text;
            result = error = "";
          } else {
            appliedText = "";
          }
          render();
        }
      }
      return draft === text;
    }

    applyButton.onclick = async event => {
      if (!event.isTrusted || applying || !result) return;
      await applyTextToEditor(result);
    };

    suggestButton.onclick = event => {
      if (event.isTrusted) {
        WAT.openReplySuggestModal(ui, prefs, text => applyTextToEditor(text));
      }
    };

    memoryButton.onclick = event => {
      if (event.isTrusted) WAT.openMemoryModal(ui, prefs);
    };

    let selectedInquiry = "";
    customerButton.onpointerdown = () => {
      selectedInquiry = wa.getSelectedMessageText();
    };
    customerButton.onclick = event => {
      if (event.isTrusted) WAT.openCustomerForm(ui, selectedInquiry, prefs);
      selectedInquiry = "";
    };
    q("#brand").onclick = event => {
      if (!event.isTrusted) return;
      try {
        chrome.runtime.sendMessage({ kind: "settings" }).catch(() => {
          error = t("errDisconnected");
          render();
        });
      } catch {
        error = t("errDisconnected");
        render();
      }
    };

    document.addEventListener(
      "input",
      event => {
        if (editor?.contains(event.target)) sync();
      },
      true
    );
    document.addEventListener(
      "compositionstart",
      event => {
        if (!editor?.contains(event.target)) return;
        composing = true;
        reset();
        render();
      },
      true
    );
    document.addEventListener(
      "compositionend",
      event => {
        if (!editor?.contains(event.target)) return;
        composing = false;
        sync();
        schedule();
        render();
      },
      true
    );
    document.addEventListener("visibilitychange", () => {
      clearTimeout(timer);
      if (!result && !error && running === null) schedule();
    });

    let frame = 0;
    function queueSync() {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          sync();
        });
      }
    }
    document.addEventListener(
      "scroll",
      () => {
        if (host.dataset.dock === "floating" && footerAnchor) queueSync();
      },
      { capture: true, passive: true }
    );
    new MutationObserver(queueSync).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["contenteditable", "title"]
    });
    window.addEventListener("resize", sync);

    syncControls();
    sync();
    render();

    return changes => {
      syncControls();
      if (changes.draftPosition) sync();
      if (
        changes.replyLanguage ||
        changes.providerId ||
        changes.providerConfigs ||
        changes.customPrompt ||
        changes.autoDraft ||
        changes.chatLanguages ||
        changes.perChatLanguage
      ) {
        reset();
        appliedText = "";
        sync();
        schedule();
        render();
      }
    };
  }

  WAT.mountDraftTranslation = mountDraftTranslation;
})(typeof globalThis !== "undefined" ? globalThis : self);
