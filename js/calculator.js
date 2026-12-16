(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  function mountCalculator(parent) {
    const wrap = document.createElement("div");
    wrap.className = "calc-wrap";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "btn btn-ghost btn-small";
    toggle.textContent = "Calculator";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "harbor-calculator");
    const panel = document.createElement("div");
    panel.className = "calc-panel";
    panel.id = "harbor-calculator";
    panel.hidden = true;
    const display = document.createElement("input");
    display.className = "calc-display";
    display.type = "text";
    display.readOnly = true;
    display.value = "0";
    display.setAttribute("aria-label", "Calculator display");
    panel.appendChild(display);
    const keys = document.createElement("div");
    keys.className = "calc-keys";
    const labels = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "C", "+", "⌫", "="];
    let entry = "0";
    let stored = null;
    let op = null;
    let fresh = true;

    function show(value) {
      display.value = value;
    }

    function compute(left, operator, right) {
      const a = Number(left);
      const b = Number(right);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return "Error";
      let result;
      if (operator === "+") result = a + b;
      else if (operator === "−") result = a - b;
      else if (operator === "×") result = a * b;
      else if (operator === "÷") {
        if (b === 0) return "Error";
        result = a / b;
      } else return String(right);
      const text = String(Math.round(result * 1e10) / 1e10);
      return text;
    }

    function press(label) {
      if (label === "C") {
        entry = "0";
        stored = null;
        op = null;
        fresh = true;
        show("0");
        return;
      }
      if (label === "⌫") {
        entry = entry.length > 1 ? entry.slice(0, -1) : "0";
        fresh = false;
        show(entry);
        return;
      }
      if (label === "+" || label === "−" || label === "×" || label === "÷") {
        if (op && stored != null && !fresh) {
          const next = compute(stored, op, entry);
          stored = next === "Error" ? null : next;
          show(next);
          entry = next === "Error" ? "0" : next;
        } else {
          stored = entry;
        }
        op = label;
        fresh = true;
        return;
      }
      if (label === "=") {
        if (op && stored != null) {
          const next = compute(stored, op, entry);
          show(next);
          entry = next === "Error" ? "0" : next;
          stored = null;
          op = null;
          fresh = true;
        }
        return;
      }
      if (label === ".") {
        if (fresh) {
          entry = "0.";
          fresh = false;
        } else if (entry.indexOf(".") === -1) entry += ".";
        show(entry);
        return;
      }
      if (fresh || entry === "0") entry = label;
      else entry += label;
      fresh = false;
      show(entry);
    }

    labels.forEach(function (label) {
      const key = document.createElement("button");
      key.type = "button";
      key.className = "calc-key";
      key.textContent = label;
      if (label === "=") key.className += " calc-key-wide";
      key.addEventListener("click", function () { press(label); });
      keys.appendChild(key);
    });
    panel.appendChild(keys);
    panel.addEventListener("keydown", function (event) {
      const map = { "/": "÷", "*": "×", "-": "−", "+": "+", Enter: "=", "=": "=", Backspace: "⌫", Escape: "C", ".": "." };
      if (map[event.key]) {
        event.preventDefault();
        press(map[event.key]);
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        press(event.key);
      }
    });
    toggle.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", panel.hidden ? "false" : "true");
      if (!panel.hidden) display.focus();
    });
    wrap.appendChild(toggle);
    wrap.appendChild(panel);
    parent.appendChild(wrap);
    return wrap;
  }

  Harbor.mountCalculator = mountCalculator;
})(typeof window !== "undefined" ? window : globalThis);
