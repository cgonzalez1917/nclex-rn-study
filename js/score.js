(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  function sameSet(left, right) {
    if (!left || !right || left.length !== right.length) return false;
    const look = new Set(right);
    return left.every(function (id) { return look.has(id); });
  }

  function scorePlusMinus(selected, correctIds) {
    const correct = new Set(correctIds || []);
    const chosen = new Set(selected || []);
    let raw = 0;
    chosen.forEach(function (id) {
      raw += correct.has(id) ? 1 : -1;
    });
    return {
      earned: Math.max(0, raw),
      possible: correct.size
    };
  }

  function scoreMultipleChoice(item, response) {
    const ok = !!(response && response.choice && response.choice === item.correct);
    return { earned: ok ? 1 : 0, possible: 1 };
  }

  function scoreSelectN(item, response) {
    const correct = new Set(item.correct || []);
    const chosen = new Set((response && response.choices) || []);
    let earned = 0;
    chosen.forEach(function (id) {
      if (correct.has(id)) earned += 1;
    });
    return { earned: earned, possible: (item.correct || []).length };
  }

  function scoreSata(item, response) {
    if (item.selectCount) return scoreSelectN(item, response);
    return scorePlusMinus(response && response.choices, item.correct);
  }

  function scoreMatrixMc(item, response) {
    const rows = (response && response.rows) || {};
    let earned = 0;
    item.rows.forEach(function (row) {
      if (rows[row.id] === item.correct[row.id]) earned += 1;
    });
    return { earned: earned, possible: item.rows.length };
  }

  function scoreMatrixMr(item, response) {
    const rows = (response && response.rows) || {};
    let earned = 0;
    let possible = 0;
    item.rows.forEach(function (row) {
      const part = scorePlusMinus(rows[row.id] || [], item.correct[row.id] || []);
      earned += part.earned;
      possible += part.possible;
    });
    return { earned: earned, possible: possible };
  }

  function tokenHits(selected, correct) {
    const want = new Set(correct || []);
    const seen = new Set();
    let earned = 0;
    (selected || []).forEach(function (id) {
      if (seen.has(id)) return;
      seen.add(id);
      if (want.has(id)) earned += 1;
    });
    return earned;
  }

  function scoreBowtie(item, response) {
    const answer = response || {};
    const earned = tokenHits(answer.actions, item.correct.actions) +
      (answer.condition && answer.condition === item.correct.condition ? 1 : 0) +
      tokenHits(answer.parameters, item.correct.parameters);
    return { earned: earned, possible: 5 };
  }

  function scoreRationale(item, response) {
    const blanks = (response && response.blanks) || {};
    let earned = 0;
    (item.pairs || []).forEach(function (pair) {
      const actionOk = blanks[pair.actionId] === item.correct[pair.actionId];
      const reasonOk = blanks[pair.reasonId] === item.correct[pair.reasonId];
      if (actionOk && reasonOk) earned += 1;
    });
    return { earned: earned, possible: (item.pairs || []).length };
  }

  function scoreCloze(item, response) {
    const blanks = (response && response.blanks) || {};
    const ids = Object.keys(item.correct);
    let earned = 0;
    ids.forEach(function (id) {
      if (blanks[id] === item.correct[id]) earned += 1;
    });
    return { earned: earned, possible: ids.length };
  }

  function scoreHighlight(item, response) {
    return scorePlusMinus(response && response.ids, item.correct);
  }

  function scoreOrdered(item, response) {
    const order = (response && response.order) || [];
    let earned = 0;
    item.correct.forEach(function (id, index) {
      if (order[index] === id) earned += 1;
    });
    return { earned: earned, possible: item.correct.length };
  }

  function parseNumeric(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value !== "string") return NaN;
    const cleaned = value.trim().replace(/,/g, "");
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return NaN;
    return Number(cleaned);
  }

  function scoreNumeric(item, response) {
    const entered = parseNumeric(response && response.value);
    const tolerance = Number(item.tolerance) || 0;
    const ok = Number.isFinite(entered) && Math.abs(entered - Number(item.answer)) <= tolerance + 1e-9;
    return { earned: ok ? 1 : 0, possible: 1 };
  }

  function scoreRhythm(item, response) {
    if (item.mode === "sata") return scoreSata(item, response);
    return scoreMultipleChoice(item, response);
  }

  const SCORERS = {
    "multiple-choice": scoreMultipleChoice,
    sata: scoreSata,
    "matrix-mc": scoreMatrixMc,
    "matrix-mr": scoreMatrixMr,
    bowtie: scoreBowtie,
    "dropdown-cloze": scoreCloze,
    "dropdown-table": scoreCloze,
    "dropdown-rationale": scoreRationale,
    "drag-cloze": scoreCloze,
    "highlight-text": scoreHighlight,
    "highlight-table": scoreHighlight,
    "ordered-response": scoreOrdered,
    "numeric-entry": scoreNumeric,
    "rhythm-strip": scoreRhythm
  };

  function ruleFor(type) {
    if (Harbor.typeInfo) {
      const info = Harbor.typeInfo(type);
      if (info) return info.rule;
    }
    return "";
  }

  function scoreItem(item, response) {
    const scorer = SCORERS[item.type];
    if (!scorer) return { earned: 0, possible: 0, rule: "This item type is not scored." };
    const result = scorer(item, response || {});
    result.rule = ruleFor(item.type);
    return result;
  }

  function responseReady(item, response) {
    const answer = response || {};
    if (item.type === "multiple-choice") return !!answer.choice;
    if (item.type === "sata") {
      if (item.selectCount) return Array.isArray(answer.choices) && answer.choices.length === item.selectCount;
      return Array.isArray(answer.choices) && answer.choices.length > 0;
    }
    if (item.type === "matrix-mc") {
      return item.rows.every(function (row) { return answer.rows && answer.rows[row.id]; });
    }
    if (item.type === "matrix-mr") {
      return item.rows.every(function (row) {
        return answer.rows && Array.isArray(answer.rows[row.id]) && answer.rows[row.id].length > 0;
      });
    }
    if (item.type === "bowtie") {
      return Array.isArray(answer.actions) && answer.actions.length === 2 &&
        !!answer.condition &&
        Array.isArray(answer.parameters) && answer.parameters.length === 2;
    }
    if (item.type === "dropdown-cloze" || item.type === "drag-cloze" || item.type === "dropdown-table") {
      return Object.keys(item.correct).every(function (id) {
        return answer.blanks && answer.blanks[id];
      });
    }
    if (item.type === "dropdown-rationale") {
      return (item.pairs || []).every(function (pair) {
        return answer.blanks && answer.blanks[pair.actionId] && answer.blanks[pair.reasonId];
      });
    }
    if (item.type === "highlight-text" || item.type === "highlight-table") {
      return Array.isArray(answer.ids) && answer.ids.length > 0;
    }
    if (item.type === "ordered-response") return Array.isArray(answer.order) && answer.order.length === item.correct.length;
    if (item.type === "numeric-entry") return Number.isFinite(parseNumeric(answer.value));
    if (item.type === "rhythm-strip") {
      if (item.mode === "sata") return Array.isArray(answer.choices) && answer.choices.length > 0;
      return !!answer.choice;
    }
    return false;
  }

  function readyMessage(item) {
    if (item.type === "bowtie") return "Choose 2 actions, 1 condition, and 2 parameters before checking.";
    if (item.type === "matrix-mc" || item.type === "matrix-mr") return "Answer every row before checking.";
    if (item.type === "dropdown-cloze" || item.type === "drag-cloze") return "Fill every blank before checking.";
    if (item.type === "highlight-text" || item.type === "highlight-table") return "Select at least one finding before checking.";
    if (item.type === "sata" && item.selectCount) return "Select exactly " + item.selectCount + " options before checking.";
    if (item.type === "sata") return "Select at least one option before checking.";
    if (item.type === "dropdown-table") return "Choose an answer in every drop-down before checking.";
    if (item.type === "dropdown-rationale") return "Choose both parts of every pair before checking.";
    if (item.type === "numeric-entry") return "Type a number before checking.";
    if (item.type === "rhythm-strip" && item.mode === "sata") return "Select at least one option before checking.";
    return "Choose an answer before checking.";
  }

  Harbor.scorePlusMinus = scorePlusMinus;
  Harbor.scoreItem = scoreItem;
  Harbor.responseReady = responseReady;
  Harbor.readyMessage = readyMessage;
  Harbor.parseNumeric = parseNumeric;

  const api = {
    scorePlusMinus: scorePlusMinus,
    scoreItem: scoreItem,
    responseReady: responseReady,
    readyMessage: readyMessage,
    parseNumeric: parseNumeric
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
