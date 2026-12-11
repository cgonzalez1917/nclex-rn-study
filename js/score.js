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

  function scoreSata(item, response) {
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

  function scoreBowtie(item, response) {
    const answer = response || {};
    let earned = 0;
    if (sameSet(answer.actions || [], item.correct.actions)) earned += 1;
    if (answer.condition && answer.condition === item.correct.condition) earned += 1;
    if (sameSet(answer.parameters || [], item.correct.parameters)) earned += 1;
    return { earned: earned, possible: 3 };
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

  const SCORERS = {
    "multiple-choice": scoreMultipleChoice,
    sata: scoreSata,
    "matrix-mc": scoreMatrixMc,
    "matrix-mr": scoreMatrixMr,
    bowtie: scoreBowtie,
    "dropdown-cloze": scoreCloze,
    "drag-cloze": scoreCloze,
    "highlight-text": scoreHighlight,
    "highlight-table": scoreHighlight,
    "ordered-response": scoreOrdered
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
    if (item.type === "sata") return Array.isArray(answer.choices) && answer.choices.length > 0;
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
    if (item.type === "dropdown-cloze" || item.type === "drag-cloze") {
      return Object.keys(item.correct).every(function (id) {
        return answer.blanks && answer.blanks[id];
      });
    }
    if (item.type === "highlight-text" || item.type === "highlight-table") {
      return Array.isArray(answer.ids) && answer.ids.length > 0;
    }
    if (item.type === "ordered-response") return Array.isArray(answer.order) && answer.order.length === item.correct.length;
    return false;
  }

  function readyMessage(item) {
    if (item.type === "bowtie") return "Choose 2 actions, 1 condition, and 2 parameters before checking.";
    if (item.type === "matrix-mc" || item.type === "matrix-mr") return "Answer every row before checking.";
    if (item.type === "dropdown-cloze" || item.type === "drag-cloze") return "Fill every blank before checking.";
    if (item.type === "highlight-text" || item.type === "highlight-table") return "Select at least one finding before checking.";
    if (item.type === "sata") return "Select at least one option before checking.";
    return "Choose an answer before checking.";
  }

  Harbor.scorePlusMinus = scorePlusMinus;
  Harbor.scoreItem = scoreItem;
  Harbor.responseReady = responseReady;
  Harbor.readyMessage = readyMessage;

  const api = {
    scorePlusMinus: scorePlusMinus,
    scoreItem: scoreItem,
    responseReady: responseReady,
    readyMessage: readyMessage
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
