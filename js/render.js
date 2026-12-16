(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});
  const h = Harbor.h;

  function makeTable(columns, rows) {
    const table = h("table");
    const head = h("thead");
    head.appendChild(h("tr", {}, columns.map(function (column) {
      return h("th", { scope: "col", text: String(column) });
    })));
    table.appendChild(head);
    const body = h("tbody");
    rows.forEach(function (row) {
      body.appendChild(h("tr", {}, row.map(function (cell) {
        return h("td", { text: String(cell) });
      })));
    });
    table.appendChild(body);
    return table;
  }

  function wrapTable(table) {
    return h("div", { class: "table-scroll" }, [
      h("p", { class: "scroll-hint", text: "Swipe sideways if a column is off the screen." }),
      table
    ]);
  }

  function mountSourceLine(parent, sources) {
    if (!sources || !sources.length) return;
    const line = h("p", { class: "source-line" });
    line.appendChild(document.createTextNode("Source: "));
    sources.forEach(function (source, index) {
      if (index) line.appendChild(document.createTextNode(" · "));
      if (source.url) {
        line.appendChild(h("a", {
          href: source.url,
          rel: "noopener noreferrer",
          target: "_blank",
          text: source.label
        }));
      } else {
        line.appendChild(document.createTextNode(source.label));
      }
    });
    parent.appendChild(line);
  }

  function drawStrip(figure, trace) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + trace.width + " " + trace.height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", trace.alt || "Monitor drawing");
    svg.setAttribute("focusable", "false");
    if (trace.grid === "fhr") {
      const x0 = trace.left || 46;
      const x1 = (trace.left || 46) + (trace.plotW || (trace.width - 58));
      for (let i = 0; i <= 16; i += 1) {
        const y = trace.fhrTop + (trace.fhrH / 16) * i;
        const line = document.createElementNS(ns, "line");
        const major = i % 2 === 0;
        line.setAttribute("x1", String(x0));
        line.setAttribute("x2", String(x1));
        line.setAttribute("y1", y.toFixed(1));
        line.setAttribute("y2", y.toFixed(1));
        line.setAttribute("stroke", major ? "#e7b2ac" : "#f6ddd9");
        line.setAttribute("stroke-width", major ? "1" : "0.6");
        svg.appendChild(line);
      }
      const seconds = (trace.minutes || 4) * 60;
      for (let s = 0; s <= seconds; s += 10) {
        const x = x0 + (s / seconds) * (trace.plotW || (x1 - x0));
        const line = document.createElementNS(ns, "line");
        const major = s % 60 === 0;
        line.setAttribute("x1", x.toFixed(1));
        line.setAttribute("x2", x.toFixed(1));
        line.setAttribute("y1", String(trace.fhrTop));
        line.setAttribute("y2", String(trace.fhrTop + trace.fhrH));
        line.setAttribute("stroke", major ? "#e7b2ac" : "#f6ddd9");
        line.setAttribute("stroke-width", major ? "1" : "0.6");
        svg.appendChild(line);
      }
      (trace.guides || []).forEach(function (guide) {
        const line = document.createElementNS(ns, "line");
        line.setAttribute("x1", String(x0));
        line.setAttribute("x2", String(x1));
        line.setAttribute("y1", guide.y.toFixed(1));
        line.setAttribute("y2", guide.y.toFixed(1));
        line.setAttribute("stroke", "#c4a27a");
        line.setAttribute("stroke-width", "1");
        line.setAttribute("stroke-dasharray", "4 3");
        svg.appendChild(line);
      });
    } else {
      for (let x = 0; x <= trace.width; x += trace.small) {
        const line = document.createElementNS(ns, "line");
        const major = x % trace.large === 0;
        line.setAttribute("x1", String(x));
        line.setAttribute("x2", String(x));
        line.setAttribute("y1", "0");
        line.setAttribute("y2", String(trace.height));
        line.setAttribute("stroke", major ? "#e7b2ac" : "#f6ddd9");
        line.setAttribute("stroke-width", major ? "1" : "0.6");
        svg.appendChild(line);
      }
      for (let y = 0; y <= trace.height; y += trace.small) {
        const line = document.createElementNS(ns, "line");
        const major = y % trace.large === 0;
        line.setAttribute("y1", String(y));
        line.setAttribute("y2", String(y));
        line.setAttribute("x1", "0");
        line.setAttribute("x2", String(trace.width));
        line.setAttribute("stroke", major ? "#e7b2ac" : "#f6ddd9");
        line.setAttribute("stroke-width", major ? "1" : "0.6");
        svg.appendChild(line);
      }
    }
    (trace.channels || [{ points: trace.points, stroke: "#0e5966", width: 1.8 }]).forEach(function (channel) {
      const poly = document.createElementNS(ns, "polyline");
      poly.setAttribute("points", channel.points);
      poly.setAttribute("fill", "none");
      poly.setAttribute("stroke", channel.stroke || "#0e5966");
      poly.setAttribute("stroke-width", String(channel.width || 1.8));
      poly.setAttribute("stroke-linejoin", "round");
      poly.setAttribute("stroke-linecap", "round");
      svg.appendChild(poly);
    });
    (trace.labels || []).forEach(function (label) {
      const text = document.createElementNS(ns, "text");
      text.setAttribute("x", String(label.x));
      text.setAttribute("y", String(label.y));
      text.setAttribute("fill", "#3d4f57");
      text.setAttribute("font-size", "12");
      text.setAttribute("font-family", "inherit");
      text.textContent = label.text;
      svg.appendChild(text);
    });
    figure.appendChild(svg);
    figure.appendChild(h("figcaption", { class: "rhythm-caption", text: trace.caption }));
  }

  function mountRhythm(parent, rhythm) {
    const trace = Harbor.rhythmTrace ? Harbor.rhythmTrace(rhythm) : null;
    const figure = h("figure", { class: "rhythm-figure" });
    if (!trace) {
      figure.appendChild(h("p", { text: "This rhythm drawing could not be shown." }));
      parent.appendChild(figure);
      return;
    }
    drawStrip(figure, trace);
    parent.appendChild(figure);
  }

  function mountExhibit(parent, exhibit) {
    if (!exhibit) return;
    const box = h("aside", { class: "exhibit" }, [
      h("h3", { text: exhibit.title || "Client data" })
    ]);
    if (exhibit.body) box.appendChild(h("div", { class: "pre", text: exhibit.body }));
    if (exhibit.columns && exhibit.rows) box.appendChild(wrapTable(makeTable(exhibit.columns, exhibit.rows)));
    if (exhibit.strip) {
      const trace = Harbor.stripTrace ? Harbor.stripTrace(exhibit.strip) : null;
      const figure = h("figure", { class: "rhythm-figure" });
      if (!trace) figure.appendChild(h("p", { text: "This monitor drawing could not be shown." }));
      else drawStrip(figure, trace);
      box.appendChild(figure);
    }
    parent.appendChild(box);
  }

  function materializeTabs(caseObj, itemIndex) {
    const map = new Map();
    const order = [];
    function upsert(tab) {
      if (!map.has(tab.id)) order.push(tab.id);
      map.set(tab.id, tab);
    }
    (caseObj.tabs || []).forEach(upsert);
    for (let i = 0; i <= itemIndex; i += 1) {
      const update = caseObj.items[i] && caseObj.items[i].update;
      if (update && update.tabs) update.tabs.forEach(upsert);
    }
    return order.map(function (id) { return map.get(id); });
  }

  function chartTabTitle(title) {
    const raw = String(title || "").trim();
    const key = raw.toLowerCase().replace(/['’]/g, "");
    const pairs = [
      [/^vitals?$|^vital signs$/, "Vital Signs"],
      [/^labs?$|^laboratory results?$/, "Laboratory Results"],
      [/^nurses notes$|^nursing notes$|^nurse notes$/, "Nurses' Notes"],
      [/^orders?$|^provider orders$/, "Orders"],
      [/^history$|^history and physical$|^h and p$/, "History and Physical"],
      [/^progress notes?$/, "Progress Notes"],
      [/^flow ?sheets?$/, "Flow Sheet"],
      [/^diagnostics?$|^diagnostic results$/, "Diagnostic Results"],
      [/^exam$|^physical exam$|^assessment$/, "Physical Assessment"]
    ];
    for (let i = 0; i < pairs.length; i += 1) {
      if (pairs[i][0].test(key)) return pairs[i][1];
    }
    return raw;
  }

  function mountCaseChrome(parent, caseObj, itemIndex, revealStep) {
    const item = caseObj.items[itemIndex];
    const step = Harbor.stepInfo(item.step);
    const chrome = h("section", { class: "case-shell" });
    chrome.appendChild(h("p", { class: "kicker", text: "Screen " + (itemIndex + 1) + " of " + caseObj.items.length }));
    chrome.appendChild(h("p", { class: "case-title", text: caseObj.title }));
    let stepEl = null;
    if (step && revealStep) {
      stepEl = h("p", { class: "step-line", hidden: true, text: step.name + " — " + step.help });
      chrome.appendChild(stepEl);
    }
    if (item.update && item.update.note) {
      chrome.appendChild(h("p", { class: "update-note", text: "Update · " + item.update.note }));
    }
    const tabs = materializeTabs(caseObj, itemIndex);
    const tabList = h("div", { class: "case-tabs", role: "tablist", "aria-label": "Client record" });
    const panels = [];
    const buttons = [];
    tabs.forEach(function (tab, index) {
      const button = h("button", {
        type: "button",
        class: "tab",
        role: "tab",
        id: caseObj.id + "-tab-" + tab.id,
        "aria-selected": index === 0 ? "true" : "false",
        "aria-controls": caseObj.id + "-panel-" + tab.id,
        tabindex: index === 0 ? "0" : "-1",
        text: chartTabTitle(tab.title)
      });
      const panel = h("div", {
        class: "tab-panel",
        role: "tabpanel",
        id: caseObj.id + "-panel-" + tab.id,
        "aria-labelledby": caseObj.id + "-tab-" + tab.id,
        hidden: index === 0 ? null : true
      });
      if (tab.body) panel.appendChild(h("div", { class: "pre", text: tab.body }));
      if (tab.columns && tab.rows) panel.appendChild(wrapTable(makeTable(tab.columns, tab.rows)));
      button.addEventListener("click", function () { activate(index); });
      button.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const next = event.key === "ArrowRight"
          ? (index + 1) % tabs.length
          : (index - 1 + tabs.length) % tabs.length;
        activate(next);
        buttons[next].focus();
      });
      buttons.push(button);
      panels.push(panel);
      tabList.appendChild(button);
    });
    function activate(next) {
      buttons.forEach(function (button, index) {
        const on = index === next;
        button.setAttribute("aria-selected", on ? "true" : "false");
        button.tabIndex = on ? 0 : -1;
        if (on) panels[index].hidden = false;
        else panels[index].hidden = true;
      });
    }
    chrome.appendChild(tabList);
    panels.forEach(function (panel) { chrome.appendChild(panel); });
    parent.appendChild(chrome);
    return stepEl;
  }

  function fillStem(el, text) {
    const escaped = String(text || "").replace(/[&<>]/g, function (ch) {
      if (ch === "&") return "&amp;";
      if (ch === "<") return "&lt;";
      return "&gt;";
    });
    el.innerHTML = escaped.replace(/\b(first|priority|initial|most|best|essential|immediately|highest|next)\b/gi, "<strong>$&</strong>");
  }

  function lockRoot(box) {
    box.classList.add("is-locked");
    box.querySelectorAll("input, select, button, textarea").forEach(function (el) {
      el.disabled = true;
    });
    box.querySelectorAll("[draggable]").forEach(function (el) {
      el.setAttribute("draggable", "false");
    });
  }

  function tagFor(isCorrect, isChosen) {
    if (isCorrect && isChosen) return { text: "Correct", cls: "tag-correct" };
    if (isCorrect) return { text: "Missed", cls: "tag-missed" };
    if (isChosen) return { text: "Not correct, and you selected it", cls: "tag-wrong" };
    return { text: "Not correct", cls: "tag-neutral" };
  }

  function explainChoices(box, heading, options, correctIds, chosenIds) {
    const correct = new Set(correctIds || []);
    const chosen = new Set(chosenIds || []);
    box.appendChild(h("h3", { text: heading }));
    const list = h("ul", { class: "review-list" });
    options.forEach(function (opt) {
      const tag = tagFor(correct.has(opt.id), chosen.has(opt.id));
      list.appendChild(h("li", { class: "opt-review " + tag.cls }, [
        h("p", { class: "opt-review-title" }, [
          h("span", { class: "tag", text: tag.text }),
          document.createTextNode(" " + opt.text)
        ]),
        h("p", { text: opt.rationale })
      ]));
    });
    box.appendChild(list);
  }

  function optionById(options, id) {
    return options.find(function (opt) { return opt.id === id; }) || null;
  }

  function mountMultipleChoice(box, item, draft, onDraft) {
    const name = "mc-" + item.id;
    const options = Harbor.shuffle(item.options);
    options.forEach(function (opt) {
      const input = h("input", { type: "radio", name: name, value: opt.id });
      if (draft && draft.choice === opt.id) input.checked = true;
      input.addEventListener("change", function () { if (onDraft) onDraft(); });
      box.appendChild(h("label", { class: "opt" }, [
        input,
        h("span", { class: "opt-text", text: opt.text })
      ]));
    });
    return {
      getResponse: function () {
        const chosen = box.querySelector("input:checked");
        return { choice: chosen ? chosen.value : null };
      },
      explain: function (out, response) {
        explainChoices(out, "Why each option", item.options, [item.correct], response.choice ? [response.choice] : []);
      }
    };
  }

  function mountSata(box, item, draft, onDraft) {
    const chosen = new Set((draft && draft.choices) || []);
    const limit = item.selectCount || 0;
    if (limit) box.appendChild(h("p", { class: "hint", text: "Select " + limit + ". You cannot select more than that." }));
    Harbor.shuffle(item.options).forEach(function (opt) {
      const input = h("input", { type: "checkbox", value: opt.id });
      if (chosen.has(opt.id)) input.checked = true;
      input.addEventListener("change", function () {
        if (limit) {
          const checked = box.querySelectorAll("input:checked");
          if (checked.length > limit) input.checked = false;
          box.querySelectorAll("input").forEach(function (el) {
            if (box.classList.contains("is-locked")) return;
            el.disabled = !el.checked && box.querySelectorAll("input:checked").length >= limit;
          });
        }
        if (onDraft) onDraft();
      });
      box.appendChild(h("label", { class: "opt" }, [
        input,
        h("span", { class: "opt-text", text: opt.text })
      ]));
    });
    if (limit) {
      box.querySelectorAll("input").forEach(function (el) {
        el.disabled = !el.checked && box.querySelectorAll("input:checked").length >= limit;
      });
    }
    return {
      getResponse: function () {
        return {
          choices: Array.from(box.querySelectorAll("input:checked")).map(function (input) { return input.value; })
        };
      },
      explain: function (out, response) {
        explainChoices(out, "Why each option", item.options, item.correct, response.choices || []);
      }
    };
  }

  function mountMatrix(box, item, draft, onDraft, multiple) {
    const rowsAnswer = (draft && draft.rows) || {};
    const table = h("table", { class: "matrix" });
    const head = h("thead");
    head.appendChild(h("tr", {}, [h("th", { scope: "col", text: "Finding or action" })].concat(item.columns.map(function (column) {
      return h("th", { scope: "col", text: column.text });
    }))));
    table.appendChild(head);
    const body = h("tbody");
    item.rows.forEach(function (row) {
      const name = "mx-" + item.id + "-" + row.id;
      const cells = [h("th", { scope: "row", text: row.text })];
      item.columns.forEach(function (column) {
        const input = h("input", {
          type: multiple ? "checkbox" : "radio",
          name: name,
          value: column.id,
          "aria-label": row.text + ", " + column.text
        });
        const preset = rowsAnswer[row.id];
        if (multiple && Array.isArray(preset) && preset.indexOf(column.id) !== -1) input.checked = true;
        if (!multiple && preset === column.id) input.checked = true;
        input.addEventListener("change", function () { if (onDraft) onDraft(); });
        cells.push(h("td", {}, [h("label", { class: "cell-hit" }, [input])]));
      });
      body.appendChild(h("tr", {}, cells));
    });
    table.appendChild(body);
    box.appendChild(wrapTable(table));
    return {
      getResponse: function () {
        const rows = {};
        item.rows.forEach(function (row) {
          const name = "mx-" + item.id + "-" + row.id;
          if (multiple) {
            rows[row.id] = Array.from(box.querySelectorAll('input[name="' + name + '"]:checked')).map(function (input) {
              return input.value;
            });
          } else {
            const chosen = box.querySelector('input[name="' + name + '"]:checked');
            if (chosen) rows[row.id] = chosen.value;
          }
        });
        return { rows: rows };
      },
      explain: function (out, response) {
        out.appendChild(h("h3", { text: "Why each row" }));
        const list = h("ul", { class: "review-list" });
        item.rows.forEach(function (row) {
          const yours = response.rows ? response.rows[row.id] : null;
          const correct = item.correct[row.id];
          let summary;
          if (multiple) {
            const yoursText = (yours || []).map(function (id) {
              const column = optionById(item.columns, id);
              return column ? column.text : id;
            }).join(", ") || "none";
            const correctText = (correct || []).map(function (id) {
              const column = optionById(item.columns, id);
              return column ? column.text : id;
            }).join(", ");
            const part = Harbor.scorePlusMinus(yours || [], correct || []);
            summary = "You selected: " + yoursText + ". Correct: " + correctText + ". This row: " + part.earned + " of " + part.possible + " points.";
          } else {
            const yoursColumn = optionById(item.columns, yours);
            const correctColumn = optionById(item.columns, correct);
            summary = "You selected: " + (yoursColumn ? yoursColumn.text : "none") + ". Correct: " + (correctColumn ? correctColumn.text : "") + ".";
          }
          list.appendChild(h("li", { class: "opt-review" }, [
            h("p", { class: "opt-review-title", text: row.text }),
            h("p", { text: summary }),
            h("p", { text: row.rationale })
          ]));
        });
        out.appendChild(list);
      }
    };
  }

  function mountBowtie(box, item, draft, onDraft) {
    const preset = draft || {};
    const slots = {
      a1: (preset.actions && preset.actions[0]) || null,
      a2: (preset.actions && preset.actions[1]) || null,
      c: preset.condition || null,
      p1: (preset.parameters && preset.parameters[0]) || null,
      p2: (preset.parameters && preset.parameters[1]) || null
    };
    const kinds = {
      actions: { title: "Actions to take", options: item.actions, slots: ["a1", "a2"] },
      condition: { title: "Condition", options: item.conditions, slots: ["c"] },
      parameters: { title: "Parameters to monitor", options: item.parameters, slots: ["p1", "p2"] }
    };
    let held = null;
    const board = h("div", { class: "bowtie-board" });
    const diagram = h("div", { class: "bowtie-diagram", role: "group", "aria-label": "Bowtie diagram" });
    const left = h("div", { class: "bowtie-side" });
    const right = h("div", { class: "bowtie-side" });
    const banks = h("div", { class: "bowtie-banks" });
    const tokenButtons = {};
    const targetButtons = {};

    function optionByKind(kind, id) {
      return optionById(kinds[kind].options, id);
    }

    function kindOfSlot(slot) {
      if (slot === "c") return "condition";
      if (slot === "a1" || slot === "a2") return "actions";
      return "parameters";
    }

    function placedIds(kind) {
      const ids = {};
      kinds[kind].slots.forEach(function (slot) {
        if (slots[slot]) ids[slots[slot]] = true;
      });
      return ids;
    }

    function paint() {
      Object.keys(targetButtons).forEach(function (slot) {
        const button = targetButtons[slot];
        const id = slots[slot];
        const opt = id ? optionByKind(kindOfSlot(slot), id) : null;
        button.textContent = opt ? opt.text : (slot === "c" ? "Condition" : slot.indexOf("a") === 0 ? "Action" : "Parameter");
        button.classList.toggle("is-filled", !!opt);
      });
      Object.keys(tokenButtons).forEach(function (key) {
        const parts = key.split("|");
        const used = !!placedIds(parts[0])[parts[1]];
        tokenButtons[key].hidden = used;
        tokenButtons[key].classList.toggle("is-held", held && held.kind === parts[0] && held.id === parts[1]);
      });
    }

    function place(kind, id, slot) {
      if (kindOfSlot(slot) !== kind) return;
      kinds[kind].slots.forEach(function (name) {
        if (slots[name] === id) slots[name] = null;
      });
      slots[slot] = id;
      held = null;
      paint();
      if (onDraft) onDraft();
    }

    function take(slot) {
      if (!slots[slot]) return;
      held = { kind: kindOfSlot(slot), id: slots[slot] };
      slots[slot] = null;
      paint();
      if (onDraft) onDraft();
    }

    function makeTarget(slot, label) {
      const button = h("button", {
        type: "button",
        class: "bowtie-target" + (slot === "c" ? " bowtie-center" : ""),
        "data-slot": slot,
        "aria-label": label
      });
      button.addEventListener("dragover", function (event) { event.preventDefault(); });
      button.addEventListener("drop", function (event) {
        event.preventDefault();
        if (!held) return;
        place(held.kind, held.id, slot);
      });
      button.addEventListener("click", function () {
        if (slots[slot] && (!held || held.id === slots[slot])) {
          take(slot);
          return;
        }
        if (held) place(held.kind, held.id, slot);
      });
      targetButtons[slot] = button;
      return button;
    }

    left.appendChild(makeTarget("a1", "Action space 1"));
    left.appendChild(makeTarget("a2", "Action space 2"));
    diagram.appendChild(left);
    diagram.appendChild(makeTarget("c", "Condition space"));
    right.appendChild(makeTarget("p1", "Parameter space 1"));
    right.appendChild(makeTarget("p2", "Parameter space 2"));
    diagram.appendChild(right);
    board.appendChild(diagram);

    Object.keys(kinds).forEach(function (kind) {
      const group = h("div", { class: "bowtie-bank" });
      group.appendChild(h("p", { class: "bowtie-bank-title", text: kinds[kind].title }));
      Harbor.shuffle(kinds[kind].options).forEach(function (opt) {
        const token = h("button", {
          type: "button",
          class: "bowtie-token",
          draggable: "true",
          text: opt.text
        });
        token.addEventListener("dragstart", function (event) {
          held = { kind: kind, id: opt.id };
          if (event.dataTransfer) event.dataTransfer.setData("text/plain", opt.id);
          paint();
        });
        token.addEventListener("click", function () {
          held = held && held.kind === kind && held.id === opt.id ? null : { kind: kind, id: opt.id };
          paint();
        });
        tokenButtons[kind + "|" + opt.id] = token;
        group.appendChild(token);
      });
      banks.appendChild(group);
    });
    board.appendChild(banks);
    board.appendChild(h("p", { class: "hint", text: "Drag a token onto a matching space, or select a token and then select a space. Select a filled space to take the token back." }));
    box.appendChild(board);
    paint();

    return {
      getResponse: function () {
        return {
          actions: [slots.a1, slots.a2].filter(Boolean),
          condition: slots.c,
          parameters: [slots.p1, slots.p2].filter(Boolean)
        };
      },
      explain: function (out, response) {
        explainChoices(out, "Actions to take", item.actions, item.correct.actions, response.actions || []);
        explainChoices(out, "Potential condition", item.conditions, [item.correct.condition], response.condition ? [response.condition] : []);
        explainChoices(out, "Parameters to monitor", item.parameters, item.correct.parameters, response.parameters || []);
      }
    };
  }

  function clozeParts(item) {
    return item.parts || item.sentence || [];
  }

  function mountDropdown(box, item, draft, onDraft) {
    const sentence = h("p", { class: "cloze" });
    const preset = (draft && draft.blanks) || {};
    clozeParts(item).forEach(function (part) {
      if (part.kind === "text") {
        sentence.appendChild(document.createTextNode(part.text));
        return;
      }
      const select = h("select", {
        "data-blank": part.id,
        "aria-label": part.aria || "Choose a phrase"
      });
      select.appendChild(h("option", { value: "", text: "Choose" }));
      Harbor.shuffle(part.options).forEach(function (opt) {
        const option = h("option", { value: opt.id, text: opt.text });
        if (preset[part.id] === opt.id) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener("change", function () { if (onDraft) onDraft(); });
      sentence.appendChild(select);
    });
    box.appendChild(sentence);
    return {
      getResponse: function () {
        const blanks = {};
        box.querySelectorAll("select[data-blank]").forEach(function (select) {
          blanks[select.dataset.blank] = select.value || null;
        });
        return { blanks: blanks };
      },
      explain: function (out, response) {
        clozeParts(item).forEach(function (part) {
          if (part.kind !== "blank") return;
          const chosen = response.blanks ? response.blanks[part.id] : null;
          explainChoices(
            out,
            part.aria ? "Blank: " + part.aria : "Blank",
            part.options,
            [item.correct[part.id]],
            chosen ? [chosen] : []
          );
        });
      }
    };
  }

  function mountDrag(box, item, draft, onDraft) {
    const assignment = Object.assign({}, (draft && draft.blanks) || {});
    let inHand = null;
    const sentence = h("div", { class: "cloze drag-cloze" });
    const bank = h("div", { class: "phrase-bank", role: "group", "aria-label": "Phrases" });
    box.appendChild(sentence);
    box.appendChild(h("p", { class: "hint", text: "Phrase bank" }));
    box.appendChild(bank);

    function render() {
      Harbor.clear(sentence);
      Harbor.clear(bank);
      const used = new Set(Object.keys(assignment).map(function (key) { return assignment[key]; }).filter(Boolean));
      clozeParts(item).forEach(function (part) {
        if (part.kind === "text") {
          sentence.appendChild(h("span", { class: "cloze-text", text: part.text }));
          return;
        }
        const placedId = assignment[part.id];
        const placed = placedId ? optionById(item.options, placedId) : null;
        const blank = h("button", {
          type: "button",
          class: "blank" + (placed ? " is-filled" : "") + (inHand ? " is-target" : ""),
          "data-blank": part.id,
          "aria-label": (part.aria || "Blank") + (placed ? ", " + placed.text + ". Activate to remove." : ". Empty.")
        }, [h("span", { text: placed ? placed.text : "Choose a phrase" })]);
        blank.addEventListener("click", function () {
          if (box.classList.contains("is-locked")) return;
          if (inHand) {
            Object.keys(assignment).forEach(function (key) {
              if (assignment[key] === inHand) delete assignment[key];
            });
            assignment[part.id] = inHand;
            inHand = null;
          } else if (assignment[part.id]) {
            delete assignment[part.id];
          }
          render();
          if (onDraft) onDraft();
        });
        blank.addEventListener("dragover", function (event) { event.preventDefault(); });
        blank.addEventListener("drop", function (event) {
          event.preventDefault();
          const id = event.dataTransfer.getData("text/plain") || inHand;
          if (!id || box.classList.contains("is-locked")) return;
          Object.keys(assignment).forEach(function (key) {
            if (assignment[key] === id) delete assignment[key];
          });
          assignment[part.id] = id;
          inHand = null;
          render();
          if (onDraft) onDraft();
        });
        sentence.appendChild(blank);
      });
      item.options.forEach(function (opt) {
        if (used.has(opt.id)) return;
        const phrase = h("button", {
          type: "button",
          class: "phrase" + (inHand === opt.id ? " is-held" : ""),
          draggable: "true",
          "aria-pressed": inHand === opt.id ? "true" : "false",
          text: opt.text
        });
        phrase.addEventListener("click", function () {
          if (box.classList.contains("is-locked")) return;
          inHand = inHand === opt.id ? null : opt.id;
          render();
        });
        phrase.addEventListener("dragstart", function (event) {
          inHand = opt.id;
          event.dataTransfer.setData("text/plain", opt.id);
          event.dataTransfer.effectAllowed = "move";
        });
        bank.appendChild(phrase);
      });
    }
    render();
    return {
      getResponse: function () {
        return { blanks: Object.assign({}, assignment) };
      },
      explain: function (out, response) {
        out.appendChild(h("h3", { text: "Your blanks" }));
        const yours = h("ul", { class: "review-list" });
        clozeParts(item).forEach(function (part) {
          if (part.kind !== "blank") return;
          const picked = optionById(item.options, response.blanks && response.blanks[part.id]);
          const right = optionById(item.options, item.correct[part.id]);
          const ok = picked && right && picked.id === right.id;
          yours.appendChild(h("li", { class: ok ? "opt-review tag-correct" : "opt-review tag-wrong" }, [
            h("p", { class: "opt-review-title", text: (part.aria || "Blank") + ": " + (picked ? picked.text : "empty") }),
            h("p", { text: "Correct phrase: " + (right ? right.text : "") })
          ]));
        });
        out.appendChild(yours);
        const placedAt = {};
        Object.keys(response.blanks || {}).forEach(function (blankId) {
          if (response.blanks[blankId]) placedAt[response.blanks[blankId]] = blankId;
        });
        const correctBlank = {};
        Object.keys(item.correct).forEach(function (blankId) {
          correctBlank[item.correct[blankId]] = blankId;
        });
        out.appendChild(h("h3", { text: "Why each phrase" }));
        const list = h("ul", { class: "review-list" });
        item.options.forEach(function (opt) {
          const rightBlank = correctBlank[opt.id] || null;
          const usedBlank = placedAt[opt.id] || null;
          let tag = "Not correct";
          let cls = "tag-neutral";
          if (rightBlank && usedBlank === rightBlank) { tag = "Correct"; cls = "tag-correct"; }
          else if (rightBlank && usedBlank) { tag = "Right phrase, wrong blank"; cls = "tag-wrong"; }
          else if (rightBlank) { tag = "Missed"; cls = "tag-missed"; }
          else if (usedBlank) { tag = "Not correct, and you used it"; cls = "tag-wrong"; }
          list.appendChild(h("li", { class: "opt-review " + cls }, [
            h("p", { class: "opt-review-title" }, [
              h("span", { class: "tag", text: tag }),
              document.createTextNode(" " + opt.text)
            ]),
            h("p", { text: opt.rationale })
          ]));
        });
        out.appendChild(list);
      }
    };
  }

  function mountHighlightText(box, item, draft, onDraft) {
    const chosen = new Set((draft && draft.ids) || []);
    box.appendChild(h("p", { class: "hint", text: "Dashed phrases can be selected. Plain text cannot." }));
    const para = h("div", { class: "highlight-pass" });
    item.segments.forEach(function (segment) {
      if (!segment.selectable) {
        para.appendChild(h("span", { class: "hl-plain", text: segment.text }));
        return;
      }
      const button = h("button", {
        type: "button",
        class: "hl",
        "data-id": segment.id,
        "aria-pressed": chosen.has(segment.id) ? "true" : "false",
        text: segment.text
      });
      button.addEventListener("click", function () {
        if (box.classList.contains("is-locked")) return;
        const on = button.getAttribute("aria-pressed") === "true";
        button.setAttribute("aria-pressed", on ? "false" : "true");
        if (onDraft) onDraft();
      });
      para.appendChild(button);
    });
    box.appendChild(para);
    return highlightReader(box, item, "Why each finding");
  }

  function mountHighlightTable(box, item, draft, onDraft) {
    const chosen = new Set((draft && draft.ids) || []);
    box.appendChild(h("p", { class: "hint", text: "Dashed cells can be selected. Plain cells cannot." }));
    const table = h("table", { class: "hl-table" });
    const head = h("thead");
    head.appendChild(h("tr", {}, item.columns.map(function (column) {
      return h("th", { scope: "col", text: column });
    })));
    table.appendChild(head);
    const body = h("tbody");
    item.rows.forEach(function (row) {
      body.appendChild(h("tr", {}, row.cells.map(function (cell) {
        if (!cell.selectable) return h("td", { text: cell.text });
        const button = h("button", {
          type: "button",
          class: "hl",
          "data-id": cell.id,
          "aria-pressed": chosen.has(cell.id) ? "true" : "false",
          text: cell.text
        });
        button.addEventListener("click", function () {
          if (box.classList.contains("is-locked")) return;
          const on = button.getAttribute("aria-pressed") === "true";
          button.setAttribute("aria-pressed", on ? "false" : "true");
          if (onDraft) onDraft();
        });
        return h("td", {}, [button]);
      })));
    });
    table.appendChild(body);
    box.appendChild(wrapTable(table));
    const cells = [];
    item.rows.forEach(function (row) {
      row.cells.forEach(function (cell) {
        if (cell.selectable) cells.push(cell);
      });
    });
    return highlightReader(box, { options: cells.map(function (cell) {
      return { id: cell.id, text: cell.text, rationale: cell.rationale };
    }), correct: item.correct }, "Why each value");
  }

  function highlightReader(box, shaped, heading) {
    return {
      getResponse: function () {
        return {
          ids: Array.from(box.querySelectorAll('[aria-pressed="true"]')).map(function (button) {
            return button.dataset.id;
          })
        };
      },
      explain: function (out, response) {
        explainChoices(out, heading, shaped.options || shaped.segments.filter(function (segment) {
          return segment.selectable;
        }).map(function (segment) {
          return { id: segment.id, text: segment.text, rationale: segment.rationale };
        }), shaped.correct, response.ids || []);
      }
    };
  }

  function mountOrdered(box, item, draft, onDraft) {
    let order;
    if (draft && Array.isArray(draft.order) && draft.order.length === item.options.length) {
      order = draft.order.slice();
    } else {
      order = Harbor.shuffle(item.options.map(function (opt) { return opt.id; }));
      if (order.every(function (id, index) { return id === item.correct[index]; })) {
        const tmp = order[0];
        order[0] = order[1];
        order[1] = tmp;
      }
    }
    const list = h("ol", { class: "steps" });
    const live = h("p", { class: "sr-only", "aria-live": "polite" });
    box.appendChild(live);
    box.appendChild(list);
    let dragId = null;

    function move(id, direction) {
      const index = order.indexOf(id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= order.length) return;
      const tmp = order[index];
      order[index] = order[next];
      order[next] = tmp;
      render(id);
      live.textContent = "Moved to position " + (next + 1) + ".";
      if (onDraft) onDraft();
    }

    function render(focusId) {
      Harbor.clear(list);
      order.forEach(function (id, index) {
        const opt = optionById(item.options, id);
        const itemEl = h("li", { class: "step", draggable: "true", tabindex: "0" });
        itemEl.appendChild(h("span", { class: "step-num", text: String(index + 1) }));
        itemEl.appendChild(h("span", { class: "step-text", text: opt ? opt.text : id }));
        const up = h("button", { type: "button", class: "btn btn-small", text: "Up" });
        const down = h("button", { type: "button", class: "btn btn-small", text: "Down" });
        if (index === 0) up.disabled = true;
        if (index === order.length - 1) down.disabled = true;
        up.addEventListener("click", function () { move(id, -1); });
        down.addEventListener("click", function () { move(id, 1); });
        itemEl.appendChild(h("span", { class: "step-moves" }, [up, down]));
        itemEl.addEventListener("keydown", function (event) {
          if (!event.altKey) return;
          if (event.key === "ArrowUp") { event.preventDefault(); move(id, -1); }
          if (event.key === "ArrowDown") { event.preventDefault(); move(id, 1); }
        });
        itemEl.addEventListener("dragstart", function (event) {
          dragId = id;
          event.dataTransfer.setData("text/plain", id);
          event.dataTransfer.effectAllowed = "move";
        });
        itemEl.addEventListener("dragover", function (event) { event.preventDefault(); });
        itemEl.addEventListener("drop", function (event) {
          event.preventDefault();
          const source = event.dataTransfer.getData("text/plain") || dragId;
          if (!source || source === id || box.classList.contains("is-locked")) return;
          const from = order.indexOf(source);
          const to = order.indexOf(id);
          if (from < 0 || to < 0) return;
          order.splice(from, 1);
          order.splice(to, 0, source);
          dragId = null;
          render(source);
          if (onDraft) onDraft();
        });
        list.appendChild(itemEl);
      });
      if (focusId) {
        const index = order.indexOf(focusId);
        const focus = list.children[index];
        if (focus) focus.focus();
      }
    }
    render(null);
    return {
      getResponse: function () { return { order: order.slice() }; },
      explain: function (out, response) {
        out.appendChild(h("h3", { text: "Your order" }));
        const yours = h("ol", { class: "review-order" });
        (response.order || []).forEach(function (id, index) {
          const opt = optionById(item.options, id);
          const ok = item.correct[index] === id;
          yours.appendChild(h("li", { class: ok ? "tag-correct" : "tag-wrong", text: (opt ? opt.text : id) + (ok ? " — correct position" : " — different position") }));
        });
        out.appendChild(yours);
        out.appendChild(h("h3", { text: "Correct order" }));
        const right = h("ol", { class: "review-order" });
        item.correct.forEach(function (id) {
          const opt = optionById(item.options, id);
          right.appendChild(h("li", {}, [
            h("p", { class: "opt-review-title", text: opt ? opt.text : id }),
            h("p", { text: opt ? opt.rationale : "" })
          ]));
        });
        out.appendChild(right);
      }
    };
  }

  function mountNumeric(box, item, draft, onDraft) {
    const input = h("input", {
      type: "text",
      inputmode: "decimal",
      autocomplete: "off",
      spellcheck: "false",
      "aria-label": "Numeric answer in " + item.unit,
      value: draft && draft.value != null ? String(draft.value) : ""
    });
    input.addEventListener("input", function () { if (onDraft) onDraft(); });
    box.appendChild(h("div", { class: "numeric-row" }, [
      input,
      h("span", { class: "unit", text: item.unit })
    ]));
    box.appendChild(h("p", { class: "hint", text: "Type the number only. Rounding: " + item.rounding + "." }));
    return {
      getResponse: function () { return { value: input.value }; },
      explain: function (out, response) {
        const entered = response && response.value ? String(response.value).trim() : "(blank)";
        const windowText = item.tolerance ? " Answers within " + item.tolerance + " are accepted." : "";
        out.appendChild(h("p", {
          text: "You entered " + entered + " " + item.unit + ". The accepted answer is " + item.answer + " " + item.unit + "." + windowText
        }));
        if (item.work) {
          out.appendChild(h("h3", { text: "Worked solution" }));
          out.appendChild(h("p", { text: item.work }));
        }
      }
    };
  }

  function mountRhythmChoices(box, item, draft, onDraft) {
    if (item.mode === "sata") return mountSata(box, item, draft, onDraft);
    return mountMultipleChoice(box, item, draft, onDraft);
  }

  function blankSelect(id, options, preset, aria) {
    const select = h("select", { "data-blank": id, "aria-label": aria || "Choose" });
    select.appendChild(h("option", { value: "", text: "Choose" }));
    Harbor.shuffle(options).forEach(function (opt) {
      const option = h("option", { value: opt.id, text: opt.text });
      if (preset === opt.id) option.selected = true;
      select.appendChild(option);
    });
    return select;
  }

  function readBlanks(root) {
    const blanks = {};
    root.querySelectorAll("select[data-blank]").forEach(function (select) {
      blanks[select.getAttribute("data-blank")] = select.value || null;
    });
    return blanks;
  }

  function mountDropdownTable(box, item, draft, onDraft) {
    const preset = (draft && draft.blanks) || {};
    const table = h("table", { class: "matrix" });
    table.appendChild(h("thead", {}, [h("tr", {}, item.columns.map(function (column) {
      return h("th", { scope: "col", text: typeof column === "string" ? column : column.text });
    }))]));
    const body = h("tbody");
    item.rows.forEach(function (row) {
      const cells = row.cells.map(function (cell) {
        if (!cell.id) return h("td", { text: cell.text });
        const select = blankSelect(cell.id, cell.options, preset[cell.id], cell.aria || "Choose");
        select.addEventListener("change", function () { if (onDraft) onDraft(); });
        return h("td", {}, [select]);
      });
      body.appendChild(h("tr", {}, cells));
    });
    table.appendChild(body);
    box.appendChild(h("div", { class: "table-wrap" }, [table]));
    return {
      getResponse: function () { return { blanks: readBlanks(box) }; },
      explain: function (out) {
        const blanks = readBlanks(box);
        item.rows.forEach(function (row) {
          row.cells.forEach(function (cell) {
            if (!cell.id) return;
            const chosen = optionById(cell.options, blanks[cell.id]);
            const right = optionById(cell.options, item.correct[cell.id]);
            out.appendChild(h("p", { text: (chosen ? chosen.text : "No choice") + " — " + (right ? right.rationale : "") }));
          });
        });
      }
    };
  }

  function mountDropdownRationale(box, item, draft, onDraft) {
    const preset = (draft && draft.blanks) || {};
    (item.pairs || []).forEach(function (pair) {
      const line = h("p", { class: "cloze" });
      if (pair.prompt) line.appendChild(document.createTextNode(pair.prompt + " "));
      const action = blankSelect(pair.actionId, pair.actions, preset[pair.actionId], "Action");
      const reason = blankSelect(pair.reasonId, pair.reasons, preset[pair.reasonId], "Reason");
      action.addEventListener("change", function () { if (onDraft) onDraft(); });
      reason.addEventListener("change", function () { if (onDraft) onDraft(); });
      line.appendChild(action);
      line.appendChild(document.createTextNode(" " + (pair.bridge || "because") + " "));
      line.appendChild(reason);
      line.appendChild(document.createTextNode("."));
      box.appendChild(line);
    });
    return {
      getResponse: function () { return { blanks: readBlanks(box) }; },
      explain: function (out) {
        const blanks = readBlanks(box);
        item.pairs.forEach(function (pair, index) {
          const actionOk = blanks[pair.actionId] === item.correct[pair.actionId];
          const reasonOk = blanks[pair.reasonId] === item.correct[pair.reasonId];
          const action = optionById(pair.actions, item.correct[pair.actionId]);
          const reason = optionById(pair.reasons, item.correct[pair.reasonId]);
          out.appendChild(h("p", {
            text: "Pair " + (index + 1) + ": " + (actionOk && reasonOk ? "both parts correct. " : "the pair scores only when both parts are correct. ") +
              (action ? action.rationale + " " : "") + (reason ? reason.rationale : "")
          }));
        });
      }
    };
  }

  const MOUNTERS = {
    "multiple-choice": mountMultipleChoice,
    sata: mountSata,
    "matrix-mc": function (box, item, draft, onDraft) { return mountMatrix(box, item, draft, onDraft, false); },
    "matrix-mr": function (box, item, draft, onDraft) { return mountMatrix(box, item, draft, onDraft, true); },
    bowtie: mountBowtie,
    "dropdown-cloze": mountDropdown,
    "dropdown-table": mountDropdownTable,
    "dropdown-rationale": mountDropdownRationale,
    "drag-cloze": mountDrag,
    "highlight-text": mountHighlightText,
    "highlight-table": mountHighlightTable,
    "ordered-response": mountOrdered,
    "numeric-entry": mountNumeric,
    "rhythm-strip": mountRhythmChoices
  };

  function openItem(options) {
    const mount = options.mount;
    const item = options.item;
    Harbor.clear(mount);
    mount.dataset.itemType = item.type;
    mount.dataset.itemId = item.id;
    let questionRoot = mount;
    let stepEl = null;
    if (options.caseObj) {
      const split = h("div", { class: "case-split" });
      const left = h("div", { class: "case-record" });
      const right = h("div", { class: "case-question" });
      split.appendChild(left);
      split.appendChild(right);
      mount.appendChild(split);
      stepEl = mountCaseChrome(left, options.caseObj, options.caseIndex, !!options.revealStep);
      questionRoot = right;
    }
    if (item.lead) questionRoot.appendChild(h("p", { class: "lead", text: item.lead }));
    mountExhibit(questionRoot, item.exhibit);
    if (item.rhythm) mountRhythm(questionRoot, item.rhythm);
    const stem = h("h2", { class: "stem" });
    fillStem(stem, item.stem);
    questionRoot.appendChild(stem);
    const info = Harbor.typeInfo(item.type);
    if (info) questionRoot.appendChild(h("p", { class: "how", text: info.how }));
    const interaction = h("div", { class: "interaction type-" + item.type });
    questionRoot.appendChild(interaction);
    const mounter = MOUNTERS[item.type];
    if (!mounter) {
      interaction.appendChild(h("p", { text: "This item type cannot be shown." }));
      return {
        getResponse: function () { return {}; },
        showFeedback: function () {},
        lock: function () {}
      };
    }
    let api = null;
    const behavior = mounter(interaction, item, options.draft || null, function () {
      if (options.onDraft && api) options.onDraft(api.getResponse());
    });
    let shown = false;
    api = {
      getResponse: function () { return behavior.getResponse(); },
      lock: function () { lockRoot(interaction); },
      showFeedback: function (scored) {
        if (shown) return;
        shown = true;
        lockRoot(interaction);
        if (stepEl) stepEl.hidden = false;
        const response = behavior.getResponse();
        const box = h("section", { class: "feedback", tabindex: "-1" });
        box.appendChild(h("p", { class: "scoreline", text: "Score: " + scored.earned + " of " + scored.possible + " points" }));
        if (scored.rule) box.appendChild(h("p", { class: "rule", text: scored.rule }));
        box.appendChild(h("h3", { text: "Rationale" }));
        box.appendChild(h("p", { class: "overall", text: item.rationale }));
        mountSourceLine(box, item.sources);
        behavior.explain(box, response);
        questionRoot.appendChild(box);
        if (options.focusFeedback !== false) box.focus();
      }
    };
    return api;
  }

  Harbor.openItem = openItem;
})(typeof window !== "undefined" ? window : globalThis);
