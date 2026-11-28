(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function openMemoryModal(ui, prefs) {
    const { t } = WAT.i18n;
    const chat = WAT.wa.getActiveChatInfo();
    if (!chat || !chat.chatKey) return;

    const css = `:host{font:13.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
      dialog{width:min(520px,94vw);max-height:88vh;overflow:auto;border:1px solid var(--wat-border);border-radius:16px;padding:20px;color:var(--wat-fg);background:var(--wat-surface);box-shadow:var(--wat-shadow);font:inherit}
      dialog::backdrop{background:rgba(11,20,26,0.52);backdrop-filter:blur(4px)}
      header,.actions,.meta-row,.note-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
      header{padding-bottom:12px;border-bottom:1px solid var(--wat-border)}
      h2{margin:0;font-size:17px;font-weight:700;letter-spacing:-0.01em}
      .meta-row{margin:10px 0 12px;flex-wrap:wrap}
      .chat-name{font-size:12.5px;color:var(--wat-muted)}
      .badge{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:var(--wat-chip-bg);color:var(--wat-chip-fg)}
      .badge:empty{display:none}
      .empty{padding:18px 14px;text-align:center;border:1px dashed var(--wat-border);border-radius:12px;color:var(--wat-muted);font-size:13px;margin-bottom:12px}
      .cards{display:flex;flex-direction:column;gap:10px;margin-bottom:12px}
      .card{padding:11px 13px;border-radius:11px;background:var(--wat-bar-bg);border:1px solid var(--wat-border)}
      .card.quote-card{background:var(--wat-out-bg);border-color:var(--wat-accent)}
      .card-title{font-size:11.5px;font-weight:700;color:var(--wat-muted);text-transform:uppercase;letter-spacing:0.03em;margin:0 0 6px}
      .card.quote-card .card-title{color:var(--wat-chip-fg)}
      .card p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
      .card ul{margin:0;padding-left:18px}
      .card li{margin:2px 0;overflow-wrap:anywhere}
      .contact-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
      .pill{font-size:12px;padding:2px 8px;border-radius:7px;background:var(--wat-surface);border:1px solid var(--wat-border);color:var(--wat-fg)}
      .notes-box{margin-top:12px}
      .note-head{margin-bottom:5px}
      label{font-size:12.5px;font-weight:600;color:var(--wat-fg)}
      textarea{width:100%;border:1px solid var(--wat-input-border);border-radius:10px;padding:8.5px 10px;font:inherit;color:var(--wat-fg);background:var(--wat-input-bg);resize:vertical;min-height:72px}
      textarea:focus{outline:none;border-color:var(--wat-primary);box-shadow:0 0 0 3px var(--wat-ring)}
      button{border:0;border-radius:9px;background:var(--wat-chip-bg);color:var(--wat-chip-fg);padding:7px 12px;font-size:12.5px;font-weight:600}
      button:hover:not(:disabled){background:var(--wat-chip-hover)}
      button:disabled{opacity:.5;cursor:default}
      button.primary{background:var(--wat-primary);color:#ffffff}
      button.primary:hover:not(:disabled){background:var(--wat-primary-hover)}
      button.ghost{background:transparent;color:var(--wat-muted);padding:4px 8px}
      button.ghost:hover:not(:disabled){background:var(--wat-chip-bg);color:var(--wat-fg)}
      .status{margin:10px 0 0;font-size:12.5px;color:var(--wat-primary);font-weight:500;overflow-wrap:anywhere}
      .status:empty{display:none}
      .updated{font-size:11.5px;color:var(--wat-muted);margin-top:6px}
      .actions{margin-top:14px;padding-top:12px;border-top:1px solid var(--wat-border);flex-wrap:wrap;justify-content:space-between}
      .actions-left,.actions-right{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      [hidden]{display:none!important}`;

    const { host, root } = ui(
      document.body,
      css,
      `<dialog aria-labelledby="memTitle">
        <header>
          <h2 id="memTitle">${t("memoryModalTitle")}</h2>
          <button type="button" id="close" aria-label="${t("panelClose")}">${t("panelClose")}</button>
        </header>
        <div class="meta-row">
          <span class="chat-name" id="chatName"></span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="badge" id="localTimeBadge"></span>
            <span class="badge" id="stageBadge"></span>
          </div>
        </div>
        <div id="emptyState" class="empty" hidden>${t("memoryEmptyHint")}</div>
        <div id="cards" class="cards" hidden></div>
        <div id="updatedAt" class="updated" hidden></div>
        <div class="notes-box">
          <div class="note-head">
            <label for="notes">${t("memoryNotesLabel")}</label>
            <button type="button" id="saveNotesBtn" class="ghost">${t("memorySaveNotes")}</button>
          </div>
          <textarea id="notes" maxlength="2000" placeholder="${t("memoryNotesPlaceholder")}"></textarea>
        </div>
        <p id="status" class="status" role="status"></p>
        <div class="actions">
          <div class="actions-left">
            <button type="button" id="clearBtn" class="ghost" hidden>${t("memoryClearBtn")}</button>
          </div>
          <div class="actions-right">
            <button type="button" id="toCrmBtn" hidden>${t("memoryToCrmBtn")}</button>
            <button type="button" id="extractBtn" class="primary">${t("memoryExtractBtn")}</button>
          </div>
        </div>
      </dialog>`
    );

    const dialog = root.querySelector("dialog");
    const q = sel => root.querySelector(sel);
    const cardsEl = q("#cards");
    const emptyEl = q("#emptyState");
    const stageBadge = q("#stageBadge");
    const localTimeBadge = q("#localTimeBadge");
    const updatedEl = q("#updatedAt");
    const notesEl = q("#notes");
    const statusEl = q("#status");
    const extractBtn = q("#extractBtn");
    const toCrmBtn = q("#toCrmBtn");
    const clearBtn = q("#clearBtn");
    const saveNotesBtn = q("#saveNotesBtn");

    let memory = prefs.chatMemories?.[chat.chatKey] ? structuredClone(prefs.chatMemories[chat.chatKey]) : null;
    let busy = false;

    q("#chatName").textContent = chat.title || chat.chatKey;
    notesEl.value = memory?.notes || "";

    function addCard(title, content, extraClass = "") {
      const card = document.createElement("div");
      card.className = "card" + (extraClass ? " " + extraClass : "");
      const h = document.createElement("div");
      h.className = "card-title";
      h.textContent = title;
      card.append(h);
      if (Array.isArray(content)) {
        const ul = document.createElement("ul");
        for (const item of content) {
          const li = document.createElement("li");
          li.textContent = item;
          ul.append(li);
        }
        card.append(ul);
      } else if (content instanceof Node) {
        card.append(content);
      } else {
        const p = document.createElement("p");
        p.textContent = content;
        card.append(p);
      }
      cardsEl.append(card);
    }

    function render() {
      cardsEl.textContent = "";
      const hasAiData = Boolean(
        memory &&
          (memory.summary ||
            memory.stage ||
            memory.quotes?.length ||
            memory.products?.length ||
            memory.requirements?.length ||
            memory.nextAction)
      );

      stageBadge.textContent = memory?.stage || "";
      const tzInfo = WAT.timezone?.getLocalTimeInfo({
        country: memory?.contact?.country || "",
        phone: chat.title || ""
      });
      localTimeBadge.textContent = tzInfo ? `🕒 ${tzInfo.label} ${tzInfo.time} · ${tzInfo.statusLabel}` : "";
      emptyEl.hidden = hasAiData;
      cardsEl.hidden = !hasAiData;

      if (hasAiData) {
        if (memory.quotes?.length) addCard(t("memorySectionQuotes"), memory.quotes, "quote-card");
        if (memory.summary) addCard(t("memorySectionSummary"), memory.summary);
        if (memory.products?.length) addCard(t("memorySectionProducts"), memory.products);
        if (memory.requirements?.length) addCard(t("memorySectionRequirements"), memory.requirements);
        if (memory.nextAction) addCard(t("memorySectionNextAction"), memory.nextAction);

        const c = memory.contact || {};
        const contactItems = [c.company, c.country, c.email].filter(Boolean);
        if (contactItems.length) {
          const wrap = document.createElement("div");
          wrap.className = "contact-pills";
          for (const txt of contactItems) {
            const span = document.createElement("span");
            span.className = "pill";
            span.textContent = txt;
            wrap.append(span);
          }
          addCard(t("memorySectionContact"), wrap);
        }
      }

      if (memory?.updatedAt) {
        const d = new Date(memory.updatedAt);
        updatedEl.textContent = t("memoryUpdatedAt", isNaN(d) ? memory.updatedAt : d.toLocaleString());
        updatedEl.hidden = false;
      } else {
        updatedEl.hidden = true;
      }

      extractBtn.disabled = busy;
      extractBtn.textContent = busy
        ? t("memoryExtracting")
        : hasAiData
          ? t("memoryUpdateBtn")
          : t("memoryExtractBtn");
      toCrmBtn.hidden = !prefs.crmEnabled || (!hasAiData && !notesEl.value.trim());
      clearBtn.hidden = !memory;
    }

    async function persistMemory(nextMem) {
      const stored = await chrome.storage.local.get("chatMemories");
      const map = { ...(stored.chatMemories || {}) };
      if (nextMem) {
        map[chat.chatKey] = {
          ...nextMem,
          chatTitle: chat.title || nextMem.chatTitle || chat.chatKey
        };
        // Cap stored chat memories to 300 most recent entries
        const keys = Object.keys(map);
        if (keys.length > 300) delete map[keys[0]];
      } else {
        delete map[chat.chatKey];
      }
      await chrome.storage.local.set({ chatMemories: map });
      memory = nextMem ? map[chat.chatKey] : null;
    }

    saveNotesBtn.onclick = async event => {
      if (!event.isTrusted) return;
      const notes = notesEl.value.trim();
      const next = memory
        ? { ...memory, notes, updatedAt: new Date().toISOString() }
        : notes
          ? {
              stage: "",
              summary: "",
              quotes: [],
              products: [],
              requirements: [],
              nextAction: "",
              contact: { company: "", email: "", country: "" },
              notes,
              updatedAt: new Date().toISOString()
            }
          : null;
      await persistMemory(next);
      statusEl.textContent = t("memoryNotesSaved");
      render();
    };

    extractBtn.onclick = async event => {
      if (!event.isTrusted || busy) return;
      const messages = WAT.wa.getRecentMessages(45);
      if (!messages.length) {
        statusEl.textContent = t("memoryNoMessages");
        return;
      }
      busy = true;
      statusEl.textContent = "";
      render();
      try {
        const baseMem = memory ? { ...memory, notes: notesEl.value.trim() } : { notes: notesEl.value.trim() };
        const reply = await chrome.runtime.sendMessage({
          kind: "summarizeChat",
          messages,
          previousMemory: baseMem
        });
        if (!reply?.ok || !reply.memory) {
          throw new Error(reply?.error || "Failed to generate summary.");
        }
        await persistMemory(reply.memory);
        notesEl.value = reply.memory.notes || "";
        statusEl.textContent = t("memoryExtractedOk");
      } catch (error) {
        statusEl.textContent = error.message || t("errDisconnected");
      } finally {
        busy = false;
        render();
      }
    };

    toCrmBtn.onclick = event => {
      if (!event.isTrusted || busy) return;
      const snapshot = memory ? { ...memory, notes: notesEl.value.trim() } : { notes: notesEl.value.trim() };
      const inquiryText = WAT.summary.formatMemoryForCrm(snapshot);
      dialog.close();
      WAT.openCustomerForm(ui, inquiryText, prefs, snapshot.contact || null);
    };

    clearBtn.onclick = async event => {
      if (!event.isTrusted || busy) return;
      await persistMemory(null);
      notesEl.value = "";
      statusEl.textContent = t("memoryCleared");
      render();
    };

    dialog.oncancel = event => {
      if (busy) event.preventDefault();
    };
    dialog.onclose = () => host.remove();
    q("#close").onclick = () => {
      if (!busy) dialog.close();
    };

    render();
    dialog.showModal();
  }

  WAT.openMemoryModal = openMemoryModal;
})(typeof globalThis !== "undefined" ? globalThis : self);
