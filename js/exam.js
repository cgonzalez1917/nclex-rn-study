(function () {
  "use strict";
  const h = Harbor.h;
  const setupEl = document.getElementById("exam-setup");
  const runEl = document.getElementById("exam-run");
  const resultsEl = document.getElementById("exam-results");
  let timerId = null;
  let leaving = false;

  function slotsFor(mode) {
    if (mode === "exit150") return [20, 70, 120];
    if (mode === "full") return [4, 22, 42];
    if (mode === "75") return [4, 28];
    if (mode === "50") return [6];
    return [4];
  }

  function limitFor(mode) {
    if (mode === "full" || mode === "exit150") return 150;
    return Number(mode);
  }

  function durationFor(mode) {
    if (mode === "full" || mode === "exit150") return 5 * 60 * 60 * 1000;
    return limitFor(mode) * 2 * 60 * 1000;
  }

  function formatClock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return hours + ":" + String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function reasonCopy(reason) {
    if (reason === "above") return "The full-length exam stopped early because the practice estimate was clearly above the line.";
    if (reason === "below") return "The full-length exam stopped early because the practice estimate was clearly below the line.";
    if (reason === "max") return "You reached the maximum number of items for this set.";
    if (reason === "time") return "The clock ran out. An item still on the screen was not scored.";
    if (reason === "bank") return "The practice bank ran out of new items, so this exam stopped early.";
    return "The exam ended.";
  }

  function newExam(mode, blend) {
    const now = Date.now();
    return {
      id: "exam-" + now,
      mode: mode,
      limit: limitFor(mode),
      allowEarly: mode === "full",
      adaptive: mode !== "exit150" || !!blend,
      diffCounts: {},
      minItems: 85,
      durationMs: durationFor(mode),
      startedAt: now,
      deadline: now + durationFor(mode),
      ability: 0,
      info: 0,
      answers: [],
      usedIds: [],
      counts: {},
      casesUsed: [],
      caseCursor: null,
      current: null,
      status: "active",
      endReason: null,
      bankShort: false,
      finishedAt: null
    };
  }

  function nextUnusedCase(state, bank) {
    const order = Array.isArray(state.caseOrder) && state.caseOrder.length
      ? state.caseOrder
      : bank.cases.map(function (item) { return item.id; });
    for (let i = 0; i < order.length; i += 1) {
      if (state.casesUsed.indexOf(order[i]) !== -1) continue;
      const found = bank.cases.find(function (item) { return item.id === order[i]; });
      if (found) return found;
    }
    return null;
  }

  function serveNext(state, bank) {
    if (state.status === "complete") return;
    if (Date.now() >= state.deadline) return finish(state, bank, "time");
    if (state.answers.length >= state.limit) return finish(state, bank, "max");
    if (state.caseCursor) {
      const caseObj = bank.cases.find(function (item) { return item.id === state.caseCursor.caseId; });
      if (caseObj && state.caseCursor.index < caseObj.items.length) {
        const item = caseObj.items[state.caseCursor.index];
        state.current = { itemId: item.id, caseId: caseObj.id, caseIndex: state.caseCursor.index, draft: null };
        Harbor.saveActiveExam(state);
        return;
      }
      state.caseCursor = null;
    }
    const decision = Harbor.stoppingRule({
      ability: state.ability,
      info: state.info,
      answered: state.answers.length,
      minItems: state.minItems,
      maxItems: state.limit,
      allowEarly: state.allowEarly,
      caseInProgress: false
    });
    if (decision.stop && state.answers.length > 0) return finish(state, bank, decision.reason);
    const slots = slotsFor(state.mode);
    const started = state.casesUsed.length;
    if (started < slots.length && state.answers.length >= slots[started]) {
      const remaining = state.limit - state.answers.length;
      const unused = nextUnusedCase(state, bank);
      if (unused && remaining >= unused.items.length) {
        state.casesUsed.push(unused.id);
        state.caseCursor = { caseId: unused.id, index: 0 };
        const item = unused.items[0];
        state.current = { itemId: item.id, caseId: unused.id, caseIndex: 0, draft: null };
        Harbor.saveActiveExam(state);
        return;
      }
      state.casesUsed.push("skipped-" + started);
      state.bankShort = true;
    }
    const pick = state.mode === "exit150" && !state.adaptive ? Harbor.selectBalanced : Harbor.selectStandalone;
    const question = pick({
      ability: state.ability,
      counts: state.counts,
      answered: state.answers.length,
      usedIds: state.usedIds,
      questions: bank.questions,
      seenIds: Harbor.loadSeen(),
      missedIds: Harbor.missedItems(Harbor.loadAttempts()).map(function (item) { return item.itemId; }),
      diffCounts: state.diffCounts || {}
    });
    if (!question) return finish(state, bank, "bank");
    state.current = { itemId: question.id, caseId: null, caseIndex: null, draft: null };
    Harbor.saveActiveExam(state);
  }

  function finish(state, bank, reason) {
    if (state.status === "complete") {
      renderResults(state, bank);
      return;
    }
    state.status = "complete";
    state.endReason = reason;
    state.finishedAt = Date.now();
    state.current = null;
    document.body.classList.remove("exam-live");
    state.outcome = Harbor.outcomeFrom(state.ability, reason, state.answers.length);
    Harbor.saveExam(state);
    Harbor.clearActiveExam();
    if (timerId) window.clearInterval(timerId);
    if (history.replaceState) history.replaceState(null, "", "exam.html#r=" + encodeURIComponent(state.id));
    renderResults(state, bank);
  }

  function renderRun(state, bank) {
    setupEl.hidden = true;
    resultsEl.hidden = true;
    runEl.hidden = false;
    document.body.classList.add("exam-live");
    Harbor.clear(runEl);
    if (!state.current) serveNext(state, bank);
    if (state.status === "complete") return;
    const found = bank.find(state.current.itemId);
    if (found && !found.caseObj) Harbor.markSeen(found.item.id);
    const pause = h("button", { type: "button", class: "btn btn-ghost btn-small", id: "pause-exam", text: "Pause exam" });
    pause.addEventListener("click", function () {
      document.body.classList.remove("exam-live");
      showSetup(bank, state);
    });
    const bar = h("div", { class: "exam-bar" }, [
      h("span", { id: "exam-progress", text: "Item " + (state.answers.length + 1) + (state.mode === "full" ? " · full length" : " of " + state.limit) }),
      h("span", { id: "exam-timer", class: "timer", text: formatClock(state.deadline - Date.now()) })
    ]);
    Harbor.mountCalculator(bar);
    bar.appendChild(pause);
    runEl.appendChild(bar);
    runEl.appendChild(h("p", { class: "banner", text: "Practice approximation only. This is not real NCLEX scoring and it is not a pass prediction. You cannot go back after you submit an item." }));
    const mount = h("div", { id: "item-mount" });
    runEl.appendChild(mount);
    const need = h("p", { class: "need", id: "need-answer" });
    const submit = h("button", { type: "button", class: "btn btn-primary", id: "submit-exam-item", text: "Submit answer" });
    runEl.appendChild(need);
    runEl.appendChild(h("div", { class: "actions" }, [submit]));
    const api = Harbor.openItem({
      mount: mount,
      item: found.item,
      caseObj: found.caseObj,
      caseIndex: state.current.caseIndex,
      draft: state.current.draft,
      focusFeedback: false,
      onDraft: function (response) {
        state.current.draft = response;
        Harbor.saveActiveExam(state);
      }
    });
    if (!state.current.draft) {
      state.current.draft = api.getResponse();
      Harbor.saveActiveExam(state);
    }
    submit.addEventListener("click", function () {
      const response = api.getResponse();
      if (!Harbor.responseReady(found.item, response)) {
        need.textContent = Harbor.readyMessage(found.item);
        return;
      }
      submit.disabled = true;
      const scored = Harbor.scoreItem(found.item, response);
      const update = Harbor.applyResponse(state.ability, state.info, found.item.difficulty, scored.earned, scored.possible);
      state.ability = update.ability;
      state.info = update.info;
      state.answers.push({
        itemId: found.item.id,
        caseId: state.current.caseId,
        caseIndex: state.current.caseIndex,
        response: response,
        earned: scored.earned,
        possible: scored.possible,
        subcategory: found.item.subcategory,
        category: found.item.category,
        type: found.item.type,
        difficulty: found.item.difficulty,
        step: found.item.step || null,
        ts: Date.now()
      });
      state.diffCounts = state.diffCounts || {};
      state.diffCounts[found.item.difficulty] = (state.diffCounts[found.item.difficulty] || 0) + 1;
      state.usedIds.push(found.item.id);
      state.counts[found.item.subcategory] = (state.counts[found.item.subcategory] || 0) + 1;
      Harbor.addAttempt({
        itemId: found.item.id,
        caseId: state.current.caseId,
        mode: "exam",
        subcategory: found.item.subcategory,
        category: found.item.category,
        type: found.item.type,
        earned: scored.earned,
        possible: scored.possible,
        ts: Date.now(),
        examId: state.id
      });
      if (state.caseCursor && state.caseCursor.caseId === state.current.caseId) state.caseCursor.index += 1;
      state.current = null;
      serveNext(state, bank);
      if (state.status !== "complete") {
        renderRun(state, bank);
        window.scrollTo(0, 0);
      }
    });
    if (timerId) window.clearInterval(timerId);
    timerId = window.setInterval(function () {
      const timer = document.getElementById("exam-timer");
      if (!timer || state.status === "complete") return;
      const left = state.deadline - Date.now();
      timer.textContent = formatClock(left);
      timer.classList.toggle("timer-warn", left < 5 * 60 * 1000);
      if (left <= 0) finish(state, bank, "time");
    }, 500);
  }

  function renderResults(state, bank) {
    setupEl.hidden = true;
    runEl.hidden = true;
    resultsEl.hidden = false;
    if (timerId) window.clearInterval(timerId);
    Harbor.clear(resultsEl);
    const outcome = state.outcome || Harbor.outcomeFrom(state.ability, state.endReason, state.answers.length);
    const earned = state.answers.reduce(function (sum, item) { return sum + item.earned; }, 0);
    const possible = state.answers.reduce(function (sum, item) { return sum + item.possible; }, 0);
    resultsEl.appendChild(h("p", { class: "banner", id: "approx-banner", text: "This is a practice approximation. It is not real NCLEX scoring and it cannot predict whether you will pass." }));
    resultsEl.appendChild(h("p", { class: "badge badge-" + outcome.id, id: "result-badge", text: outcome.title }));
    resultsEl.appendChild(h("h1", { text: "Practice exam results" }));
    resultsEl.appendChild(h("p", { text: outcome.detail }));
    resultsEl.appendChild(h("p", { text: reasonCopy(state.endReason) }));
    if (state.bankShort) {
      resultsEl.appendChild(h("p", { text: "The bank did not have enough new case studies or category items to hold the usual mix, so the set adapted to what was left." }));
    }
    resultsEl.appendChild(h("p", { class: "scoreline", text: "Score: " + earned + " of " + possible + " points" }));
    const elapsed = (state.finishedAt || Date.now()) - state.startedAt;
    resultsEl.appendChild(h("p", { text: state.answers.length + " items answered · time used " + formatClock(elapsed) + "." }));
    if (state.mode === "exit150") {
      const pct = possible ? Math.round((earned / possible) * 100) : 0;
      const band = pct < 60 ? "Below" : pct < 75 ? "Near" : "Above";
      const perItem = state.answers.length ? Math.round(elapsed / state.answers.length / 1000) : 0;
      resultsEl.appendChild(h("p", { class: "badge", text: band + " a practice line · " + pct + "%" }));
      resultsEl.appendChild(h("p", { text: "Practice estimate only. Not real NCLEX scoring and not a prediction of passing. This exit exam does not stop early." }));
      resultsEl.appendChild(h("p", { text: "About " + perItem + " seconds per answered item." + (state.adaptive ? " Blended mode changed difficulty as you went." : " The mix followed the practice category weights and was not adaptive.") }));
      resultsEl.appendChild(h("h2", { text: "By client-needs category" }));
      const catTable = h("table", { class: "matrix" });
      catTable.appendChild(h("thead", {}, [h("tr", {}, ["Category", "Items", "Points", "Percent"].map(function (label) { return h("th", { text: label }); }))]));
      const catBody = h("tbody");
      const cats = {};
      Harbor.SUBCATEGORIES.forEach(function (sub) {
        if (!cats[sub.category]) cats[sub.category] = { name: sub.categoryName, earned: 0, possible: 0, count: 0 };
      });
      state.answers.forEach(function (answer) {
        const sub = Harbor.subcategory(answer.subcategory);
        const key = sub ? sub.category : "other";
        if (!cats[key]) cats[key] = { name: key, earned: 0, possible: 0, count: 0 };
        cats[key].earned += answer.earned;
        cats[key].possible += answer.possible;
        cats[key].count += 1;
      });
      Object.keys(cats).forEach(function (key) {
        const row = cats[key];
        const rowPct = row.possible ? Math.round((row.earned / row.possible) * 100) + "%" : "—";
        catBody.appendChild(h("tr", {}, [
          h("td", { text: row.name }),
          h("td", { text: String(row.count) }),
          h("td", { text: row.earned + " of " + row.possible }),
          h("td", { text: rowPct })
        ]));
      });
      catTable.appendChild(catBody);
      resultsEl.appendChild(catTable);
      resultsEl.appendChild(h("h2", { text: "By item type" }));
      const typeTable = h("table", { class: "matrix" });
      typeTable.appendChild(h("tbody"));
      const typeBody = typeTable.querySelector("tbody");
      const types = {};
      state.answers.forEach(function (answer) {
        if (!types[answer.type]) types[answer.type] = { earned: 0, possible: 0, count: 0 };
        types[answer.type].earned += answer.earned;
        types[answer.type].possible += answer.possible;
        types[answer.type].count += 1;
      });
      Object.keys(types).forEach(function (key) {
        const info = Harbor.typeInfo(key);
        const row = types[key];
        typeBody.appendChild(h("tr", {}, [
          h("td", { text: info ? info.name : key }),
          h("td", { text: row.count + " items · " + row.earned + " of " + row.possible })
        ]));
      });
      resultsEl.appendChild(typeTable);
      const steps = state.answers.filter(function (answer) { return answer.step; });
      if (steps.length) {
        resultsEl.appendChild(h("h2", { text: "By clinical judgment step" }));
        const stepTable = h("table", { class: "matrix" });
        const stepBody = h("tbody");
        const stepMap = {};
        steps.forEach(function (answer) {
          if (!stepMap[answer.step]) stepMap[answer.step] = { earned: 0, possible: 0, count: 0 };
          stepMap[answer.step].earned += answer.earned;
          stepMap[answer.step].possible += answer.possible;
          stepMap[answer.step].count += 1;
        });
        Object.keys(stepMap).forEach(function (key) {
          const info = Harbor.stepInfo(key);
          const row = stepMap[key];
          stepBody.appendChild(h("tr", {}, [
            h("td", { text: info ? info.name : key }),
            h("td", { text: row.count + " items · " + row.earned + " of " + row.possible })
          ]));
        });
        stepTable.appendChild(stepBody);
        resultsEl.appendChild(stepTable);
      }
    }
    if (state.mode !== "full") {
      resultsEl.appendChild(h("p", { class: "hint", text: "Shorter sets do not stop early. Treat the indicator as a rough read, not a stable estimate." }));
    }
    const bars = h("div", { id: "result-bars" });
    Harbor.appendBars(bars, Harbor.SUBCATEGORIES.map(function (sub) {
      const rows = state.answers.filter(function (item) { return item.subcategory === sub.id; });
      const subEarned = rows.reduce(function (sum, item) { return sum + item.earned; }, 0);
      const subPossible = rows.reduce(function (sum, item) { return sum + item.possible; }, 0);
      return {
        label: sub.name,
        earned: subEarned,
        possible: subPossible,
        note: rows.length ? rows.length + " items. " + Harbor.sizeWord(sub.weight) : Harbor.sizeWord(sub.weight)
      };
    }));
    resultsEl.appendChild(h("h2", { text: "By topic" }));
    resultsEl.appendChild(bars);
    const tech = h("details");
    const se = state.info > 0 ? (1 / Math.sqrt(state.info)) : null;
    tech.appendChild(h("summary", { text: "How this practice estimate was built" }));
    tech.appendChild(h("p", { text: "The estimate starts at an even chance on a medium item. It moves up after stronger answers and down after weaker ones. A full-length set can stop after 85 items when the estimate is clearly above or below that line, and it never goes past 150 items or 5 hours. Practice estimate: " + state.ability.toFixed(2) + (se == null ? "." : ". Spread of the estimate: " + se.toFixed(2) + ".") }));
    resultsEl.appendChild(tech);
    resultsEl.appendChild(h("h2", { text: "Review items" }));
    const list = h("div");
    state.answers.forEach(function (answer, index) {
      const found = bank.find(answer.itemId);
      const sub = Harbor.subcategory(answer.subcategory);
      const type = Harbor.typeInfo(answer.type);
      const details = h("details", { class: "review-item" });
      details.appendChild(h("summary", { text: (index + 1) + ". " + (sub ? sub.name : answer.subcategory) + " · " + (type ? type.name : answer.type) + " · " + answer.earned + " of " + answer.possible + " points" }));
      const slot = h("div", { class: "review-slot" });
      details.appendChild(slot);
      details.addEventListener("toggle", function () {
        if (!details.open || slot.childElementCount || !found) return;
        const api = Harbor.openItem({
          mount: slot,
          item: found.item,
          caseObj: found.caseObj,
          caseIndex: answer.caseIndex,
          draft: answer.response,
          focusFeedback: false
        });
        api.showFeedback(Harbor.scoreItem(found.item, answer.response));
      });
      list.appendChild(details);
    });
    resultsEl.appendChild(list);
    resultsEl.appendChild(h("div", { class: "actions" }, [
      h("a", { class: "btn btn-primary", href: "dashboard.html", text: "See progress" }),
      h("a", { class: "btn", href: "exam.html?fresh=1", text: "Start another set" })
    ]));
  }

  function showSetup(bank, active) {
    document.body.classList.remove("exam-live");
    setupEl.hidden = false;
    runEl.hidden = true;
    resultsEl.hidden = true;
    const resumeBox = document.getElementById("resume-box");
    if (active && active.status === "active") {
      resumeBox.hidden = false;
      const modeName = active.mode === "exit150" ? "150-item exit" : (active.mode === "full" ? "full-length" : active.mode + "-item");
      document.getElementById("resume-copy").textContent = "You have an unfinished " + modeName + " exam with " + active.answers.length + " items submitted. It is saved in this browser.";
      document.getElementById("resume-exam").onclick = function () {
        if (Date.now() >= active.deadline) finish(active, bank, "time");
        else {
          if (!active.current) serveNext(active, bank);
          renderRun(active, bank);
        }
      };
      document.getElementById("discard-exam").onclick = function () {
        Harbor.clearActiveExam();
        resumeBox.hidden = true;
        Harbor.setStatus("The unfinished exam was discarded. Items you already submitted stay in your progress.");
      };
    }
  }

  Harbor.loadBank().then(function (bank) {
    const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    const fresh = new URLSearchParams(location.search).get("fresh") === "1";
    const resultId = fresh ? "" : hash.get("r");
    if (resultId) {
      const saved = Harbor.loadExams().find(function (exam) { return exam.id === resultId; });
      if (saved) {
        renderResults(saved, bank);
        return;
      }
    }
    const active = Harbor.loadActiveExam();
    showSetup(bank, active);
    document.querySelectorAll('input[name="length"]').forEach(function (input) {
      input.addEventListener("change", function () {
        const exit = input.value === "exit150" && input.checked;
        document.getElementById("exit-note").hidden = !exit;
        document.getElementById("exit-blend-label").hidden = !exit;
      });
    });
    document.getElementById("exam-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const mode = new FormData(event.target).get("length");
      const blend = document.getElementById("exit-blend").checked;
      function begin() {
        const exam = newExam(mode, blend);
        exam.caseOrder = Harbor.shuffle(bank.cases.map(function (item) { return item.id; }));
        Harbor.saveActiveExam(exam);
        serveNext(exam, bank);
        renderRun(exam, bank);
      }
      if (active && active.status === "active" && Harbor.loadActiveExam()) {
        const ok = window.confirm("Start a new exam? The unfinished one will be discarded. Items already submitted stay in your progress.");
        if (!ok) return;
        Harbor.clearActiveExam();
      }
      begin();
    });
    document.querySelectorAll("a[href]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        const current = Harbor.loadActiveExam();
        if (!current || current.status !== "active" || leaving) return;
        const ok = window.confirm("Leave the exam? It is saved in this browser. You can resume it from the Mock exam page.");
        if (!ok) event.preventDefault();
      });
    });
  }).catch(function (err) {
    Harbor.setStatus("The question files did not load. Use a local server or the Pages preview. " + err.message);
  });
})();
