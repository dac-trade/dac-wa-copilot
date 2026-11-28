(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function openReplySuggestModal(ui, prefs, applyReply) {
    const { t } = WAT.i18n;
    const chat = WAT.wa.getActiveChatInfo();
    if (!chat) return;

    const resolved = WAT.prefs.resolveChatLanguages(prefs, chat.chatKey);
    const replyLangLabel = WAT.prefs.languages[resolved.replyLanguage]?.[0] || resolved.replyLanguage;
    const memory = chat.chatKey ? prefs.chatMemories?.[chat.chatKey] : null;
    const hasMemory = Boolean(
      memory && (memory.stage || memory.quotes?.length || memory.products?.length || memory.requirements?.length || memory.notes)
    );

    const css = `:host{font:13.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
      dialog{width:min(540px,94vw);max-height:88vh;overflow:auto;border:1px solid var(--wat-border);border-radius:16px;padding:20px;color:var(--wat-fg);background:var(--wat-surface);box-shadow:var(--wat-shadow);font:inherit}
      dialog::backdrop{background:rgba(11,20,26,0.52);backdrop-filter:blur(4px)}
      header,.meta,.intent-bar,.card-head,.card-actions{display:flex;align-items:center;justify-content:space-between;gap:8px}
      header{padding-bottom:12px;border-bottom:1px solid var(--wat-border)}
      h2{margin:0;font-size:17px;font-weight:700;letter-spacing:-0.01em}
      .meta{margin:10px 0 12px;flex-wrap:wrap;font-size:12px;color:var(--wat-muted)}
      .pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .pill{padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;background:var(--wat-chip-bg);color:var(--wat-chip-fg)}
      .intent-bar{margin-bottom:14px}
      .intent-bar input{flex:1;min-width:0;border:1px solid var(--wat-input-border);border-radius:9px;padding:8px 11px;font:inherit;font-size:13px;color:var(--wat-fg);background:var(--wat-input-bg)}
      .intent-bar input:focus{outline:none;border-color:var(--wat-primary);box-shadow:0 0 0 3px var(--wat-ring)}
      button{border:0;border-radius:9px;background:var(--wat-chip-bg);color:var(--wat-chip-fg);padding:7px 12px;font-size:12.5px;font-weight:600;white-space:nowrap}
      button:hover:not(:disabled){background:var(--wat-chip-hover)}
      button:disabled{opacity:.5;cursor:default}
      button.primary{background:var(--wat-primary);color:#ffffff}
      button.primary:hover:not(:disabled){background:var(--wat-primary-hover)}
      .list{display:flex;flex-direction:column;gap:10px}
      .card{padding:12px 14px;border-radius:12px;background:var(--wat-bar-bg);border:1px solid var(--wat-border);display:flex;flex-direction:column;gap:7px}
      .card:hover{border-color:var(--wat-accent)}
      .tag{display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:700;background:var(--wat-chip-bg);color:var(--wat-chip-fg)}
      .reply-text{margin:0;font-size:14px;line-height:1.55;color:var(--wat-fg);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
      .trans-text{margin:0;padding:6px 9px;border-radius:8px;background:var(--wat-surface);border-inline-start:2.5px solid var(--wat-accent);font-size:12.5px;line-height:1.45;color:var(--wat-muted);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
      .card-actions{justify-content:flex-end;margin-top:2px}
      .status{margin:8px 0;padding:10px 12px;border-radius:10px;background:var(--wat-bar-bg);border:1px solid var(--wat-border);font-size:13px;color:var(--wat-muted);text-align:center}
      .status.error{background:rgba(239,68,68,0.1);border-color:#ef4444;color:#dc2626;text-align:left}
      :host([data-theme="dark"]) .status.error{color:#fca5a5}
      .status:empty{display:none}
      [hidden]{display:none!important}`;

    const { host, root } = ui(
      document.body,
      css,
      `<dialog aria-labelledby="suggestTitle">
        <header>
          <h2 id="suggestTitle">${t("suggestModalTitle")}</h2>
          <button type="button" id="close" aria-label="${t("panelClose")}">${t("panelClose")}</button>
        </header>
        <div class="meta">
          <span id="chatName"></span>
          <div class="pills">
            <span class="pill" id="langPill"></span>
            <span class="pill" id="memPill" hidden>${t("suggestMemoryLinked")}</span>
          </div>
        </div>
        <form class="intent-bar" id="intentForm">
          <input id="intentInput" maxlength="800" autocomplete="off" placeholder="${t("suggestIntentPlaceholder")}">
          <button type="submit" id="regenBtn" class="primary">${t("suggestRegenBtn")}</button>
        </form>
        <div id="status" class="status" role="status"></div>
        <div id="list" class="list"></div>
      </dialog>`
    );

    const dialog = root.querySelector("dialog");
    const q = sel => root.querySelector(sel);
    const listEl = q("#list");
    const statusEl = q("#status");
    const intentInput = q("#intentInput");
    const regenBtn = q("#regenBtn");

    q("#chatName").textContent = chat.title || chat.chatKey || "";
    q("#langPill").textContent = t("suggestLangBadge", replyLangLabel);
    q("#memPill").hidden = !hasMemory;

    let busy = false;
    let seq = 0;

    function renderSuggestions(suggestions) {
      listEl.textContent = "";
      for (const item of suggestions) {
        const card = document.createElement("div");
        card.className = "card";

        const head = document.createElement("div");
        head.className = "card-head";
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = item.label;
        head.append(tag);
        card.append(head);

        const replyP = document.createElement("p");
        replyP.className = "reply-text";
        replyP.dir = "auto";
        replyP.textContent = item.reply;
        card.append(replyP);

        if (item.translation) {
          const transP = document.createElement("p");
          transP.className = "trans-text";
          transP.dir = "auto";
          transP.textContent = item.translation;
          card.append(transP);
        }

        const actions = document.createElement("div");
        actions.className = "card-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.textContent = t("panelCopy");
        copyBtn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(item.reply);
            copyBtn.textContent = t("panelCopied");
            setTimeout(() => {
              copyBtn.textContent = t("panelCopy");
            }, 1500);
          } catch {}
        };

        const useBtn = document.createElement("button");
        useBtn.type = "button";
        useBtn.className = "primary";
        useBtn.textContent = t("suggestUseBtn");
        useBtn.onclick = async event => {
          if (!event.isTrusted) return;
          dialog.close();
          await applyReply(item.reply);
        };

        actions.append(copyBtn, useBtn);
        card.append(actions);
        listEl.append(card);
      }
    }

    async function generate() {
      if (busy) return;
      const messages = WAT.wa.getRecentMessages(30);
      const intent = intentInput.value.trim();
      if (!messages.length && !intent) {
        statusEl.className = "status error";
        statusEl.textContent = t("suggestNoMessages");
        return;
      }

      const mySeq = ++seq;
      busy = true;
      regenBtn.disabled = true;
      regenBtn.textContent = t("suggestLoadingBtn");
      statusEl.className = "status";
      statusEl.textContent = t("suggestLoadingHint");
      listEl.textContent = "";

      try {
        const reply = await chrome.runtime.sendMessage({
          kind: "suggestReplies",
          messages,
          memory: hasMemory ? memory : null,
          replyLanguage: resolved.replyLanguage,
          readLanguage: resolved.readLanguage,
          intent
        });
        if (mySeq !== seq) return;
        if (!reply?.ok || !Array.isArray(reply.suggestions) || !reply.suggestions.length) {
          throw new Error(reply?.error || "Failed to generate reply suggestions.");
        }
        statusEl.textContent = "";
        renderSuggestions(reply.suggestions);
      } catch (error) {
        if (mySeq !== seq) return;
        statusEl.className = "status error";
        statusEl.textContent = error.message || t("errDisconnected");
      } finally {
        if (mySeq === seq) {
          busy = false;
          regenBtn.disabled = false;
          regenBtn.textContent = t("suggestRegenBtn");
        }
      }
    }

    q("#intentForm").onsubmit = event => {
      event.preventDefault();
      if (event.isTrusted) generate();
    };
    dialog.onclose = () => {
      seq++;
      host.remove();
    };
    q("#close").onclick = () => dialog.close();

    dialog.showModal();
    generate();
  }

  WAT.openReplySuggestModal = openReplySuggestModal;
})(typeof globalThis !== "undefined" ? globalThis : self);
