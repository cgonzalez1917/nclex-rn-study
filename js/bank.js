(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});
  let pending = null;

  function findInBank(bank, id) {
    if (bank.byId.has(id)) return bank.byId.get(id);
    return null;
  }

  function indexBank(questions, cases, cards, notes) {
    const byId = new Map();
    questions.forEach(function (item) {
      byId.set(item.id, { item: item, caseObj: null, caseIndex: null });
    });
    cases.forEach(function (caseObj) {
      caseObj.items.forEach(function (item, index) {
        byId.set(item.id, { item: item, caseObj: caseObj, caseIndex: index });
      });
    });
    return {
      questions: questions,
      cases: cases,
      cards: cards,
      notes: notes || [],
      byId: byId,
      find: function (id) { return findInBank(this, id); }
    };
  }

  async function fetchJson(url) {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error("Could not load " + url + " (" + response.status + ").");
    return response.json();
  }

  function loadBank() {
    if (pending) return pending;
    pending = fetchJson("data/manifest.json").then(async function (manifest) {
      const questionGroups = await Promise.all(manifest.questions.map(fetchJson));
      const cases = await Promise.all(manifest.cases.map(fetchJson));
      const cardGroups = await Promise.all(manifest.flashcards.map(fetchJson));
      const noteGroups = manifest.notes ? await Promise.all(manifest.notes.map(fetchJson)) : [];
      const questions = questionGroups.flat();
      const cards = cardGroups.flat();
      const notes = noteGroups.flat();
      return indexBank(questions, cases, cards, notes);
    });
    return pending;
  }

  Harbor.loadBank = loadBank;
})(typeof window !== "undefined" ? window : globalThis);
