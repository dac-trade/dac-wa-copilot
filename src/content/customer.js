(function (root) {
  const WAT = (root.WAT = root.WAT || {});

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
      #status{font-size:12.5px;color:var(--wat-primary);font-weight:500}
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
          <label>${t("fieldWhatsapp")}<input name="whatsapp" type="tel" required placeholder="+86 / +1 ..." maxlength="36"></label>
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
    const fieldset = form.querySelector("fieldset");

    let destination = "";
    let adapterId = prefs.crmAdapterId || "local";
    let busy = false;
    let complete = false;
    let previousPayload = "";
    let requestId = "";

    root.querySelector("#chatName").textContent = chat.title ? t("customerCurrentChat", chat.title) : "";
    if (chat.group) {
      status.textContent = t("customerGroupNotice");
    } else if (chat.title && !WAT.utils.normalizePhone(chat.title)) {
      fields.name.value = chat.title.slice(0, 120);
    }

    fields.inquiry.value = (inquiry || "").slice(0, 4000);
    const extracted = WAT.utils.extractInquiryFields(inquiry);
    fields.email.value = (prefill?.email || extracted.email || "").slice(0, 254);
    fields.company.value = (prefill?.company || extracted.company || "").slice(0, 200);
    fields.country.value = (prefill?.country || extracted.country || "").slice(0, 100);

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
    fields.whatsapp.addEventListener("input", syncCountryFromPhone);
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
      chrome.storage.onChanged.removeListener(onSettings);
      host.remove();
    };
    root.querySelector("#close").onclick = close;
    root.querySelector("#connect").onclick = () =>
      chrome.runtime.sendMessage({ kind: "settings" }).catch(() => {
        status.textContent = t("errDisconnected");
      });

    function showDestination(currentAdapter, endpoint) {
      adapterId = currentAdapter || "local";
      if (adapterId === "local") {
        destination = "local";
        root.querySelector("#destination").textContent = t("customerTargetLocal");
        submit.disabled = busy || complete;
      } else {
        destination = endpoint || "";
        root.querySelector("#destination").textContent = destination
          ? t("customerTargetWebhook", destination)
          : t("customerNotConfigured");
        submit.disabled = !destination || busy || complete;
      }
    }

    function onSettings(changes, area) {
      if (area !== "local") return;
      if (changes.crmAdapterId || changes.crmConfig) {
        chrome.storage.local.get(["crmAdapterId", "crmConfig"]).then(data => {
          showDestination(data.crmAdapterId, data.crmConfig?.endpoint);
        });
      }
    }
    chrome.storage.onChanged.addListener(onSettings);
    showDestination(prefs.crmAdapterId, prefs.crmConfig?.endpoint);

    form.onsubmit = async event => {
      event.preventDefault();
      if (!event.isTrusted || busy || complete || !destination) return;
      const now = WAT.wa.getActiveChatInfo();
      if (!now || now.header !== chat.header || now.title !== chat.title || (chat.jid && now.jid && now.jid !== chat.jid)) {
        status.textContent = t("errChatSwitched");
        return;
      }
      const phone = WAT.utils.normalizePhone(fields.whatsapp.value);
      if (!phone) {
        status.textContent = t("errInvalidPhone");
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
      status.textContent = t("customerSubmitting");
      try {
        const reply = await chrome.runtime.sendMessage({
          kind: "createCustomer",
          destination: adapterId === "webhook" ? destination : "",
          customer,
          requestId
        });
        if (!reply?.ok) throw new Error(reply?.error || "Request failed.");
        complete = true;
        status.textContent =
          reply.status === "existing"
            ? t("customerExisting", reply.customerId)
            : t("customerCreated", reply.customerId);
      } catch (error) {
        status.textContent = error.message || t("errDisconnected");
      } finally {
        busy = false;
        fieldset.disabled = complete;
        submit.disabled = complete || !destination;
      }
    };

    dialog.showModal();
  }

  WAT.openCustomerForm = openCustomerForm;
})(typeof globalThis !== "undefined" ? globalThis : self);
