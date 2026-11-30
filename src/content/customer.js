(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function showToast(ui, message, tone = "info") {
    const css = `@keyframes watToastIn{from{opacity:0;transform:translate(-50%,-12px)}to{opacity:1;transform:translate(-50%,0)}}
      .toast{position:fixed;top:22px;left:50%;transform:translate(-50%,0);margin:0;z-index:2147483647;max-width:min(460px,92vw);padding:11px 16px;border-radius:12px;border:1px solid transparent;font:600 13.5px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,0.28);display:flex;align-items:center;gap:9px;animation:watToastIn .2s ease;overflow-wrap:anywhere}
      .toast[data-tone="success"]{background:#065f46;color:#ecfdf5;border-color:#10b981}
      .toast[data-tone="info"]{background:#1e3a5f;color:#eff6ff;border-color:#3b82f6}
      .toast[data-tone="error"]{background:#991b1b;color:#fef2f2;border-color:#ef4444}
      .icon{font-size:15px;line-height:1;flex-shrink:0}`;
    const icons = { success: "✓", info: "ℹ", error: "✕" };
    const { host, root } = ui(
      document.body,
      css,
      `<div class="toast" role="alert" data-tone="${tone}" popover="manual"><span class="icon">${icons[tone] || "ℹ"}</span><span class="msg"></span></div>`
    );
    const toast = root.querySelector(".toast");
    root.querySelector(".msg").textContent = message;
    try {
      toast.showPopover?.();
    } catch {
      // Fallback to fixed positioning if popover is unavailable
    }
    setTimeout(() => {
      try {
        toast.hidePopover?.();
      } catch {}
      host.remove();
    }, tone === "error" ? 5000 : 3800);
  }

  function openCustomerForm(ui, inquiry, prefs, prefill) {
    const { t } = WAT.i18n;
    const chat = WAT.wa.getActiveChatInfo();
    if (!chat) return;

    const css = `:host{font:13.5px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
      dialog{width:min(480px,94vw);max-height:88vh;overflow:auto;border:1px solid var(--wat-border);border-radius:16px;padding:20px;color:var(--wat-fg);background:var(--wat-surface);box-shadow:var(--wat-shadow);font:inherit}
      dialog::backdrop{background:rgba(11,20,26,0.52);backdrop-filter:blur(4px)}
      h2{margin:0;font-size:17px;font-weight:700;letter-spacing:-0.01em}
      header,.actions{display:flex;align-items:center;justify-content:space-between;gap:8px}
      header{padding-bottom:12px;border-bottom:1px solid var(--wat-border)}
      #chatName{font-size:12.5px;color:var(--wat-muted);margin:10px 0 4px}
      fieldset{border:0;margin:0;padding:0}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}
      @media (max-width:460px){.grid{grid-template-columns:1fr}}
      label{display:block;margin-top:10px;font-size:12px;font-weight:600;color:var(--wat-fg)}
      .phone-row{display:flex;align-items:center;gap:6px;margin-top:4px}
      .phone-row input{margin-top:0;flex:1;min-width:0}
      .lookup-btn{padding:7px 9px;font-size:12px;white-space:nowrap;flex-shrink:0}
      input,textarea{width:100%;margin-top:4px;border:1px solid var(--wat-input-border);border-radius:9px;padding:8px 10px;font:inherit;color:var(--wat-fg);background:var(--wat-input-bg);transition:border-color .15s ease,box-shadow .15s ease}
      input:focus,textarea:focus{outline:none;border-color:var(--wat-primary);box-shadow:0 0 0 3px var(--wat-ring)}
      textarea{resize:vertical}
      button{border:0;border-radius:9px;background:var(--wat-chip-bg);color:var(--wat-chip-fg);padding:7px 13px;font-size:13px;font-weight:600}
      button:hover:not(:disabled){background:var(--wat-chip-hover)}
      button:disabled{opacity:.5;cursor:default}
      button[type=submit]{background:var(--wat-primary);color:#ffffff}
      button[type=submit]:hover:not(:disabled){background:var(--wat-primary-hover)}
      p{margin:8px 0;overflow-wrap:anywhere}
      small{color:var(--wat-muted);font-size:12px}
      @keyframes watShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
      #status{font-size:13px;font-weight:600;padding:9px 12px;border-radius:10px;border:1px solid var(--wat-border);background:var(--wat-bar-bg);color:var(--wat-fg)}
      #status[data-tone="success"]{background:rgba(16,185,129,0.14);border-color:#10b981;color:#059669}
      #status[data-tone="info"]{background:rgba(59,130,246,0.12);border-color:#3b82f6;color:#2563eb}
      #status[data-tone="error"]{background:rgba(239,68,68,0.12);border-color:#ef4444;color:#dc2626;animation:watShake .24s ease}
      :host([data-theme="dark"]) #status[data-tone="success"]{color:#6ee7b7}
      :host([data-theme="dark"]) #status[data-tone="info"]{color:#93c5fd}
      :host([data-theme="dark"]) #status[data-tone="error"]{color:#fca5a5}
      #status:empty{display:none}
      .actions{margin-top:14px;padding-top:12px;border-top:1px solid var(--wat-border);justify-content:flex-end}
      [hidden]{display:none!important}`;

    const { host, root } = ui(
      document.body,
      css,
      `<dialog aria-labelledby="customerTitle"><header><h2 id="customerTitle">${t("customerModalTitle")}</h2>
        <button type="button" id="close" aria-label="${t("panelClose")}">${t("panelClose")}</button></header>
        <p id="chatName"></p><form><fieldset>
        <div class="grid">
          <label>${t("fieldName")}<input name="name" maxlength="120"></label>
          <label>${t("fieldWhatsapp")}<div class="phone-row"><input name="whatsapp" type="tel" required placeholder="+86 / +1 ..." maxlength="36"><button type="button" id="lookupBtn" class="lookup-btn" hidden>${t("customerLookupBtn")}</button></div></label>
          <label>${t("fieldCompany")}<input name="company" maxlength="200"></label>
          <label>${t("fieldCountry")}<input name="country" maxlength="100"></label>
        </div>
        <label>${t("fieldEmail")}<input name="email" type="email" maxlength="254"></label>
        <label>${t("fieldInquiry")}<textarea name="inquiry" rows="3" maxlength="4000"></textarea></label>
        </fieldset><p><small id="destination"></small></p><p role="status" id="status"></p>
        <div class="actions"><button type="button" id="connect">${t("panelSettings")}</button>
        <button type="submit" disabled>${t("customerSubmitBtn")}</button></div></form></dialog>`
    );

    const dialog = root.querySelector("dialog");
    const form = root.querySelector("form");
    const fields = form.elements;
    const status = root.querySelector("#status");
    const submit = root.querySelector('[type="submit"]');
    const lookupBtn = root.querySelector("#lookupBtn");
    const fieldset = form.querySelector("fieldset");

    let destination = "";
    let adapterId = prefs.crmAdapterId || "local";
    let busy = false;
    let complete = false;
    let previousPayload = "";
    let requestId = "";
    let lastLookedUpPhone = "";
    let lookupTimer = 0;
    let lookupSeq = 0;
    let isUpdateMode = false;
    let remoteCustomerId = "";

    function setStatus(message, tone = "info", withToast = false) {
      status.dataset.tone = tone;
      const prefix = tone === "success" ? "✓ " : tone === "error" ? "✕ " : tone === "info" ? "ℹ " : "";
      status.textContent = message ? prefix + message : "";
      if (message) status.scrollIntoView({ block: "nearest", behavior: "smooth" });
      if (withToast && message) showToast(ui, message, tone);
    }

    root.querySelector("#chatName").textContent = chat.title ? t("customerCurrentChat", chat.title) : "";

    const jidMatch = String(chat.jid || "").match(/^(\d{7,15})@(?:c\.us|s\.whatsapp\.net)$/i);
    const jidPhone = jidMatch ? `+${jidMatch[1]}` : "";
    const titlePhone = chat.title ? WAT.utils.normalizePhone(chat.title) : "";
    const localRecords = Array.isArray(prefs.crmLocalRecords) ? prefs.crmLocalRecords : [];
    const existingRecord = chat.group
      ? null
      : localRecords.find(r => chat.chatKey && r.chat_key && r.chat_key === chat.chatKey) ||
        localRecords.find(
          r =>
            (jidPhone && r.whatsapp === jidPhone) ||
            (titlePhone && r.whatsapp === titlePhone) ||
            (chat.title && r.name === chat.title)
        ) ||
        null;

    const extracted = WAT.utils.extractInquiryFields(inquiry);
    if (existingRecord) {
      fields.name.value = (existingRecord.name || "").slice(0, 120);
      fields.whatsapp.value = (existingRecord.whatsapp || "").slice(0, 36);
      fields.company.value = (existingRecord.company || prefill?.company || extracted.company || "").slice(0, 200);
      fields.country.value = (existingRecord.country || prefill?.country || extracted.country || "").slice(0, 100);
      fields.email.value = (existingRecord.email || prefill?.email || extracted.email || "").slice(0, 254);
      const prevInquiry = String(existingRecord.inquiry || "").trim();
      const extraInquiry = String(inquiry || "").trim();
      const mergedInquiry =
        extraInquiry && !prevInquiry.includes(extraInquiry)
          ? prevInquiry
            ? `${prevInquiry}\n${extraInquiry}`
            : extraInquiry
          : prevInquiry;
      fields.inquiry.value = mergedInquiry.slice(0, 4000);
      isUpdateMode = true;
      remoteCustomerId = existingRecord.remote_id || "";
      submit.textContent = t("customerUpdateBtn");
      setStatus(t("customerLoadedExisting", remoteCustomerId || existingRecord.customer_id), "info");
    } else {
      if (chat.group) {
        setStatus(t("customerGroupNotice"), "info");
      } else {
        if (chat.title && !titlePhone) {
          fields.name.value = chat.title.slice(0, 120);
        }
        if (titlePhone || jidPhone) {
          fields.whatsapp.value = (titlePhone || jidPhone).slice(0, 36);
        }
      }
      fields.inquiry.value = (inquiry || "").slice(0, 4000);
      fields.email.value = (prefill?.email || extracted.email || "").slice(0, 254);
      fields.company.value = (prefill?.company || extracted.company || "").slice(0, 200);
      fields.country.value = (prefill?.country || extracted.country || "").slice(0, 100);
    }

    let countryManuallyEdited = Boolean(fields.country.value);
    let lastAutoCountry = "";
    function syncCountryFromPhone() {
      if (countryManuallyEdited && fields.country.value.trim() && fields.country.value !== lastAutoCountry) {
        return;
      }
      const detected = WAT.utils.countryFromPhone(fields.whatsapp.value);
      if (detected) {
        fields.country.value = detected;
        lastAutoCountry = detected;
        countryManuallyEdited = false;
      }
    }
    syncCountryFromPhone();
    function applyCloudRecord(record, customerId) {
      if (record.name && (!fields.name.value.trim() || fields.name.value.trim() === chat.title)) {
        fields.name.value = record.name.slice(0, 120);
      }
      if (record.company) fields.company.value = record.company.slice(0, 200);
      if (record.email) fields.email.value = record.email.slice(0, 254);
      if (record.country) {
        fields.country.value = record.country.slice(0, 100);
        countryManuallyEdited = true;
      }
      const cloudInq = String(record.inquiry || "").trim();
      const curInq = String(fields.inquiry.value || "").trim();
      if (cloudInq) {
        fields.inquiry.value =
          curInq && !cloudInq.includes(curInq) ? `${cloudInq}\n${curInq}`.slice(0, 4000) : cloudInq.slice(0, 4000);
      }
      isUpdateMode = true;
      if (customerId) remoteCustomerId = customerId;
      submit.textContent = t("customerUpdateBtn");
      setStatus(t("customerCloudFound", customerId || record.whatsapp), "info");
    }

    async function runCloudLookup({ silent = false } = {}) {
      if (adapterId !== "webhook" || !destination || busy || complete) return;
      const phone = WAT.utils.normalizePhone(fields.whatsapp.value);
      if (!phone) {
        if (!silent) {
          setStatus(t("errInvalidPhone"), "error");
          fields.whatsapp.focus();
        }
        return;
      }
      if (silent && phone === lastLookedUpPhone) return;
      lastLookedUpPhone = phone;
      const mySeq = ++lookupSeq;
      lookupBtn.disabled = true;
      lookupBtn.textContent = t("customerLookupLoading");
      try {
        const reply = await chrome.runtime.sendMessage({
          kind: "lookupCustomer",
          whatsapp: phone,
          chatKey: chat.group ? "" : chat.chatKey || ""
        });
        if (mySeq !== lookupSeq || !dialog.open) return;
        if (!reply?.ok) {
          if (!silent) setStatus(reply?.error || t("errDisconnected"), "error");
          return;
        }
        if (reply.found && reply.customer) {
          applyCloudRecord(reply.customer, reply.customerId);
        } else if (!silent) {
          setStatus(
            reply.unsupported ? t("customerLookupUnsupported") : t("customerLookupNotFound"),
            "info"
          );
        }
      } catch {
        if (!silent && mySeq === lookupSeq) setStatus(t("errDisconnected"), "error");
      } finally {
        if (mySeq === lookupSeq) {
          lookupBtn.disabled = false;
          lookupBtn.textContent = t("customerLookupBtn");
        }
      }
    }

    lookupBtn.onclick = event => {
      if (event.isTrusted) runCloudLookup({ silent: false });
    };

    fields.whatsapp.addEventListener("input", () => {
      syncCountryFromPhone();
      clearTimeout(lookupTimer);
      if (adapterId === "webhook" && destination && WAT.utils.normalizePhone(fields.whatsapp.value)) {
        lookupTimer = setTimeout(() => runCloudLookup({ silent: true }), 650);
      }
    });
    fields.country.addEventListener("input", () => {
      countryManuallyEdited = fields.country.value.trim() !== "" && fields.country.value !== lastAutoCountry;
    });

    function close() {
      if (!busy) dialog.close();
    }
    dialog.oncancel = event => {
      if (busy) event.preventDefault();
    };
    dialog.onclose = () => {
      clearTimeout(lookupTimer);
      lookupSeq++;
      try {
        chrome.storage.onChanged.removeListener(onSettings);
      } catch {}
      host.remove();
    };
    root.querySelector("#close").onclick = close;
    root.querySelector("#connect").onclick = () => {
      try {
        chrome.runtime.sendMessage({ kind: "settings" }).catch(() => {
          setStatus(t("errDisconnected"), "error");
        });
      } catch {
        setStatus(t("errDisconnected"), "error");
      }
    };

    function showDestination(currentAdapter, endpoint) {
      adapterId = currentAdapter || "local";
      if (adapterId === "local") {
        destination = "local";
        root.querySelector("#destination").textContent = t("customerTargetLocal");
        submit.disabled = busy || complete;
        lookupBtn.hidden = true;
      } else {
        destination = endpoint || "";
        root.querySelector("#destination").textContent = destination
          ? t("customerTargetWebhook", destination)
          : t("customerNotConfigured");
        submit.disabled = !destination || busy || complete;
        lookupBtn.hidden = !destination;
      }
    }

    function onSettings(changes, area) {
      if (area !== "local" || !chrome.runtime?.id) return;
      if (changes.crmAdapterId || changes.crmConfig) {
        try {
          chrome.storage.local
            .get(["crmAdapterId", "crmConfig"])
            .then(data => {
              showDestination(data.crmAdapterId, data.crmConfig?.endpoint);
            })
            .catch(() => {});
        } catch {}
      }
    }
    try {
      chrome.storage.onChanged.addListener(onSettings);
    } catch {}
    showDestination(prefs.crmAdapterId, prefs.crmConfig?.endpoint);

    form.onsubmit = async event => {
      event.preventDefault();
      if (!event.isTrusted || busy || complete || !destination) return;
      const now = WAT.wa.getActiveChatInfo();
      if (!now || now.header !== chat.header || now.title !== chat.title || (chat.jid && now.jid && now.jid !== chat.jid)) {
        setStatus(t("errChatSwitched"), "error", true);
        return;
      }
      const phone = WAT.utils.normalizePhone(fields.whatsapp.value);
      if (!phone) {
        setStatus(t("errInvalidPhone"), "error", true);
        fields.whatsapp.focus();
        return;
      }
      const customer = Object.fromEntries(new FormData(form).entries());
      customer.whatsapp = phone;
      const payload = JSON.stringify([adapterId, destination, customer]);
      if (payload !== previousPayload) {
        previousPayload = payload;
        requestId = crypto.randomUUID();
      }
      busy = true;
      fieldset.disabled = submit.disabled = true;
      submit.textContent = t("customerSubmitting");
      setStatus(t("customerSubmitting"), "loading");
      try {
        const reply = await chrome.runtime.sendMessage({
          kind: "createCustomer",
          destination: adapterId === "webhook" ? destination : "",
          customer,
          chatKey: chat.group ? "" : chat.chatKey || "",
          existingCustomerId: existingRecord ? existingRecord.customer_id : "",
          isUpdate: isUpdateMode,
          remoteCustomerId,
          requestId
        });
        if (!reply?.ok) throw new Error(reply?.error || "Request failed.");
        complete = true;
        const isExisting = reply.status === "existing";
        const isUpdated = reply.status === "updated";
        const msg = isUpdated
          ? t("customerUpdated", reply.customerId)
          : reply.updateUnsupported
            ? t("customerUpdateUnsupported", reply.customerId)
            : isExisting
              ? t("customerExisting", reply.customerId)
              : t("customerCreated", reply.customerId);
        setStatus(msg, isExisting ? "info" : "success", true);
        submit.textContent = "✓";
        setTimeout(() => {
          if (dialog.open) dialog.close();
        }, 1200);
      } catch (error) {
        const msg = error.message || t("errDisconnected");
        setStatus(msg, "error", true);
        submit.textContent = isUpdateMode ? t("customerUpdateBtn") : t("customerSubmitBtn");
      } finally {
        busy = false;
        fieldset.disabled = complete;
        submit.disabled = complete || !destination;
      }
    };

    dialog.showModal();
    if (!existingRecord && adapterId === "webhook" && destination && WAT.utils.normalizePhone(fields.whatsapp.value)) {
      runCloudLookup({ silent: true });
    }
  }

  WAT.openCustomerForm = openCustomerForm;
})(typeof globalThis !== "undefined" ? globalThis : self);
