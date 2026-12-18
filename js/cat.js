(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  // Practice approximation of a computer-adaptive exam.
  // Ability 0 means an even chance on a medium item (difficulty 3).
  // Correct answers raise the estimate. Incorrect answers lower it.
  // A full-length set can stop after 85 items when the estimate is clearly
  // above or below 0. This is not the scoring used on the real licensure exam.
  const WEIGHTS = {
    "management-of-care": 18,
    "safety-infection": 13,
    "health-promotion": 9,
    psychosocial: 9,
    "basic-care": 9,
    pharmacology: 16,
    "reduction-of-risk": 12,
    "physiological-adaptation": 14
  };

  function logit(difficulty) {
    return (Number(difficulty) - 3) * 0.8;
  }

  function expectedP(ability, difficulty) {
    const x = ability - logit(difficulty);
    if (x > 20) return 1;
    if (x < -20) return 0;
    return 1 / (1 + Math.exp(-x));
  }

  function targetDifficulty(ability) {
    const raw = 3 + ability / 0.55;
    return Math.max(1, Math.min(5, Math.round(raw)));
  }

  function applyResponse(ability, info, difficulty, earned, possible) {
    const p = expectedP(ability, difficulty);
    const perf = possible > 0 ? earned / possible : 0;
    const nextAbility = Math.max(-3, Math.min(3, ability + 0.65 * (perf - p)));
    const nextInfo = info + Math.max(0.05, p * (1 - p));
    return { ability: nextAbility, info: nextInfo, expected: p };
  }

  function standardError(info) {
    if (!info || info <= 0) return null;
    return 1 / Math.sqrt(info);
  }

  function stoppingRule(state) {
    const answered = state.answered;
    const se = standardError(state.info);
    if (state.caseInProgress) return { stop: false, reason: null, se: se };
    if (answered >= state.maxItems) return { stop: true, reason: "max", se: se };
    if (state.allowEarly && answered >= state.minItems && se != null) {
      if (state.ability - 1.64 * se > 0) return { stop: true, reason: "above", se: se };
      if (state.ability + 1.64 * se < 0) return { stop: true, reason: "below", se: se };
    }
    return { stop: false, reason: null, se: se };
  }

  function outcomeFrom(ability, reason, answered) {
    if (!answered || answered < 10) {
      return {
        id: "incomplete",
        title: "Not enough items",
        detail: "This sitting ended before there were enough answered items for a practice indicator."
      };
    }
    if (reason === "above" || ability >= 0.3) {
      return {
        id: "likely-pass",
        title: "Likely pass",
        detail: "On this practice exam, your answers landed on the passing side of the practice line."
      };
    }
    if (reason === "below" || ability <= -0.3) {
      return {
        id: "needs-work",
        title: "Needs more work",
        detail: "On this practice exam, your answers landed below the practice line."
      };
    }
    return {
      id: "borderline",
      title: "Borderline",
      detail: "On this practice exam, your answers landed near the practice line."
    };
  }

  function selectStandalone(opts) {
    const rng = opts.rng || Math.random;
    const used = new Set(opts.usedIds || []);
    const available = (opts.questions || []).filter(function (item) { return !used.has(item.id); });
    if (!available.length) return null;
    const remaining = {};
    available.forEach(function (item) {
      remaining[item.subcategory] = (remaining[item.subcategory] || 0) + 1;
    });
    const subs = Object.keys(WEIGHTS).filter(function (id) { return remaining[id]; });
    if (!subs.length) return available[0];
    const answered = opts.answered || 0;
    let bestSub = subs[0];
    let bestDeficit = -Infinity;
    subs.forEach(function (id) {
      const expected = (WEIGHTS[id] / 100) * (answered + 1);
      const deficit = expected - ((opts.counts && opts.counts[id]) || 0);
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        bestSub = id;
      }
    });
    const target = targetDifficulty(opts.ability || 0);
    const pool = available.filter(function (item) { return item.subcategory === bestSub; });
    pool.sort(function (a, b) {
      const diff = Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target);
      if (diff !== 0) return diff;
      return a.id < b.id ? -1 : 1;
    });
    const bestGap = Math.abs(pool[0].difficulty - target);
    const tied = pool.filter(function (item) { return Math.abs(item.difficulty - target) === bestGap; });
    const seen = new Set(opts.seenIds || []);
    const unseen = tied.filter(function (item) { return !seen.has(item.id); });
    let choices = unseen;
    if (!choices.length) {
      const missed = new Set(opts.missedIds || []);
      const missedFirst = tied.filter(function (item) { return missed.has(item.id); });
      choices = missedFirst.length ? missedFirst : tied;
    }
    return choices[Math.floor(rng() * choices.length)];
  }

  function selectBalanced(opts) {
    const rng = opts.rng || Math.random;
    const used = new Set(opts.usedIds || []);
    const available = (opts.questions || []).filter(function (item) { return !used.has(item.id); });
    if (!available.length) return null;
    const remaining = {};
    available.forEach(function (item) {
      remaining[item.subcategory] = (remaining[item.subcategory] || 0) + 1;
    });
    const subs = Object.keys(WEIGHTS).filter(function (id) { return remaining[id]; });
    if (!subs.length) return available[0];
    const answered = opts.answered || 0;
    let bestSub = subs[0];
    let bestDeficit = -Infinity;
    subs.forEach(function (id) {
      const expected = (WEIGHTS[id] / 100) * (answered + 1);
      const deficit = expected - ((opts.counts && opts.counts[id]) || 0);
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        bestSub = id;
      }
    });
    const pool = available.filter(function (item) { return item.subcategory === bestSub; });
    const diffCounts = opts.diffCounts || {};
    const easySoFar = (diffCounts[1] || 0) + (diffCounts[2] || 0);
    const wantEasy = answered > 0 && answered % 10 === 9 && easySoFar < Math.round((answered + 1) * 0.1);
    const preferred = pool.filter(function (item) {
      return wantEasy ? Number(item.difficulty) <= 2 : Number(item.difficulty) >= 3;
    });
    const bandSource = preferred.length ? preferred : pool;
    const band = bandSource;
    const seen = new Set(opts.seenIds || []);
    const unseen = band.filter(function (item) { return !seen.has(item.id); });
    let choices = unseen;
    if (!choices.length) {
      const missed = new Set(opts.missedIds || []);
      const missedFirst = band.filter(function (item) { return missed.has(item.id); });
      choices = missedFirst.length ? missedFirst : band;
    }
    return choices[Math.floor(rng() * choices.length)];
  }

  Harbor.WEIGHTS = WEIGHTS;
  Harbor.expectedP = expectedP;
  Harbor.targetDifficulty = targetDifficulty;
  Harbor.applyResponse = applyResponse;
  Harbor.stoppingRule = stoppingRule;
  Harbor.outcomeFrom = outcomeFrom;
  Harbor.selectStandalone = selectStandalone;
  Harbor.selectBalanced = selectBalanced;

  const api = {
    WEIGHTS: WEIGHTS,
    expectedP: expectedP,
    targetDifficulty: targetDifficulty,
    applyResponse: applyResponse,
    stoppingRule: stoppingRule,
    outcomeFrom: outcomeFrom,
    selectStandalone: selectStandalone,
    selectBalanced: selectBalanced
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
