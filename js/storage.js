(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});
  const KEYS = {
    attempts: "harbor.v1.attempts",
    exams: "harbor.v1.exams",
    activeExam: "harbor.v1.activeExam",
    cards: "harbor.v1.cards",
    plan: "harbor.v1.plan",
    seen: "harbor.v1.seen"
  };
  const SESSION_PRACTICE = "harbor.v1.practiceSession";

  function readJSON(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function loadAttempts() {
    const data = readJSON(localStorage, KEYS.attempts, []);
    return Array.isArray(data) ? data : [];
  }

  function addAttempt(record) {
    const attempts = loadAttempts();
    attempts.push(record);
    if (attempts.length > 4000) attempts.splice(0, attempts.length - 4000);
    return writeJSON(localStorage, KEYS.attempts, attempts);
  }

  function summarize(attempts) {
    const base = { earned: 0, possible: 0, count: 0 };
    const bySub = {};
    const byType = {};
    const byCat = {};
    Harbor.SUBCATEGORIES.forEach(function (sub) {
      bySub[sub.id] = { earned: 0, possible: 0, count: 0 };
      if (!byCat[sub.category]) byCat[sub.category] = { earned: 0, possible: 0, count: 0, name: sub.categoryName };
    });
    Harbor.TYPES.forEach(function (type) {
      byType[type.id] = { earned: 0, possible: 0, count: 0 };
    });
    (attempts || []).forEach(function (item) {
      base.earned += item.earned || 0;
      base.possible += item.possible || 0;
      base.count += 1;
      if (bySub[item.subcategory]) {
        bySub[item.subcategory].earned += item.earned || 0;
        bySub[item.subcategory].possible += item.possible || 0;
        bySub[item.subcategory].count += 1;
      }
      if (byType[item.type]) {
        byType[item.type].earned += item.earned || 0;
        byType[item.type].possible += item.possible || 0;
        byType[item.type].count += 1;
      }
      const sub = Harbor.subcategory(item.subcategory);
      if (sub && byCat[sub.category]) {
        byCat[sub.category].earned += item.earned || 0;
        byCat[sub.category].possible += item.possible || 0;
        byCat[sub.category].count += 1;
      }
    });
    return { overall: base, bySub: bySub, byType: byType, byCat: byCat };
  }

  function weakest(attempts, limit) {
    const stats = summarize(attempts);
    return Harbor.SUBCATEGORIES.map(function (sub) {
      const row = stats.bySub[sub.id];
      return {
        id: sub.id,
        name: sub.name,
        earned: row.earned,
        possible: row.possible,
        count: row.count,
        ratio: row.possible ? row.earned / row.possible : 1
      };
    })
      .filter(function (row) { return row.possible >= 3; })
      .sort(function (a, b) { return a.ratio - b.ratio || b.possible - a.possible; })
      .slice(0, limit || 3);
  }

  function missedItems(attempts) {
    const latest = new Map();
    (attempts || []).forEach(function (item) {
      const prev = latest.get(item.itemId);
      if (!prev || item.ts >= prev.ts) latest.set(item.itemId, item);
    });
    return Array.from(latest.values())
      .filter(function (item) { return item.possible > 0 && item.earned < item.possible; })
      .sort(function (a, b) { return b.ts - a.ts; });
  }

  function loadExams() {
    const data = readJSON(localStorage, KEYS.exams, []);
    return Array.isArray(data) ? data : [];
  }

  function saveExam(exam) {
    const exams = loadExams().filter(function (item) { return item.id !== exam.id; });
    exams.unshift(exam);
    if (exams.length > 20) exams.length = 20;
    return writeJSON(localStorage, KEYS.exams, exams);
  }

  function loadActiveExam() {
    return readJSON(localStorage, KEYS.activeExam, null);
  }

  function saveActiveExam(exam) {
    return writeJSON(localStorage, KEYS.activeExam, exam);
  }

  function clearActiveExam() {
    try {
      localStorage.removeItem(KEYS.activeExam);
    } catch (err) {
      return false;
    }
    return true;
  }

  function loadCards() {
    const data = readJSON(localStorage, KEYS.cards, {});
    return data && typeof data === "object" ? data : {};
  }

  function setCardStatus(id, status) {
    const cards = loadCards();
    if (status) cards[id] = status;
    else delete cards[id];
    return writeJSON(localStorage, KEYS.cards, cards);
  }

  function loadPlan() {
    return readJSON(localStorage, KEYS.plan, null);
  }

  function savePlan(plan) {
    return writeJSON(localStorage, KEYS.plan, plan);
  }

  function loadPracticeSession() {
    return readJSON(sessionStorage, SESSION_PRACTICE, null);
  }

  function savePracticeSession(session) {
    return writeJSON(sessionStorage, SESSION_PRACTICE, session);
  }

  function loadSeen() {
    const data = readJSON(localStorage, KEYS.seen, []);
    return Array.isArray(data) ? data.filter(function (id) { return typeof id === "string" && id; }) : [];
  }

  function markSeen(id) {
    if (!id) return false;
    const seen = loadSeen();
    if (seen.indexOf(id) !== -1) return true;
    seen.push(id);
    return writeJSON(localStorage, KEYS.seen, seen);
  }

  function resetSeen() {
    return writeJSON(localStorage, KEYS.seen, []);
  }

  function clearPracticeSession() {
    try {
      sessionStorage.removeItem(SESSION_PRACTICE);
    } catch (err) {
      return false;
    }
    return true;
  }

  function clearAllProgress() {
    try {
      Object.keys(KEYS).forEach(function (name) { localStorage.removeItem(KEYS[name]); });
      sessionStorage.removeItem(SESSION_PRACTICE);
      return true;
    } catch (err) {
      return false;
    }
  }

  Harbor.summarize = summarize;
  Harbor.weakest = weakest;
  Harbor.missedItems = missedItems;
  Harbor.loadAttempts = loadAttempts;
  Harbor.addAttempt = addAttempt;
  Harbor.loadExams = loadExams;
  Harbor.saveExam = saveExam;
  Harbor.loadActiveExam = loadActiveExam;
  Harbor.saveActiveExam = saveActiveExam;
  Harbor.clearActiveExam = clearActiveExam;
  Harbor.loadCards = loadCards;
  Harbor.setCardStatus = setCardStatus;
  Harbor.loadPlan = loadPlan;
  Harbor.savePlan = savePlan;
  Harbor.loadPracticeSession = loadPracticeSession;
  Harbor.savePracticeSession = savePracticeSession;
  Harbor.clearPracticeSession = clearPracticeSession;
  Harbor.loadSeen = loadSeen;
  Harbor.markSeen = markSeen;
  Harbor.resetSeen = resetSeen;
  Harbor.clearAllProgress = clearAllProgress;
})(typeof window !== "undefined" ? window : globalThis);
