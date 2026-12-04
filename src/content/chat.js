(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  (async () => {
    const { t } = WAT.i18n;
    const wa = WAT.wa;
    const hosts = new Set();
    const shadowCopy = wa.createShadowCopyController();

    const THEME_CSS = `
      :host{
        all:initial;
        color-scheme:light;
        --wat-fg:#111b21;
        --wat-muted:#667781;
        --wat-surface:#ffffff;
        --wat-bar-bg:#f0f2f5;
        --wat-border:#dfe5e8;
        --wat-input-bg:#ffffff;
        --wat-input-border:#d1d7db;
        --wat-primary:#008069;
        --wat-primary-hover:#006c59;
        --wat-accent:#00a884;
        --wat-chip-bg:rgba(0,128,105,0.09);
        --wat-chip-hover:rgba(0,128,105,0.16);
        --wat-chip-fg:#006c59;
        --wat-out-bg:rgba(0,128,105,0.06);
        --wat-out-fg:#111b21;
        --wat-ring:rgba(0,168,132,0.25);
        --wat-shadow:0 8px 28px rgba(17,27,33,0.14);
      }
      :host([data-theme="dark"]){
        color-scheme:dark;
        --wat-fg:#e9edef;
        --wat-muted:#8696a0;
        --wat-surface:#202c33;
        --wat-bar-bg:#182229;
        --wat-border:#2a3942;
        --wat-input-bg:#2a3942;
        --wat-input-border:#3b4d58;
        --wat-primary:#00a884;
        --wat-primary-hover:#06cf9c;
        --wat-accent:#00a884;
        --wat-chip-bg:rgba(0,168,132,0.15);
        --wat-chip-hover:rgba(0,168,132,0.24);
        --wat-chip-fg:#53d8b6;
        --wat-out-bg:rgba(0,168,132,0.11);
        --wat-out-fg:#e9edef;
        --wat-ring:rgba(0,168,132,0.32);
        --wat-shadow:0 10px 32px rgba(0,0,0,0.45);
      }
      *,*::before,*::after{box-sizing:border-box}
      button,textarea,input,select{font:inherit}
      button{cursor:pointer;transition:background .15s ease,border-color .15s ease,transform .1s ease,opacity .15s ease}
      button:active:not(:disabled){transform:scale(0.97)}
      button:focus-visible,textarea:focus-visible,input:focus-visible,select:focus-visible{outline:none;box-shadow:0 0 0 2.5px var(--wat-ring)}
    `;

    function applyTheme(host) {
      host.setAttribute("data-theme", wa.isDarkMode() ? "dark" : "light");
    }

    function syncAllThemes() {
      const mode = wa.isDarkMode() ? "dark" : "light";
      for (const h of hosts) {
        if (!h.isConnected) {
          hosts.delete(h);
          continue;
        }
        h.setAttribute("data-theme", mode);
      }
    }

    let themeFrame = 0;
    function scheduleThemeSync() {
      if (themeFrame) return;
      themeFrame = requestAnimationFrame(() => {
        themeFrame = 0;
        syncAllThemes();
      });
    }

    const themeObserver = new MutationObserver(scheduleThemeSync);
    const themeOpts = { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-color-scheme"] };
    if (document.body) themeObserver.observe(document.body, themeOpts);
    if (document.documentElement) themeObserver.observe(document.documentElement, themeOpts);
    window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", scheduleThemeSync);

    function ui(parent, css, markup) {
      const host = document.createElement("span");
      host.setAttribute(wa.OWN_ATTR, "");
      applyTheme(host);
      hosts.add(host);
      const shadowRoot = host.attachShadow({ mode: "closed" });
      shadowCopy.register(host, shadowRoot);
      const style = document.createElement("style");
      style.textContent = THEME_CSS + css;
      shadowRoot.innerHTML = markup;
      shadowRoot.prepend(style);
      parent?.append(host);
      return { root: shadowRoot, host };
    }

    let activeChatKey = "";

    async function request(text, mode, languageOverride) {
      let reply;
      const resolved = WAT.prefs.resolveChatLanguages(prefs, activeChatKey);
      const language = languageOverride || (mode === "read" ? resolved.readLanguage : resolved.replyLanguage);
      try {
        reply = await chrome.runtime.sendMessage({
          kind: "translate",
          mode,
          text,
          language,
          providerId: prefs.providerId
        });
      } catch {
        throw new Error(t("errDisconnected"));
      }
      if (!reply?.ok) throw new Error(reply?.error || "Request failed.");
      return reply.text;
    }

    const panelCSS = `:host{position:fixed;right:20px;bottom:78px;z-index:2147483000;font:13.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:var(--wat-fg)}
      section{width:min(360px,calc(100vw - 36px));max-height:72vh;overflow:auto;background:var(--wat-surface);border:1px solid var(--wat-border);border-radius:16px;padding:16px;box-shadow:var(--wat-shadow)}
      header,nav,.actions{display:flex;align-items:center;gap:6px}
      header{justify-content:space-between;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--wat-border)}
      strong{font-size:15.5px;font-weight:700;letter-spacing:-0.01em}
      button{border:0;background:var(--wat-chip-bg);color:var(--wat-chip-fg);border-radius:8px;padding:6px 11px;font-size:12.5px;font-weight:600}
      button:hover:not(:disabled){background:var(--wat-chip-hover)}
      nav{background:var(--wat-bar-bg);padding:3px;border-radius:10px;margin:0 0 12px}
      nav button{flex:1;background:transparent;color:var(--wat-muted);border-radius:8px;padding:6px 10px}
      nav button[aria-pressed=true]{background:var(--wat-surface);color:var(--wat-fg);box-shadow:0 1px 3px rgba(0,0,0,0.12)}
      .primary,#launcher{background:var(--wat-primary);color:#ffffff}
      .primary:hover:not(:disabled),#launcher:hover{background:var(--wat-primary-hover)}
      button:disabled{opacity:.5;cursor:default}
      textarea{width:100%;min-height:88px;padding:9px 11px;border:1px solid var(--wat-input-border);border-radius:10px;resize:vertical;color:var(--wat-fg);background:var(--wat-input-bg);margin-bottom:10px}
      output{display:block;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;margin:10px 0 0;padding:10px 12px;border-radius:10px;background:var(--wat-out-bg);border-inline-start:2.5px solid var(--wat-accent);font-size:13.5px}
      output:empty{display:none}
      label{display:block;font-size:12px;font-weight:600;color:var(--wat-muted);margin-bottom:6px}
      #launcher{display:block;margin-left:auto;border-radius:999px;box-shadow:var(--wat-shadow);padding:9px 16px;font-weight:650;font-size:13px}
      button[hidden],section[hidden]{display:none!important}`;

    const { root: panelRoot } = ui(
      document.body,
      panelCSS,
      `<section hidden aria-label="${t("panelTitle")}"><header><strong>${t("panelTitle")}</strong><div><button id="settings">${t("panelSettings")}</button> <button id="close" aria-label="${t("panelClose")}">${t("panelClose")}</button></div></header><nav><button id="reply">${t("panelTabReply")}</button><button id="read">${t("panelTabRead")}</button></nav><label for="source"></label><textarea id="source" maxlength="12000" dir="auto"></textarea><div class="actions"><button id="run" class="primary">${t("btnTranslate")}</button><button id="copy" hidden>${t("panelCopy")}</button></div><output dir="auto" aria-live="polite"></output></section><button id="launcher" aria-expanded="false">${t("barMore")}</button>`
    );

    const q = s => panelRoot.querySelector(s);
    const source = q("textarea");
    const out = q("output");
    const panel = q("section");
    const launcher = q("#launcher");
    let mode = "reply";
    const state = {
      reply: { input: "", text: "", error: "", busy: false, seq: 0 },
      read: { input: "", text: "", error: "", busy: false, seq: 0 }
    };

    function render() {
      const item = state[mode];
      q("label").textContent = mode === "reply" ? t("panelPromptReply") : t("panelPromptRead");
      for (const name of ["reply", "read"]) q("#" + name).setAttribute("aria-pressed", String(mode === name));
      if (source.value !== item.input) source.value = item.input;
      q("#run").disabled = item.busy || !item.input.trim();
      q("#run").textContent = item.busy ? t("btnTranslating") : t("btnTranslate");
      out.textContent = item.error || item.text;
      q("#copy").hidden = !item.text;
      q("#copy").textContent = t("panelCopy");
    }

    function edit(value) {
      Object.assign(state[mode], { input: value, text: "", error: "", busy: false, seq: state[mode].seq + 1 });
      render();
    }
    function select(name) {
      mode = name;
      render();
      source.focus();
    }

    let docked = false;
    function show(open) {
      panel.hidden = !open;
      launcher.hidden = docked || open;
      launcher.setAttribute("aria-expanded", String(open));
      if (open) select(mode);
      else if (!docked) launcher.focus();
    }

    let selection = "";
    const captureSelection = (launcher.onpointerdown = () => {
      selection = window.getSelection()?.toString().trim() || "";
    });
    const openPanel = (launcher.onclick = () => {
      const value = selection || window.getSelection()?.toString().trim();
      selection = "";
      if (value) {
        mode = "read";
        edit(value);
      }
      show(true);
    });

    q("#close").onclick = () => show(false);
    panelRoot.addEventListener("keydown", e => {
      if (e.key === "Escape") show(false);
    });
    q("#reply").onclick = () => select("reply");
    q("#read").onclick = () => select("read");
    source.oninput = () => edit(source.value);
    q("#settings").onclick = () => {
      try {
        chrome.runtime.sendMessage({ kind: "settings" }).catch(() => {
          out.textContent = t("errDisconnected");
        });
      } catch {
        out.textContent = t("errDisconnected");
      }
    };
    q("#run").onclick = async event => {
      if (!event.isTrusted) return;
      const item = state[mode];
      const seq = ++item.seq;
      item.busy = true;
      item.error = "";
      item.text = "";
      render();
      try {
        const text = await request(item.input, mode);
        if (item.seq === seq) item.text = text;
      } catch (error) {
        if (item.seq === seq) item.error = error.message;
      } finally {
        if (item.seq === seq) item.busy = false;
        render();
      }
    };
    q("#copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(state[mode].text);
        q("#copy").textContent = t("panelCopied");
      } catch {
        q("#copy").textContent = t("panelCopy");
      }
    };

    const stored = await chrome.storage.local.get(null);
    const prefs = WAT.prefs.mergePreferences(stored);
    let updateMessages;
    let updateComposer;

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !chrome.runtime?.id) return;
      try {
        chrome.storage.local
          .get(null)
          .then(latest => {
            Object.assign(prefs, WAT.prefs.mergePreferences(latest));
            updateMessages?.(changes);
            updateComposer?.(changes);
            for (const name of ["read", "reply"]) {
              if (changes.providerId || changes.providerConfigs || changes.customPrompt || changes[name === "read" ? "readLanguage" : "replyLanguage"]) {
                const item = state[name];
                Object.assign(item, { seq: item.seq + 1, text: "", error: "", busy: false });
              }
            }
            render();
          })
          .catch(() => {});
      } catch {}
    });

    const shared = {
      prefs,
      ui,
      request,
      getActiveChatKey: () => activeChatKey
    };

    updateMessages = WAT.mountMessageTranslations(shared);
    updateComposer = WAT.mountDraftTranslation({
      ...shared,
      openPanel,
      captureSelection,
      onChatChange(nextKey) {
        scheduleThemeSync();
        if (activeChatKey !== nextKey) {
          activeChatKey = nextKey;
          updateMessages?.({ chatLanguages: { newValue: prefs.chatLanguages } });
        }
      },
      dockPanel(value) {
        docked = value;
        const hidden = value || !panel.hidden;
        if (launcher.hidden !== hidden) launcher.hidden = hidden;
      }
    });

    render();
  })();
})(typeof globalThis !== "undefined" ? globalThis : self);
