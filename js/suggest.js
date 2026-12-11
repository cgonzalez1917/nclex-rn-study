(function () {
  "use strict";

  var footer = document.querySelector(".site-footer .wrap");
  if (!footer) return;

  var form = document.createElement("form");
  form.className = "suggest-bar";
  form.setAttribute("novalidate", "novalidate");
  form.autocomplete = "off";

  var label = document.createElement("label");
  label.className = "suggest-label";
  label.htmlFor = "suggest-message";
  label.textContent = "Suggest a change or addition";

  var row = document.createElement("div");
  row.className = "suggest-row";

  var message = document.createElement("textarea");
  message.id = "suggest-message";
  message.name = "message";
  message.maxLength = 2000;
  message.rows = 2;
  message.required = true;
  message.placeholder = "What should we change or add?";

  var nameField = document.createElement("input");
  nameField.type = "text";
  nameField.name = "name";
  nameField.maxLength = 80;
  nameField.autocomplete = "name";
  nameField.placeholder = "Your name (optional)";
  nameField.setAttribute("aria-label", "Your name (optional)");

  var honeypotWrap = document.createElement("div");
  honeypotWrap.className = "sr-only";
  honeypotWrap.setAttribute("aria-hidden", "true");
  var honeypot = document.createElement("input");
  honeypot.type = "text";
  honeypot.name = "website";
  honeypot.tabIndex = -1;
  honeypot.autocomplete = "off";
  honeypot.setAttribute("aria-hidden", "true");
  honeypotWrap.appendChild(honeypot);

  var send = document.createElement("button");
  send.type = "submit";
  send.className = "btn btn-primary";
  send.textContent = "Send";

  var status = document.createElement("p");
  status.className = "suggest-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  row.appendChild(message);
  row.appendChild(nameField);
  row.appendChild(send);
  form.appendChild(label);
  form.appendChild(row);
  form.appendChild(honeypotWrap);
  form.appendChild(status);

  var note = footer.querySelector("p");
  if (note) footer.insertBefore(form, note);
  else footer.appendChild(form);

  function pagePath() {
    return (location.pathname + location.search + location.hash).slice(0, 200);
  }

  function questionId() {
    var nodes = document.querySelectorAll("[data-item-id]");
    var i;
    for (i = nodes.length - 1; i >= 0; i -= 1) {
      var el = nodes[i];
      if (el.closest("[hidden]")) continue;
      if (el.dataset.itemId) return el.dataset.itemId.slice(0, 80);
    }
    return "";
  }

  function showStatus(kind, text) {
    status.className = "suggest-status is-" + kind;
    status.textContent = text;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = message.value.trim();
    if (text.length < 3) {
      showStatus("error", "Write at least a few words so we know what you mean.");
      message.focus();
      return;
    }
    send.disabled = true;
    showStatus("pending", "Sending…");
    fetch("/api/suggestions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: text,
        name: nameField.value.trim(),
        page: pagePath(),
        question_id: questionId(),
        website: honeypot.value
      })
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (body) {
        return { ok: response.ok, status: response.status, body: body };
      });
    }).then(function (result) {
      if (result.ok) {
        message.value = "";
        showStatus("ok", "Thanks, got it!");
        return;
      }
      var detail = result.body && result.body.error ? result.body.error : "Could not send that. Please try again.";
      showStatus("error", detail);
    }).catch(function () {
      showStatus("error", "Could not send that. Please try again.");
    }).then(function () {
      send.disabled = false;
    });
  });
})();
