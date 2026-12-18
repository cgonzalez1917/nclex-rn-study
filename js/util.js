(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  function h(tag, attrs, kids) {
    const el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const value = attrs[key];
        if (value == null || value === false) return;
        if (key === "class") el.className = value;
        else if (key === "text") el.textContent = value;
        else if (key === "dataset" && value && typeof value === "object") {
          Object.keys(value).forEach(function (name) {
            el.dataset[name] = value[name];
          });
        } else if (value === true) el.setAttribute(key, "");
        else el.setAttribute(key, String(value));
      });
    }
    (kids || []).forEach(function (kid) {
      if (kid == null) return;
      el.appendChild(typeof kid === "string" ? document.createTextNode(kid) : kid);
    });
    return el;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function isEasierItem(item) {
    return Number(item && item.difficulty) <= 2;
  }

  // About 1 in 10 from levels 1–2 and the rest from 3–5, then shuffled so an easier item is not parked first.
  function composePracticeOrder(pool, wanted, seenIds, missedIds) {
    const seen = new Set(seenIds || []);
    const missed = new Set(missedIds || []);
    const unseen = pool.filter(function (item) { return !seen.has(item.id); });
    const source = unseen.length ? unseen : pool;
    function rank(list) {
      const missedFirst = shuffle(list.filter(function (item) { return missed.has(item.id); }));
      const rest = shuffle(list.filter(function (item) { return !missed.has(item.id); }));
      return missedFirst.concat(rest);
    }
    const easyPool = rank(source.filter(isEasierItem));
    const hardPool = rank(source.filter(function (item) { return !isEasierItem(item); }));
    const easyN = Math.min(easyPool.length, Math.round((wanted || 0) * 0.1));
    const hardN = Math.min(hardPool.length, Math.max(0, (wanted || 0) - easyN));
    const used = {};
    const chosen = easyPool.slice(0, easyN).concat(hardPool.slice(0, hardN));
    chosen.forEach(function (item) { used[item.id] = true; });
    if (chosen.length < wanted) {
      const leftover = rank(source.filter(function (item) { return !used[item.id]; }));
      leftover.slice(0, wanted - chosen.length).forEach(function (item) { chosen.push(item); });
    }
    return { fresh: unseen.length > 0, items: shuffle(chosen) };
  }

  function pointsLabel(earned, possible) {
    if (!possible) return "No points yet";
    const pct = Math.round((earned / possible) * 100);
    return pct + "% · " + earned + " of " + possible + " points";
  }

  function appendBars(parent, rows) {
    rows.forEach(function (row) {
      const pct = row.possible ? Math.round((row.earned / row.possible) * 100) : 0;
      const label = row.possible ? pointsLabel(row.earned, row.possible) : "No attempts yet";
      parent.appendChild(
        h("div", { class: "bar-row" }, [
          h("div", { class: "bar-label" }, [
            h("span", { class: "bar-name", text: row.label }),
            h("span", { class: "bar-meta", text: label })
          ]),
          h("div", {
            class: "bar-track",
            role: "img",
            "aria-label": row.label + ", " + (row.possible ? pct + " percent of points" : "no attempts yet")
          }, [
            h("div", { class: "bar-fill", style: "width:" + pct + "%" })
          ]),
          row.note ? h("p", { class: "bar-note", text: row.note }) : null
        ])
      );
    });
  }

  function setStatus(message) {
    const el = document.getElementById("app-status");
    if (el) el.textContent = message || "";
  }

  Harbor.h = h;
  Harbor.clear = clear;
  Harbor.shuffle = shuffle;
  Harbor.isEasierItem = isEasierItem;
  Harbor.composePracticeOrder = composePracticeOrder;
  Harbor.pointsLabel = pointsLabel;
  Harbor.appendBars = appendBars;
  Harbor.setStatus = setStatus;
})(typeof window !== "undefined" ? window : globalThis);
