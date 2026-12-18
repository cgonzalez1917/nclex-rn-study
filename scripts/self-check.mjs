import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("../js/util.js");
require("../js/labels.js");
require("../js/score.js");
require("../js/rhythm.js");
require("../js/cat.js");
const Harbor = globalThis.Harbor;

let failures = 0;
function assert(condition, message) {
  if (!condition) {
    failures += 1;
    console.error("FAIL: " + message);
  }
}

function perfect(item) {
  if (item.type === "multiple-choice") return { choice: item.correct };
  if (item.type === "sata") return { choices: item.correct.slice() };
  if (item.type === "matrix-mc") return { rows: Object.assign({}, item.correct) };
  if (item.type === "matrix-mr") {
    const rows = {};
    Object.keys(item.correct).forEach(function (key) { rows[key] = item.correct[key].slice(); });
    return { rows: rows };
  }
  if (item.type === "bowtie") {
    return {
      actions: item.correct.actions.slice(),
      condition: item.correct.condition,
      parameters: item.correct.parameters.slice()
    };
  }
  if (item.type === "dropdown-cloze" || item.type === "drag-cloze" || item.type === "dropdown-table" || item.type === "dropdown-rationale") {
    return { blanks: Object.assign({}, item.correct) };
  }
  if (item.type === "highlight-text" || item.type === "highlight-table") return { ids: item.correct.slice() };
  if (item.type === "ordered-response") return { order: item.correct.slice() };
  if (item.type === "numeric-entry") return { value: String(item.answer) };
  if (item.type === "rhythm-strip") {
    if (item.mode === "sata") return { choices: item.correct.slice() };
    return { choice: item.correct };
  }
  return {};
}

function empty(item) {
  if (item.type === "multiple-choice") return { choice: null };
  if (item.type === "sata") return { choices: [] };
  if (item.type === "matrix-mc" || item.type === "matrix-mr") return { rows: {} };
  if (item.type === "bowtie") return { actions: [], condition: null, parameters: [] };
  if (item.type === "dropdown-cloze" || item.type === "drag-cloze" || item.type === "dropdown-table" || item.type === "dropdown-rationale") return { blanks: {} };
  if (item.type === "highlight-text" || item.type === "highlight-table") return { ids: [] };
  if (item.type === "numeric-entry") return { value: "" };
  if (item.type === "rhythm-strip") {
    if (item.mode === "sata") return { choices: [] };
    return { choice: null };
  }
  return { order: [] };
}

const weightSum = Object.values(Harbor.WEIGHTS).reduce(function (sum, value) { return sum + value; }, 0);
assert(weightSum === 100, "category weights must sum to 100, got " + weightSum);
Harbor.SUBCATEGORIES.forEach(function (sub) {
  assert(Harbor.WEIGHTS[sub.id] === sub.weight, "weight mismatch for " + sub.id);
});

const numericClose = Harbor.scoreItem({ type: "numeric-entry", answer: 21, tolerance: 0.5 }, { value: "21.4" });
assert(numericClose.earned === 1 && numericClose.possible === 1, "numeric tolerance failed");
const numericFar = Harbor.scoreItem({ type: "numeric-entry", answer: 21, tolerance: 0 }, { value: "22" });
assert(numericFar.earned === 0, "numeric exact miss failed");
assert(Harbor.responseReady({ type: "numeric-entry" }, { value: "21" }), "numeric ready");
assert(!Harbor.responseReady({ type: "numeric-entry" }, { value: "about 21" }), "numeric rejects words");
Object.keys(Harbor.RHYTHM_PATTERNS).forEach(function (name) {
  const trace = Harbor.rhythmTrace({ pattern: name });
  assert(trace && trace.points.split(" ").length > 200, name + " trace is too short");
  assert(trace.caption.indexOf("not a real electrocardiogram") !== -1, name + " caption");
});
assert(Harbor.rhythmTrace({ pattern: "sinus-bradycardia", rate: 140 }) === null, "bradycardia rate guard");
assert(Harbor.TYPES.some(function (item) { return item.id === "numeric-entry"; }), "numeric type label");
assert(Harbor.TYPES.some(function (item) { return item.id === "rhythm-strip"; }), "rhythm type label");

const plus = Harbor.scorePlusMinus(["a", "c"], ["a", "b"]);
assert(plus.earned === 0 && plus.possible === 2, "plus/minus penalty failed " + JSON.stringify(plus));
const one = Harbor.scorePlusMinus(["a"], ["a", "b"]);
assert(one.earned === 1, "partial SATA credit failed");
const floor = Harbor.scorePlusMinus(["c"], ["a", "b"]);
assert(floor.earned === 0, "plus/minus should not go below zero");

const bowtie = {
  type: "bowtie",
  correct: { actions: ["a1", "a2"], condition: "c1", parameters: ["p1", "p2"] }
};
const bowtieScore = Harbor.scoreItem(bowtie, { actions: ["a1", "a9"], condition: "c1", parameters: ["p1", "p2"] });
assert(bowtieScore.earned === 4 && bowtieScore.possible === 5, "bowtie token scoring failed " + JSON.stringify(bowtieScore));
const selectN = Harbor.scoreItem({ type: "sata", selectCount: 2, correct: ["a", "b"] }, { choices: ["a", "c"] });
assert(selectN.earned === 1 && selectN.possible === 2, "select N scoring " + JSON.stringify(selectN));
const pair = Harbor.scoreItem({
  type: "dropdown-rationale",
  pairs: [{ actionId: "act", reasonId: "why" }],
  correct: { act: "a1", why: "r1" }
}, { blanks: { act: "a1", why: "no" } });
assert(pair.earned === 0 && pair.possible === 1, "rationale pair is all or nothing");
const pairOk = Harbor.scoreItem({
  type: "dropdown-rationale",
  pairs: [{ actionId: "act", reasonId: "why" }],
  correct: { act: "a1", why: "r1" }
}, { blanks: { act: "a1", why: "r1" } });
assert(pairOk.earned === 1, "rationale pair credit");

function simulate(alwaysCorrect) {
  let ability = 0;
  let info = 0;
  let answered = 0;
  while (answered < 150) {
    const difficulty = Harbor.targetDifficulty(ability);
    const earned = alwaysCorrect ? 1 : 0;
    const update = Harbor.applyResponse(ability, info, difficulty, earned, 1);
    ability = update.ability;
    info = update.info;
    answered += 1;
    const decision = Harbor.stoppingRule({
      ability: ability,
      info: info,
      answered: answered,
      minItems: 85,
      maxItems: 150,
      allowEarly: true,
      caseInProgress: false
    });
    if (decision.stop) return { answered: answered, ability: ability, reason: decision.reason };
  }
  return { answered: answered, ability: ability, reason: "max" };
}

const strong = simulate(true);
const weak = simulate(false);
assert(strong.reason === "above" && strong.answered >= 85 && strong.answered < 150, "clear correct run should stop above " + JSON.stringify(strong));
assert(weak.reason === "below" && weak.answered >= 85 && weak.answered < 150, "clear incorrect run should stop below " + JSON.stringify(weak));
const ruleBase = { info: 18, minItems: 85, maxItems: 150, allowEarly: true, caseInProgress: false };
assert(Harbor.stoppingRule(Object.assign({ ability: 1.2, answered: 90 }, ruleBase)).reason === "above", "confident above");
assert(Harbor.stoppingRule(Object.assign({ ability: -1.2, answered: 90 }, ruleBase)).reason === "below", "confident below");
assert(Harbor.stoppingRule(Object.assign({ ability: 0.05, answered: 100 }, ruleBase)).stop === false, "near the line keeps going");
assert(Harbor.stoppingRule(Object.assign({ ability: 2, answered: 40 }, ruleBase)).stop === false, "no early stop before 85");
assert(Harbor.stoppingRule(Object.assign({ ability: 0, answered: 150 }, ruleBase)).reason === "max", "max length stops");
assert(Harbor.stoppingRule(Object.assign({}, ruleBase, { ability: 2, answered: 100, caseInProgress: true })).stop === false, "do not stop inside a case");
assert(Harbor.outcomeFrom(strong.ability, strong.reason, strong.answered).id === "likely-pass", "strong outcome");
assert(Harbor.outcomeFrom(weak.ability, weak.reason, weak.answered).id === "needs-work", "weak outcome");
assert(Harbor.outcomeFrom(0.05, "max", 150).id === "borderline", "borderline outcome");

const pool = [];
Object.keys(Harbor.WEIGHTS).forEach(function (sub) {
  for (let n = 0; n < 30; n += 1) {
    pool.push({ id: sub + "-" + n, subcategory: sub, difficulty: (n % 5) + 1 });
  }
});
const counts = {};
const used = [];
for (let n = 0; n < 100; n += 1) {
  const picked = Harbor.selectStandalone({
    ability: 0,
    counts: counts,
    answered: n,
    usedIds: used,
    questions: pool,
    rng: function () { return 0; }
  });
  assert(picked, "selector ran out early");
  if (!picked) break;
  used.push(picked.id);
  counts[picked.subcategory] = (counts[picked.subcategory] || 0) + 1;
}
Object.keys(Harbor.WEIGHTS).forEach(function (sub) {
  const target = Harbor.WEIGHTS[sub];
  assert(Math.abs((counts[sub] || 0) - target) <= 2, sub + " mix " + counts[sub] + " vs " + target);
});

const mixPool = [];
for (let i = 0; i < 40; i += 1) mixPool.push({ id: "easy-" + i, difficulty: i % 2 === 0 ? 1 : 2 });
for (let i = 0; i < 200; i += 1) mixPool.push({ id: "hard-" + i, difficulty: (i % 3) + 3 });
const mixed = Harbor.composePracticeOrder(mixPool, 20, [], []);
assert(mixed.items.length === 20, "practice mix length");
assert(mixed.fresh === true, "practice mix is unseen");
const mixedEasy = mixed.items.filter(function (item) { return item.difficulty <= 2; }).length;
assert(mixedEasy === 2, "practice mix keeps about one easier item in ten, got " + mixedEasy);
const onlyHard = Harbor.composePracticeOrder(mixPool.filter(function (item) { return item.difficulty >= 3; }), 10, [], []);
assert(onlyHard.items.length === 10 && onlyHard.items.every(function (item) { return item.difficulty >= 3; }), "practice mix fills from what the filter has");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const manifest = JSON.parse(await fs.readFile(path.join(root, "data/manifest.json"), "utf8"));
const items = [];
for (const relative of manifest.questions) {
  const data = JSON.parse(await fs.readFile(path.join(root, relative), "utf8"));
  data.forEach(function (item) { items.push(item); });
}
for (const relative of manifest.cases) {
  const data = JSON.parse(await fs.readFile(path.join(root, relative), "utf8"));
  data.items.forEach(function (item) { items.push(item); });
}
items.forEach(function (item) {
  const full = Harbor.scoreItem(item, perfect(item));
  assert(full.possible > 0 && full.earned === full.possible, item.id + " perfect score " + JSON.stringify(full));
  const none = Harbor.scoreItem(item, empty(item));
  assert(none.earned === 0, item.id + " empty score should be 0, got " + none.earned);
  if (item.type === "ordered-response") {
    const swapped = item.correct.slice();
    const first = swapped[0];
    swapped[0] = swapped[1];
    swapped[1] = first;
    const partial = Harbor.scoreItem(item, { order: swapped });
    assert(partial.earned === item.correct.length - 2, item.id + " ordered partial credit " + partial.earned);
  }
});

if (failures) {
  console.error(failures + " self-check failure(s).");
  process.exit(1);
}
console.log("Scoring and adaptive-exam self-check passed for " + items.length + " items.");
console.log("Sample stops:", JSON.stringify({ strong: strong, weak: { answered: weak.answered, reason: weak.reason, ability: Number(weak.ability.toFixed(2)) } }));
