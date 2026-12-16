import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("../js/rhythm.js");
const RHYTHM_PATTERNS = globalThis.Harbor.RHYTHM_PATTERNS;

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const errors = [];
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
const SPECIALTIES = [
  "med-surg",
  "critical-care",
  "peds",
  "maternity",
  "psych",
  "community",
  "fundamentals"
];
const TYPES = [
  "multiple-choice",
  "sata",
  "matrix-mc",
  "matrix-mr",
  "bowtie",
  "dropdown-cloze",
  "dropdown-table",
  "dropdown-rationale",
  "drag-cloze",
  "highlight-text",
  "highlight-table",
  "ordered-response",
  "numeric-entry",
  "rhythm-strip"
];
const SOURCE_HOSTS = [
  "ncsbn.org",
  "nclex.com",
  "cdc.gov",
  "fda.gov",
  "dailymed.nlm.nih.gov",
  "accessdata.fda.gov",
  "uspreventiveservicestaskforce.org",
  "heart.org",
  "stroke.org",
  "cms.gov",
  "nih.gov",
  "medlineplus.gov",
  "ncbi.nlm.nih.gov",
  "openstax.org",
  "who.int",
  "ahrq.gov"
];
const BANNED = [/uworld/i, /archer review/i, /saunders/i, /\bATI\b/, /kaplan/i, /bootcamp/i, /ncsbn test plan/i];

function fail(message) {
  errors.push(message);
}

function walk(value, where, skipBanned) {
  if (typeof value === "string") {
    if (value.trim() === "") fail(where + " is empty");
    if (/\b(TODO|TBD|lorem ipsum)\b/i.test(value)) fail(where + " has a placeholder");
    if (!skipBanned) {
      BANNED.forEach(function (pattern) {
        if (pattern.test(value)) fail(where + " contains blocked wording");
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach(function (item, index) { walk(item, where + "[" + index + "]", skipBanned); });
    return;
  }
  if (value && typeof value === "object") {
    Object.keys(value).forEach(function (key) {
      walk(value[key], where + "." + key, skipBanned || key === "sources");
    });
  }
}

function uniqueIds(list, label) {
  const seen = new Set();
  list.forEach(function (id) {
    if (seen.has(id)) fail("Duplicate id " + id + " in " + label);
    seen.add(id);
  });
}

function sourceHostOk(urlString) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch (err) {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  return SOURCE_HOSTS.some(function (allowed) {
    return host === allowed || host.endsWith("." + allowed);
  });
}

function validateSources(list, where, required) {
  if (list == null) {
    if (required) fail(where + " needs sources");
    return;
  }
  if (!Array.isArray(list) || list.length < 1) {
    fail(where + " sources must be a non-empty array");
    return;
  }
  list.forEach(function (source, index) {
    if (!source || typeof source.label !== "string" || source.label.trim().length < 3) {
      fail(where + " source " + index + " needs a label");
    }
    const hasUrl = !!(source && typeof source.url === "string" && sourceHostOk(source.url));
    const hasIsbn = !!(source && typeof source.isbn === "string" && /^978-\d{10}$/.test(source.isbn));
    if (source && source.url != null && !hasUrl) {
      fail(where + " source " + index + " needs an https URL on an allowed host");
    }
    if (!hasUrl && !hasIsbn) {
      fail(where + " source " + index + " needs an https URL on an allowed host or a print ISBN");
    }
  });
}

function wordCount(text) {
  return String(text || "").trim().split(/\s+/).filter(Boolean).length;
}

function optionShape(option, where) {
  if (!option || typeof option !== "object") {
    fail(where + " is missing an option object");
    return;
  }
  if (!option.id || !/^[a-z0-9-]{1,40}$/.test(option.id)) fail(where + " has a bad option id");
  if (typeof option.text !== "string" || option.text.trim().length < 2) fail(where + " text is too short");
  if (typeof option.rationale !== "string" || option.rationale.trim().length < 15) fail(where + " rationale is too short");
}

function idsOf(options) {
  return (options || []).map(function (option) { return option.id; });
}

function expectIds(correct, options, where) {
  const known = new Set(idsOf(options));
  const list = Array.isArray(correct) ? correct : [correct];
  list.forEach(function (id) {
    if (!known.has(id)) fail(where + " correct id " + id + " is not an option");
  });
  if (new Set(list).size !== list.length) fail(where + " repeats a correct id");
}

function validateItem(item, where) {
  if (!item || typeof item !== "object") {
    fail(where + " is not an object");
    return;
  }
  walk(item, where);
  if (!item.id || !/^[a-z0-9-]{3,80}$/.test(item.id)) fail(where + " has a bad id");
  if (!TYPES.includes(item.type)) fail(where + " has type " + item.type);
  if (!SUBS[item.subcategory]) fail(where + " has subcategory " + item.subcategory);
  else if (item.category !== SUBS[item.subcategory]) fail(where + " category does not match subcategory");
  if (!Number.isInteger(item.difficulty) || item.difficulty < 1 || item.difficulty > 5) {
    fail(where + " difficulty must be an integer 1-5");
  }
  if (typeof item.stem !== "string" || item.stem.trim().length < 40) fail(where + " stem is too short");
  if (typeof item.rationale !== "string" || item.rationale.trim().length < 40) fail(where + " overall rationale is too short");
  if (item.tags) {
    if (!Array.isArray(item.tags)) fail(where + " tags must be an array");
    else item.tags.forEach(function (tag) {
      if (!/^[a-z0-9-]+$/.test(tag)) fail(where + " has a bad tag " + tag);
    });
  }
  if (item.specialty != null && item.specialty !== "" && !SPECIALTIES.includes(item.specialty)) {
    fail(where + " has specialty " + item.specialty);
  }
  validateSources(item.sources, where, false);
  if (item.exhibit) {
    if (!item.exhibit.title) fail(where + " exhibit needs a title");
    if (item.exhibit.columns) {
      if (!Array.isArray(item.exhibit.rows)) fail(where + " exhibit rows missing");
      else item.exhibit.rows.forEach(function (row, index) {
        if (!Array.isArray(row) || row.length !== item.exhibit.columns.length) {
          fail(where + " exhibit row " + index + " does not match the columns");
        }
      });
    }
    if (item.exhibit.strip) {
      const strip = item.exhibit.strip;
      if (strip.kind !== "ecg" && strip.kind !== "fhr") fail(where + " exhibit strip kind is unknown");
      const drawn = globalThis.Harbor.stripTrace(strip);
      if (!drawn) fail(where + " exhibit strip could not be drawn");
      else if (!drawn.alt || /fibrillation|flutter|deceler|tachycard|bradycard|asystole|block|category|sinus|premature|ventricular/i.test(drawn.alt)) {
        fail(where + " exhibit alt text gives away the pattern");
      }
    }
  }
  if (item.type === "multiple-choice") {
    if (!Array.isArray(item.options) || item.options.length < 4) fail(where + " needs at least 4 options");
    (item.options || []).forEach(function (option, index) { optionShape(option, where + " option " + index); });
    uniqueIds(idsOf(item.options), where);
    if (typeof item.correct !== "string") fail(where + " correct must be one id");
    else expectIds(item.correct, item.options, where);
    if ((item.options || []).filter(function (option) { return option.id !== item.correct; }).length < 1) {
      fail(where + " needs a wrong option");
    }
  }
  if (item.type === "sata") {
    if (!Array.isArray(item.options) || item.options.length < 4) fail(where + " needs at least 4 options");
    (item.options || []).forEach(function (option, index) { optionShape(option, where + " option " + index); });
    uniqueIds(idsOf(item.options), where);
    if (!Array.isArray(item.correct) || item.correct.length < 1) fail(where + " needs correct options");
    expectIds(item.correct, item.options, where);
    if (item.correct && item.options && item.correct.length >= item.options.length) fail(where + " SATA cannot mark every option correct");
    if (item.selectCount != null) {
      if (!Number.isInteger(item.selectCount) || item.selectCount < 1 || item.selectCount >= item.options.length) {
        fail(where + " selectCount must be a whole number below the option count");
      } else if (!item.correct || item.correct.length !== item.selectCount) {
        fail(where + " selectCount must match the number of correct options");
      }
    }
  }
  if (item.type === "matrix-mc" || item.type === "matrix-mr") {
    if (!Array.isArray(item.columns) || item.columns.length < 2) fail(where + " needs at least 2 columns");
    if (!Array.isArray(item.rows) || item.rows.length < 2) fail(where + " needs at least 2 rows");
    (item.columns || []).forEach(function (column, index) {
      if (!column.id || !column.text) fail(where + " column " + index + " is incomplete");
    });
    (item.rows || []).forEach(function (row, index) {
      if (!row.id || !row.text) fail(where + " row " + index + " is incomplete");
      if (typeof row.rationale !== "string" || row.rationale.trim().length < 15) fail(where + " row " + index + " rationale is too short");
    });
    uniqueIds(idsOf(item.columns), where + " columns");
    uniqueIds((item.rows || []).map(function (row) { return row.id; }), where + " rows");
    const columnIds = new Set(idsOf(item.columns));
    (item.rows || []).forEach(function (row) {
      const correct = item.correct && item.correct[row.id];
      if (item.type === "matrix-mc") {
        if (typeof correct !== "string" || !columnIds.has(correct)) fail(where + " row " + row.id + " correct column is invalid");
      } else {
        if (!Array.isArray(correct) || correct.length < 1) fail(where + " row " + row.id + " needs correct columns");
        else correct.forEach(function (id) {
          if (!columnIds.has(id)) fail(where + " row " + row.id + " has unknown column " + id);
        });
      }
    });
    if (item.type === "matrix-mr") {
      const multi = (item.rows || []).some(function (row) { return item.correct[row.id] && item.correct[row.id].length >= 2; });
      if (!multi) fail(where + " matrix multiple response needs a row with more than one correct column");
    }
  }
  if (item.type === "bowtie") {
    ["actions", "conditions", "parameters"].forEach(function (key) {
      if (!Array.isArray(item[key])) fail(where + " missing " + key);
      (item[key] || []).forEach(function (option, index) { optionShape(option, where + " " + key + " " + index); });
      uniqueIds(idsOf(item[key]), where + " " + key);
    });
    if ((item.actions || []).length < 4 || (item.conditions || []).length < 3 || (item.parameters || []).length < 4) {
      fail(where + " bowtie lists are too short");
    }
    if (!item.correct) fail(where + " missing correct bowtie");
    else {
      expectIds(item.correct.actions, item.actions, where + " actions");
      expectIds(item.correct.condition, item.conditions, where + " condition");
      expectIds(item.correct.parameters, item.parameters, where + " parameters");
      if (!item.correct.actions || item.correct.actions.length !== 2) fail(where + " needs exactly 2 correct actions");
      if (typeof item.correct.condition !== "string") fail(where + " needs one correct condition");
      if (!item.correct.parameters || item.correct.parameters.length !== 2) fail(where + " needs exactly 2 correct parameters");
    }
  }
  if (item.type === "dropdown-table") {
    if (!Array.isArray(item.columns) || item.columns.length < 2) fail(where + " needs at least 2 columns");
    if (!Array.isArray(item.rows) || item.rows.length < 2) fail(where + " needs at least 2 rows");
    const blanks = [];
    (item.rows || []).forEach(function (row, index) {
      if (!row.cells || row.cells.length !== item.columns.length) fail(where + " row " + index + " cell count mismatch");
      (row.cells || []).forEach(function (cell) {
        if (cell.id) {
          if (!Array.isArray(cell.options) || cell.options.length < 3) fail(where + " drop-down " + cell.id + " needs at least 3 choices");
          (cell.options || []).forEach(function (option, optionIndex) {
            optionShape(option, where + " drop-down " + cell.id + " option " + optionIndex);
          });
          uniqueIds(idsOf(cell.options), where + " " + cell.id);
          blanks.push(cell);
        } else if (typeof cell.text !== "string") fail(where + " table cell needs text");
      });
    });
    if (blanks.length < 2) fail(where + " needs at least 2 drop-downs");
    uniqueIds(blanks.map(function (cell) { return cell.id; }), where + " drop-downs");
    blanks.forEach(function (cell) {
      if (!item.correct || !cell.options.some(function (option) { return option.id === item.correct[cell.id]; })) {
        fail(where + " drop-down " + cell.id + " correct choice is missing");
      }
    });
  }
  if (item.type === "dropdown-rationale") {
    if (!Array.isArray(item.pairs) || item.pairs.length < 1) fail(where + " needs at least one rationale pair");
    const ids = [];
    (item.pairs || []).forEach(function (pair, index) {
      if (!pair.actionId || !pair.reasonId || pair.actionId === pair.reasonId) fail(where + " pair " + index + " needs two blank ids");
      ["actions", "reasons"].forEach(function (key) {
        if (!Array.isArray(pair[key]) || pair[key].length < 3) fail(where + " pair " + index + " " + key + " needs at least 3 choices");
        (pair[key] || []).forEach(function (option, optionIndex) {
          optionShape(option, where + " pair " + index + " " + key + " " + optionIndex);
        });
        uniqueIds(idsOf(pair[key]), where + " pair " + index + " " + key);
      });
      ids.push(pair.actionId, pair.reasonId);
      const actionOk = pair.actions && pair.actions.some(function (option) { return option.id === (item.correct && item.correct[pair.actionId]); });
      const reasonOk = pair.reasons && pair.reasons.some(function (option) { return option.id === (item.correct && item.correct[pair.reasonId]); });
      if (!actionOk || !reasonOk) fail(where + " pair " + index + " correct choices are missing");
    });
    uniqueIds(ids, where + " rationale blanks");
  }
  if (item.type === "dropdown-cloze" || item.type === "drag-cloze") {
    const parts = item.parts || item.sentence;
    if (!Array.isArray(parts)) fail(where + " needs sentence parts");
    const blanks = (parts || []).filter(function (part) { return part.kind === "blank"; });
    if (blanks.length < 2) fail(where + " needs at least 2 blanks");
    if (item.type === "dropdown-cloze") {
      blanks.forEach(function (blank) {
        if (!blank.id || !Array.isArray(blank.options) || blank.options.length < 3) fail(where + " blank " + blank.id + " needs at least 3 choices");
        (blank.options || []).forEach(function (option, index) { optionShape(option, where + " blank " + blank.id + " option " + index); });
        uniqueIds(idsOf(blank.options), where + " " + blank.id);
        if (!item.correct || !blank.options.some(function (option) { return option.id === item.correct[blank.id]; })) {
          fail(where + " blank " + blank.id + " correct choice is missing");
        }
      });
    } else {
      if (!Array.isArray(item.options) || item.options.length < blanks.length + 1) fail(where + " needs distractor phrases");
      (item.options || []).forEach(function (option, index) { optionShape(option, where + " phrase " + index); });
      uniqueIds(idsOf(item.options), where);
      const used = [];
      blanks.forEach(function (blank) {
        if (!blank.id) fail(where + " blank is missing an id");
        const correct = item.correct && item.correct[blank.id];
        if (!correct || !item.options.some(function (option) { return option.id === correct; })) {
          fail(where + " blank " + blank.id + " correct phrase is missing");
        }
        used.push(correct);
      });
      if (new Set(used).size !== used.length) fail(where + " uses the same phrase in two blanks");
    }
  }
  if (item.type === "highlight-text") {
    if (!Array.isArray(item.segments) || !item.segments.length) fail(where + " needs segments");
    const selectable = (item.segments || []).filter(function (segment) { return segment.selectable; });
    selectable.forEach(function (segment, index) {
      if (!segment.id || typeof segment.text !== "string") fail(where + " selectable segment " + index + " is incomplete");
      if (typeof segment.rationale !== "string" || segment.rationale.trim().length < 15) fail(where + " segment rationale is too short");
    });
    uniqueIds(selectable.map(function (segment) { return segment.id; }), where);
    if (!Array.isArray(item.correct) || item.correct.length < 1) fail(where + " needs highlighted answers");
    const selectableIds = new Set(selectable.map(function (segment) { return segment.id; }));
    (item.correct || []).forEach(function (id) {
      if (!selectableIds.has(id)) fail(where + " highlight " + id + " is not selectable");
    });
    if (selectable.length <= (item.correct || []).length) fail(where + " needs a selectable distractor");
  }
  if (item.type === "highlight-table") {
    if (!Array.isArray(item.columns) || !item.columns.length) fail(where + " needs columns");
    if (!Array.isArray(item.rows) || !item.rows.length) fail(where + " needs rows");
    const cells = [];
    (item.rows || []).forEach(function (row, rowIndex) {
      if (!row.cells || row.cells.length !== item.columns.length) fail(where + " row " + rowIndex + " cell count mismatch");
      (row.cells || []).forEach(function (cell) {
        if (cell.selectable) {
          if (!cell.id || typeof cell.rationale !== "string" || cell.rationale.trim().length < 15) {
            fail(where + " selectable cell is incomplete");
          }
          cells.push(cell);
        }
      });
    });
    uniqueIds(cells.map(function (cell) { return cell.id; }), where);
    const known = new Set(cells.map(function (cell) { return cell.id; }));
    if (!Array.isArray(item.correct) || !item.correct.length) fail(where + " needs highlighted cells");
    (item.correct || []).forEach(function (id) {
      if (!known.has(id)) fail(where + " highlight " + id + " is not a selectable cell");
    });
    if (cells.length <= item.correct.length) fail(where + " needs a selectable distractor cell");
  }
  if (item.type === "numeric-entry") {
    if (typeof item.answer !== "number" || !Number.isFinite(item.answer)) fail(where + " numeric answer must be a finite number");
    if (typeof item.tolerance !== "number" || !Number.isFinite(item.tolerance) || item.tolerance < 0) {
      fail(where + " numeric tolerance must be a number of zero or more");
    }
    if (typeof item.unit !== "string" || item.unit.trim().length < 1) fail(where + " numeric item needs a unit");
    if (typeof item.rounding !== "string" || item.rounding.trim().length < 8) fail(where + " numeric item needs a rounding rule");
    if (!/round/i.test(item.stem || "")) fail(where + " must state the rounding rule in the stem");
    if (typeof item.work !== "string" || item.work.trim().length < 20) fail(where + " needs a worked solution");
  }
  if (item.type === "rhythm-strip") {
    if (item.mode !== "multiple-choice" && item.mode !== "sata") fail(where + " rhythm mode must be multiple-choice or sata");
    if (!item.rhythm || !RHYTHM_PATTERNS[item.rhythm.pattern]) fail(where + " rhythm pattern is missing or unknown");
    else if (item.rhythm.rate != null && globalThis.Harbor.rhythmTrace(item.rhythm) == null) {
      fail(where + " rhythm rate is outside the pattern");
    }
    const asChoice = item.mode === "sata" ? "sata" : "multiple-choice";
    if (asChoice === "multiple-choice") {
      if (!Array.isArray(item.options) || item.options.length < 4) fail(where + " needs at least 4 options");
      (item.options || []).forEach(function (option, index) { optionShape(option, where + " option " + index); });
      uniqueIds(idsOf(item.options), where);
      if (typeof item.correct !== "string") fail(where + " correct must be one id");
      else expectIds(item.correct, item.options, where);
    } else {
      if (!Array.isArray(item.options) || item.options.length < 4) fail(where + " needs at least 4 options");
      (item.options || []).forEach(function (option, index) { optionShape(option, where + " option " + index); });
      uniqueIds(idsOf(item.options), where);
      if (!Array.isArray(item.correct) || item.correct.length < 1) fail(where + " needs correct options");
      expectIds(item.correct, item.options, where);
      if (item.correct && item.options && item.correct.length >= item.options.length) fail(where + " SATA cannot mark every option correct");
    }
  }
  if (item.type === "ordered-response") {
    if (!Array.isArray(item.options) || item.options.length < 4) fail(where + " needs at least 4 steps");
    (item.options || []).forEach(function (option, index) { optionShape(option, where + " step " + index); });
    uniqueIds(idsOf(item.options), where);
    if (!Array.isArray(item.correct)) fail(where + " needs an order");
    else {
      expectIds(item.correct, item.options, where);
      if (item.correct.length !== item.options.length) fail(where + " order must include every step once");
    }
  }
  const texts = [];
  (item.options || []).forEach(function (option) { if (option.text) texts.push(option.text.trim()); });
  if (new Set(texts).size !== texts.length) fail(where + " repeats option text");
}

async function readJson(relative) {
  const file = path.join(root, relative);
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (err) {
    fail(relative + " is not valid JSON (" + err.message + ")");
    return null;
  }
}

async function listJson(dir) {
  const full = path.join(root, dir);
  const names = await fs.readdir(full);
  return names.filter(function (name) { return name.endsWith(".json"); }).sort();
}

const manifest = await readJson("data/manifest.json");
if (!manifest) {
  console.error(errors.join("\n"));
  process.exit(1);
}

for (const group of ["questions", "cases", "flashcards"]) {
  const dir = group === "questions" ? "data/questions" : group === "cases" ? "data/cases" : "data/flashcards";
  const files = await listJson(dir);
  const listed = (manifest[group] || []).map(function (item) { return path.basename(item); }).sort();
  if (JSON.stringify(files) !== JSON.stringify(listed)) {
    fail("Manifest " + group + " does not match files in " + dir);
  }
}

const questions = [];
for (const relative of manifest.questions || []) {
  const data = await readJson(relative);
  if (!Array.isArray(data)) {
    fail(relative + " must be an array");
    continue;
  }
  data.forEach(function (item, index) {
    validateItem(item, relative + " [" + index + "]");
    if (item) questions.push(item);
  });
}

const caseItems = [];
const cases = [];
for (const relative of manifest.cases || []) {
  const data = await readJson(relative);
  if (!data) continue;
  cases.push(data);
  walk(data, relative);
  if (!data.id || !/^[a-z0-9-]{3,80}$/.test(data.id)) fail(relative + " has a bad case id");
  if (data.specialty != null && data.specialty !== "" && !SPECIALTIES.includes(data.specialty)) {
    fail(relative + " has specialty " + data.specialty);
  }
  if (!data.title || !Array.isArray(data.tabs) || data.tabs.length < 2) fail(relative + " needs a title and at least 2 tabs");
  const tabIds = new Set();
  (data.tabs || []).forEach(function (tab, index) {
    if (!tab.id || !tab.title) fail(relative + " tab " + index + " is incomplete");
    if (tabIds.has(tab.id)) fail(relative + " repeats tab " + tab.id);
    tabIds.add(tab.id);
    if (!tab.body && !(tab.columns && tab.rows)) fail(relative + " tab " + tab.id + " has no content");
  });
  if (!Array.isArray(data.items) || data.items.length !== 6) fail(relative + " must have exactly 6 items");
  (data.items || []).forEach(function (item, index) {
    validateItem(item, relative + " item " + index);
    if (item) caseItems.push(item);
    if (!item || item.step !== STEPS[index]) fail(relative + " item " + index + " must use step " + STEPS[index]);
    if (item && item.update && item.update.tabs) {
      item.update.tabs.forEach(function (tab) {
        if (!tab.id || !tab.title) fail(relative + " update tab is incomplete");
      });
    }
  });
}

const cards = [];
for (const relative of manifest.flashcards || []) {
  const data = await readJson(relative);
  if (!Array.isArray(data)) {
    fail(relative + " must be an array");
    continue;
  }
  data.forEach(function (card, index) {
    const where = relative + " [" + index + "]";
    walk(card, where);
    if (!card.id || !/^[a-z0-9-]{3,80}$/.test(card.id)) fail(where + " has a bad id");
    if (!["meds", "labs", "priority"].includes(card.deck)) fail(where + " has a bad deck");
    if (!card.title || card.title.trim().length < 3) fail(where + " needs a title");
    if (!Array.isArray(card.lines) || card.lines.length < 2) fail(where + " needs at least 2 lines");
    (card.lines || []).forEach(function (line, lineIndex) {
      if (!line.label || !line.text || line.text.trim().length < 10) fail(where + " line " + lineIndex + " is too short");
    });
    if (card.deck === "meds") {
      const labels = (card.lines || []).map(function (line) { return line.label.toLowerCase(); }).join(" ");
      if (!/class/.test(labels) || !/use/.test(labels)) fail(where + " medication card needs class and use lines");
    }
    if (card.deck === "labs") {
      const labels = (card.lines || []).map(function (line) { return line.label.toLowerCase(); }).join(" ");
      if (!/range|reference/.test(labels)) fail(where + " lab card needs a reference range line");
    }
    validateSources(card.sources, where, false);
    cards.push(card);
  });
}

const noteFiles = await listJson("data/notes");
const listedNotes = (manifest.notes || []).map(function (item) { return path.basename(item); }).sort();
if (JSON.stringify(noteFiles) !== JSON.stringify(listedNotes)) {
  fail("Manifest notes does not match files in data/notes");
}
const notes = [];
for (const relative of manifest.notes || []) {
  const data = await readJson(relative);
  if (!Array.isArray(data)) {
    fail(relative + " must be an array of notes");
    continue;
  }
  data.forEach(function (note, index) {
    const where = relative + " [" + index + "]";
    walk(note, where);
    if (!note.id || !/^[a-z0-9-]{3,80}$/.test(note.id)) fail(where + " has a bad id");
    if (!note.title || note.title.trim().length < 8) fail(where + " needs a title");
    if (!SUBS[note.subcategory]) fail(where + " has subcategory " + note.subcategory);
    if (!Array.isArray(note.topics) || note.topics.length < 1) fail(where + " needs topics");
    (note.topics || []).forEach(function (topic) {
      if (!/^[a-z0-9-]+$/.test(topic)) fail(where + " has a bad topic " + topic);
    });
    if (!Array.isArray(note.paragraphs) || note.paragraphs.length < 2) fail(where + " needs paragraphs");
    const count = wordCount((note.paragraphs || []).join(" "));
    if (count < 300 || count > 600) fail(where + " must be 300 to 600 words, got " + count);
    if (!Array.isArray(note.practice) || note.practice.length < 1) fail(where + " needs a practice link");
    (note.practice || []).forEach(function (link, linkIndex) {
      if (!link.label || typeof link.href !== "string" || !/^practice\.html\?/.test(link.href)) {
        fail(where + " practice link " + linkIndex + " must point at practice.html");
      }
    });
    validateSources(note.sources, where, true);
    notes.push(note);
  });
}
uniqueIds(notes.map(function (note) { return note.id; }), "notes");

const allItemIds = questions.map(function (item) { return item.id; }).concat(caseItems.map(function (item) { return item.id; }), cards.map(function (card) { return card.id; }), notes.map(function (note) { return note.id; }));
uniqueIds(allItemIds, "all content");

function tally(items, key) {
  const counts = {};
  items.forEach(function (item) {
    const value = item[key];
    counts[value] = (counts[value] || 0) + 1;
  });
  return counts;
}

const bySub = tally(questions, "subcategory");
const byType = tally(questions, "type");
const byDiff = tally(questions, "difficulty");
const bySpec = tally(questions.filter(function (item) { return item.specialty; }), "specialty");
const caseTypes = tally(caseItems, "type");
const caseSpec = tally(cases, "specialty");
const decks = tally(cards, "deck");

const cheatFiles = manifest.cheatsheet || ["data/cheatsheet.json"];
for (const relative of cheatFiles) {
  const sheet = await readJson(relative);
  if (!sheet) continue;
  walk(sheet, relative);
  if (!Array.isArray(sheet.sections) || sheet.sections.length < 1) {
    fail(relative + " needs sections");
    continue;
  }
  const sectionIds = new Set();
  sheet.sections.forEach(function (section, index) {
    const where = relative + " section " + index;
    if (!section || !section.id || !section.title) fail(where + " needs an id and title");
    if (section && sectionIds.has(section.id)) fail(where + " repeats id " + section.id);
    if (section) sectionIds.add(section.id);
    if (!section || !Array.isArray(section.entries) || section.entries.length < 1) {
      fail(where + " needs entries");
      return;
    }
    section.entries.forEach(function (entry, entryIndex) {
      const entryWhere = where + " entry " + entryIndex;
      ["topic", "label", "value"].forEach(function (key) {
        if (!entry || typeof entry[key] !== "string" || entry[key].trim().length < 1) {
          fail(entryWhere + " needs " + key);
        }
      });
    });
  });
}

if (errors.length) {
  console.error("Validation failed with " + errors.length + " error(s):");
  errors.forEach(function (error) { console.error("- " + error); });
  process.exit(1);
}

function printCounts(title, counts) {
  console.log(title);
  Object.keys(counts).sort().forEach(function (key) {
    console.log("  " + key + ": " + counts[key]);
  });
}

console.log("Harborlight content check passed.");
console.log("Standalone questions: " + questions.length);
console.log("Unfolding cases: " + cases.length + " (" + caseItems.length + " items)");
console.log("Flashcards: " + cards.length);
console.log("Study notes: " + notes.length);
printCounts("Standalone by subcategory:", bySub);
printCounts("Standalone by type:", byType);
printCounts("Standalone by difficulty:", byDiff);
printCounts("Standalone by specialty:", bySpec);
console.log("Standalone without a specialty: " + questions.filter(function (item) { return !item.specialty; }).length);
printCounts("Cases by specialty:", caseSpec);
printCounts("Case items by type:", caseTypes);
printCounts("Flashcards by deck:", decks);
const medTitles = cards.filter(function (card) { return card.deck === "meds"; }).length;
console.log("Medication flashcards: " + medTitles);
