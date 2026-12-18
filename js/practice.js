(function () {
  "use strict";
  const h = Harbor.h;
  const setup = document.getElementById("practice-setup");
  const run = document.getElementById("practice-run");
  const form = document.getElementById("practice-form");
  const caseList = document.getElementById("case-list");

  function paramsFromForm() {
    return {
      category: document.getElementById("filter-category").value,
      sub: document.getElementById("filter-sub").value,
      type: document.getElementById("filter-type").value,
      specialty: document.getElementById("filter-specialty").value,
      difficulty: document.getElementById("filter-difficulty").value,
      n: Number(document.getElementById("filter-count").value) || 10
    };
  }

  function paramsFromQuery() {
    const query = new URLSearchParams(location.search);
    return {
      category: query.get("category") || "",
      sub: query.get("sub") || "",
      subs: (query.get("subs") || "").split(",").filter(Boolean),
      type: query.get("type") || "",
      specialty: query.get("specialty") || "",
      difficulty: query.get("difficulty") || "",
      tag: query.get("tag") || "",
      n: Number(query.get("n")) || 10,
      focus: query.get("focus") || "",
      caseId: query.get("case") || "",
      item: query.get("item") || "",
      autostart: query.get("autostart") === "1" || query.has("case") || query.has("item") || query.has("focus") || query.has("type") || query.has("tag")
    };
  }

  function fillFilters(bank) {
    const category = document.getElementById("filter-category");
    const sub = document.getElementById("filter-sub");
    const type = document.getElementById("filter-type");
    const seen = {};
    Harbor.SUBCATEGORIES.forEach(function (item) {
      if (seen[item.category]) return;
      seen[item.category] = true;
      category.appendChild(h("option", { value: item.category, text: item.categoryName }));
    });
    function refill() {
      const current = sub.value;
      Harbor.clear(sub);
      sub.appendChild(h("option", { value: "", text: "All subcategories" }));
      Harbor.SUBCATEGORIES.filter(function (item) {
        return !category.value || item.category === category.value;
      }).forEach(function (item) {
        sub.appendChild(h("option", { value: item.id, text: item.name }));
      });
      if (current) sub.value = current;
    }
    category.addEventListener("change", refill);
    refill();
    Harbor.TYPES.forEach(function (item) {
      type.appendChild(h("option", { value: item.id, text: item.name }));
    });
    const specialty = document.getElementById("filter-specialty");
    Harbor.SPECIALTIES.forEach(function (item) {
      specialty.appendChild(h("option", { value: item.id, text: item.name }));
    });
    Harbor.clear(caseList);
    if (!bank.cases.length) {
      caseList.appendChild(h("p", { text: "No unfolding cases are in this copy yet." }));
      return;
    }
    bank.cases.forEach(function (caseObj) {
      const spec = Harbor.specialty(caseObj.specialty);
      const link = h("a", {
        class: "btn btn-ghost",
        href: "practice.html?case=" + encodeURIComponent(caseObj.id) + "&autostart=1",
        text: caseObj.title + (spec ? " (" + spec.name + ")" : "")
      });
      caseList.appendChild(h("p", {}, [link]));
    });
  }

  function entriesFor(bank, params) {
    if (params.item) {
      const found = bank.find(params.item);
      if (!found) return { error: "That item is not in the bank." };
      return {
        label: "One item",
        entries: [{ id: found.item.id, caseId: found.caseObj ? found.caseObj.id : null, caseIndex: found.caseIndex }]
      };
    }
    if (params.caseId) {
      const caseObj = bank.cases.find(function (item) { return item.id === params.caseId; });
      if (!caseObj) return { error: "That case is not in the bank." };
      return {
        label: caseObj.title,
        entries: caseObj.items.map(function (item, index) {
          return { id: item.id, caseId: caseObj.id, caseIndex: index };
        })
      };
    }
    if (params.focus === "missed") {
      const missed = Harbor.missedItems(Harbor.loadAttempts());
      const entries = missed.map(function (attempt) {
        const found = bank.find(attempt.itemId);
        if (!found) return null;
        return { id: found.item.id, caseId: found.caseObj ? found.caseObj.id : null, caseIndex: found.caseIndex };
      }).filter(Boolean);
      if (!entries.length) return { error: "You do not have missed questions yet. Full-credit answers are cleared from that list." };
      return { label: "Missed questions", entries: entries.slice(0, params.n || entries.length) };
    }
    let subs = params.subs ? params.subs.slice() : [];
    if (params.focus === "weak") {
      const weak = Harbor.weakest(Harbor.loadAttempts(), 3);
      if (!weak.length) return { error: "Answer a few questions in each area first. Weak areas show up after at least 3 points are possible in a topic." };
      subs = weak.map(function (item) { return item.id; });
    }
    let pool = bank.questions.slice();
    if (subs.length) {
      const allowed = new Set(subs);
      pool = pool.filter(function (item) { return allowed.has(item.subcategory); });
    } else if (params.sub) {
      pool = pool.filter(function (item) { return item.subcategory === params.sub; });
    } else if (params.category) {
      pool = pool.filter(function (item) { return item.category === params.category; });
    }
    if (params.type) pool = pool.filter(function (item) { return item.type === params.type; });
    if (params.specialty) pool = pool.filter(function (item) { return item.specialty === params.specialty; });
    if (params.difficulty) pool = pool.filter(function (item) { return String(item.difficulty) === String(params.difficulty); });
    if (params.tag) {
      pool = pool.filter(function (item) {
        return Array.isArray(item.tags) && item.tags.indexOf(params.tag) !== -1;
      });
    }
    if (!pool.length) return { error: "No questions match those filters." };
    const wanted = params.n || 10;
    const ordered = params.difficulty ? orderUnseenFirst(pool) : Harbor.composePracticeOrder(pool, wanted, Harbor.loadSeen(), Harbor.missedItems(Harbor.loadAttempts()).map(function (item) { return item.itemId; }));
    const noteParts = [];
    if (!params.difficulty) noteParts.push("About one item in ten is easier. The rest are passing level or harder, in a shuffled order.");
    if (!ordered.fresh) noteParts.push("You have seen every question in this filter. Missed ones are preferred inside the mix.");
    const chosen = ordered.items.slice(0, wanted);
    if (chosen.length < wanted) {
      noteParts.push(ordered.fresh
        ? "Only " + chosen.length + " new questions are left in this filter, so this set is shorter."
        : "Only " + chosen.length + " questions matched, so this set is shorter.");
    }
    const names = subs.map(function (id) {
      const sub = Harbor.subcategory(id);
      return sub ? sub.name : id;
    });
    const specName = params.specialty && Harbor.specialty(params.specialty) ? Harbor.specialty(params.specialty).name : "";
    return {
      label: names.length ? "Weak areas: " + names.join(", ") : (specName ? specName + " practice" : "Practice set"),
      note: noteParts.join(" "),
      entries: chosen.map(function (item) { return { id: item.id, caseId: null, caseIndex: null }; })
    };
  }

  function orderUnseenFirst(pool) {
    const seen = new Set(Harbor.loadSeen());
    const unseen = pool.filter(function (item) { return !seen.has(item.id); });
    if (unseen.length) return { fresh: true, items: Harbor.shuffle(unseen) };
    const missed = new Set(Harbor.missedItems(Harbor.loadAttempts()).map(function (item) { return item.itemId; }));
    const wrong = Harbor.shuffle(pool.filter(function (item) { return missed.has(item.id); }));
    const rest = Harbor.shuffle(pool.filter(function (item) { return !missed.has(item.id); }));
    return { fresh: false, items: wrong.concat(rest) };
  }

  function filteredQuestions(bank, params) {
    let subs = params.subs ? params.subs.slice() : [];
    if (params.focus === "weak") {
      const weak = Harbor.weakest(Harbor.loadAttempts(), 3);
      subs = weak.map(function (item) { return item.id; });
    }
    let pool = bank.questions.slice();
    if (subs.length) {
      const allowed = new Set(subs);
      pool = pool.filter(function (item) { return allowed.has(item.subcategory); });
    } else if (params.sub) {
      pool = pool.filter(function (item) { return item.subcategory === params.sub; });
    } else if (params.category) {
      pool = pool.filter(function (item) { return item.category === params.category; });
    }
    if (params.type) pool = pool.filter(function (item) { return item.type === params.type; });
    if (params.specialty) pool = pool.filter(function (item) { return item.specialty === params.specialty; });
    if (params.difficulty) pool = pool.filter(function (item) { return String(item.difficulty) === String(params.difficulty); });
    if (params.tag) {
      pool = pool.filter(function (item) {
        return Array.isArray(item.tags) && item.tags.indexOf(params.tag) !== -1;
      });
    }
    return pool;
  }

  function updateSeenLine(bank) {
    const line = document.getElementById("seen-line");
    if (!line || !bank) return;
    const pool = filteredQuestions(bank, paramsFromForm());
    const seen = new Set(Harbor.loadSeen());
    let count = 0;
    pool.forEach(function (item) { if (seen.has(item.id)) count += 1; });
    line.textContent = count + " of " + pool.length + " seen";
  }

  function startSession(bank, params) {
    const built = entriesFor(bank, params);
    if (built.error) {
      Harbor.setStatus(built.error);
      setup.hidden = false;
      run.hidden = true;
      return;
    }
    const session = {
      label: built.label,
      note: built.note || "",
      entries: built.entries,
      index: 0,
      drafts: {},
      results: {},
      logged: {}
    };
    Harbor.savePracticeSession(session);
    renderSession(bank, session);
  }

  function renderSession(bank, session) {
    setup.hidden = true;
    run.hidden = false;
    Harbor.clear(run);
    if (session.index >= session.entries.length) {
      renderSummary(bank, session);
      return;
    }
    const entry = session.entries[session.index];
    const found = bank.find(entry.id);
    if (found && !found.caseObj) Harbor.markSeen(found.item.id);
    updateSeenLine(bank);
    if (!found) {
      session.index += 1;
      Harbor.savePracticeSession(session);
      renderSession(bank, session);
      return;
    }
    const progress = h("p", {
      class: "kicker",
      text: session.label + " · " + (session.index + 1) + " of " + session.entries.length
    });
    run.appendChild(progress);
    if (session.note && session.index === 0) run.appendChild(h("p", { class: "hint", text: session.note }));
    if (found.item.type === "numeric-entry") {
      const calcSlot = h("div", { class: "calc-slot" });
      run.appendChild(calcSlot);
      Harbor.mountCalculator(calcSlot);
    }
    const mount = h("div", { id: "item-mount" });
    run.appendChild(mount);
    const need = h("p", { class: "need", id: "need-answer" });
    const actions = h("div", { class: "actions" });
    const check = h("button", { type: "button", class: "btn btn-primary", id: "check-answer", text: "Check answer" });
    const next = h("button", { type: "button", class: "btn btn-primary", id: "next-question", text: session.index + 1 === session.entries.length ? "See summary" : "Next question" });
    const end = h("button", { type: "button", class: "btn btn-ghost", id: "end-session", text: "End session" });
    next.hidden = true;
    actions.appendChild(check);
    actions.appendChild(next);
    actions.appendChild(end);
    const result = session.results[session.index];
    const api = Harbor.openItem({
      mount: mount,
      item: found.item,
      caseObj: found.caseObj,
      caseIndex: found.caseIndex == null ? entry.caseIndex : found.caseIndex,
      revealStep: true,
      draft: result ? result.response : session.drafts[found.item.id],
      onDraft: function (response) {
        session.drafts[found.item.id] = response;
        Harbor.savePracticeSession(session);
      },
      focusFeedback: false
    });
    if (!session.drafts[found.item.id] && !result) {
      session.drafts[found.item.id] = api.getResponse();
      Harbor.savePracticeSession(session);
    }
    function grade() {
      const response = api.getResponse();
      if (!Harbor.responseReady(found.item, response)) {
        need.textContent = Harbor.readyMessage(found.item);
        return;
      }
      check.disabled = true;
      need.textContent = "";
      const scored = Harbor.scoreItem(found.item, response);
      session.results[session.index] = {
        response: response,
        earned: scored.earned,
        possible: scored.possible,
        itemId: found.item.id
      };
      if (!session.logged[session.index]) {
        Harbor.addAttempt({
          itemId: found.item.id,
          caseId: entry.caseId,
          mode: "practice",
          subcategory: found.item.subcategory,
          category: found.item.category,
          type: found.item.type,
          earned: scored.earned,
          possible: scored.possible,
          ts: Date.now(),
          examId: null
        });
        session.logged[session.index] = true;
      }
      Harbor.savePracticeSession(session);
      api.showFeedback(scored);
      check.hidden = true;
      next.hidden = false;
      next.focus();
    }
    check.addEventListener("click", grade);
    next.addEventListener("click", function () {
      session.index += 1;
      Harbor.savePracticeSession(session);
      renderSession(bank, session);
      window.scrollTo(0, 0);
    });
    end.addEventListener("click", function () {
      Harbor.clearPracticeSession();
      setup.hidden = false;
      run.hidden = true;
      Harbor.clear(run);
      Harbor.setStatus("Session ended. Answers you already checked stay in your progress.");
      updateSeenLine(bank);
    });
    run.appendChild(need);
    run.appendChild(actions);
    if (result) {
      check.hidden = true;
      next.hidden = false;
      api.showFeedback({ earned: result.earned, possible: result.possible, rule: Harbor.typeInfo(found.item.type).rule });
    }
  }

  function renderSummary(bank, session) {
    const totals = Object.keys(session.results).reduce(function (sum, key) {
      sum.earned += session.results[key].earned;
      sum.possible += session.results[key].possible;
      return sum;
    }, { earned: 0, possible: 0 });
    run.appendChild(h("h2", { text: "Set complete" }));
    run.appendChild(h("p", { class: "scoreline", text: "Score: " + totals.earned + " of " + totals.possible + " points" }));
    const list = h("ol", { class: "review-order" });
    session.entries.forEach(function (entry, index) {
      const found = bank.find(entry.id);
      const result = session.results[index];
      const name = found ? Harbor.subcategory(found.item.subcategory).name : entry.id;
      list.appendChild(h("li", {
        text: name + (result ? " — " + result.earned + " of " + result.possible + " points" : " — not answered")
      }));
    });
    run.appendChild(list);
    run.appendChild(h("div", { class: "actions" }, [
      h("a", { class: "btn btn-primary", href: "dashboard.html", text: "See progress" }),
      h("a", { class: "btn", href: "review.html", text: "Review missed questions" }),
      h("button", { type: "button", class: "btn btn-ghost", id: "end-session", text: "Back to practice setup" })
    ]));
    run.querySelector("#end-session").addEventListener("click", function () {
      Harbor.clearPracticeSession();
      setup.hidden = false;
      run.hidden = true;
      Harbor.clear(run);
      updateSeenLine(bank);
    });
  }

  Harbor.loadBank().then(function (bank) {
    fillFilters(bank);
    const query = paramsFromQuery();
    if (query.category) document.getElementById("filter-category").value = query.category;
    document.getElementById("filter-category").dispatchEvent(new Event("change"));
    if (query.sub) document.getElementById("filter-sub").value = query.sub;
    if (query.type) document.getElementById("filter-type").value = query.type;
    if (query.specialty) document.getElementById("filter-specialty").value = query.specialty;
    if (query.difficulty && document.getElementById("filter-difficulty")) {
      document.getElementById("filter-difficulty").value = query.difficulty;
    }
    if (query.n) document.getElementById("filter-count").value = String([5, 10, 20, 30].indexOf(query.n) === -1 ? 10 : query.n);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      Harbor.setStatus("");
      startSession(bank, paramsFromForm());
    });
    ["filter-category", "filter-sub", "filter-type", "filter-specialty", "filter-difficulty"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", function () { updateSeenLine(bank); });
    });
    document.getElementById("reset-seen").addEventListener("click", function () {
      if (!window.confirm("Clear the list of questions you have already seen?")) return;
      Harbor.resetSeen();
      updateSeenLine(bank);
    });
    updateSeenLine(bank);
    const saved = Harbor.loadPracticeSession();
    if (query.autostart) startSession(bank, query);
    else if (saved && saved.entries && saved.entries.length) {
      const resume = document.getElementById("resume-practice");
      resume.hidden = false;
      resume.addEventListener("click", function () {
        renderSession(bank, saved);
      });
    }
    Harbor.setStatus("");
  }).catch(function (err) {
    Harbor.setStatus("The question files did not load. Open this site through a local server or the Pages preview, not as a loose file. " + err.message);
  });
})();
