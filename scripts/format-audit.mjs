import fs from "node:fs/promises";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const manifest = JSON.parse(await fs.readFile(path.join(root, "data/manifest.json"), "utf8"));

const STEPS = [
  "recognize-cues",
  "analyze-cues",
  "prioritize-hypotheses",
  "generate-solutions",
  "take-action",
  "evaluate-outcomes"
];
const SUBS = {
  "management-of-care": "safe-effective-care",
  "safety-infection": "safe-effective-care",
  "health-promotion": "health-promotion",
  psychosocial: "psychosocial",
  "basic-care": "physiological",
  pharmacology: "physiological",
  "reduction-of-risk": "physiological",
  "physiological-adaptation": "physiological"
};
const LAB = /(\d[\d,]*(?:\.\d+)?)\s*(mEq\/L|mg\/dL|g\/dL|mcg\/mL|ng\/mL|mmol\/L|pg\/mL|mIU\/L|mOsm\/kg)/i;
const VITAL = /\b(blood pressure|pulse|heart rate|respiratory rate|oxygen saturation|spO2)\b/i;

const findings = [];
function flag(check, id, detail) {
  findings.push({ check, id, detail });
}

const questions = [];
for (const rel of manifest.questions || []) {
  const data = JSON.parse(await fs.readFile(path.join(root, rel), "utf8"));
  data.forEach(function (item) { questions.push(item); });
}
const caseItems = [];
for (const rel of manifest.cases || []) {
  const data = JSON.parse(await fs.readFile(path.join(root, rel), "utf8"));
  const tabs = data.tabs || [];
  if (!Array.isArray(data.items) || data.items.length !== 6) {
    flag("case-steps", data.id, "does not have 6 items");
  }
  (data.items || []).forEach(function (item, index) {
    caseItems.push(item);
    if (item.step !== STEPS[index]) flag("case-steps", item.id, "step " + item.step + " is not " + STEPS[index]);
  });
  const blob = JSON.stringify(tabs);
  if (LAB.test(blob) && !/reference/i.test(blob)) {
    flag("lab-range", data.id, "a case tab has a lab number and no reference wording");
  }
}

const all = questions.concat(caseItems);
all.forEach(function (item) {
  const stem = item.stem || "";
  if (SUBS[item.subcategory] && item.category !== SUBS[item.subcategory]) {
    flag("category", item.id, item.subcategory + " stored as " + item.category);
  }
  if (item.type === "bowtie") {
    const a = (item.actions || []).length;
    const c = (item.conditions || []).length;
    const p = (item.parameters || []).length;
    if (a !== 5 || c !== 4 || p !== 5) flag("bowtie-shape", item.id, a + "/" + c + "/" + p);
  }
  if (item.type === "sata") {
    const n = (item.correct || []).length;
    const opts = (item.options || []).length;
    if (n < 1 || n >= opts) flag("sata-key", item.id, n + " of " + opts);
    if (item.selectCount) {
      if (!new RegExp("\\b" + item.selectCount + "\\b|two|three|four", "i").test(stem)) {
        flag("select-n", item.id, "stem does not name how many to choose");
      }
    } else if (!/select all that apply/i.test(stem)) {
      flag("sata-phrase", item.id, "stem does not say select all that apply");
    }
  }
  if (item.type === "numeric-entry") {
    if (!/round/i.test(stem)) flag("calculation", item.id, "stem does not say to round");
    const whole = Number.isInteger(item.answer);
    if (whole && !/whole number/i.test(stem)) flag("calculation", item.id, "whole-number answer without that wording");
    if (!whole && !/decimal/i.test(stem)) flag("calculation", item.id, "decimal answer without decimal wording");
  }
  if (item.type === "highlight-text" || item.type === "highlight-table") {
    const bits = item.type === "highlight-text"
      ? (item.segments || [])
      : (item.rows || []).flatMap(function (row) { return row.cells || []; });
    const selectable = bits.filter(function (bit) { return bit.selectable; });
    const plain = bits.filter(function (bit) { return bit.text && !bit.selectable; });
    if (!selectable.length) flag("highlight", item.id, "nothing is selectable");
    if (!plain.length) flag("highlight", item.id, "every fragment is selectable, so the contrast is missing");
  }
  const optionText = (item.options || []).map(function (opt) { return opt.text || ""; }).join(" ");
  if (/all of the above|none of the above/i.test(optionText)) flag("acceptability", item.id, "all or none of the above");
  if (/\bnot\b[^.?]{0,40}\bnot\b/i.test(optionText)) flag("acceptability", item.id, "possible double negative in an option");
  if (/\bfits\b/i.test(stem)) flag("acceptability", item.id, "stem uses fits");
  if (!/\bnurse\b|\bRN\b/i.test(stem)) flag("nurse-actor", item.id, stem.slice(0, 80));
  const visible = [stem];
  if (item.exhibit) visible.push(JSON.stringify(item.exhibit));
  (item.rows || []).forEach(function (row) {
    visible.push(row.text || "");
    (row.cells || []).forEach(function (cell) { visible.push(cell.text || ""); });
  });
  (item.segments || []).forEach(function (seg) { visible.push(seg.text || ""); });
  const joined = visible.join(" ");
  if (LAB.test(joined) && !/reference/i.test(joined) && !VITAL.test(joined)) {
    flag("lab-range", item.id, joined.replace(/\s+/g, " ").slice(0, 140));
  }
});

const by = {};
findings.forEach(function (row) { by[row.check] = (by[row.check] || 0) + 1; });
console.log("Items checked: " + all.length + " (" + questions.length + " standalone, " + caseItems.length + " case items)");
console.log("Findings: " + findings.length);
Object.keys(by).sort().forEach(function (key) { console.log("  " + key + ": " + by[key]); });
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ checked: all.length, counts: by, findings: findings }));
}
