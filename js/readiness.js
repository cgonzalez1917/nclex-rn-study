(function () {
  "use strict";
  const h = Harbor.h;
  const root = document.getElementById("readiness-root");
  const attempts = Harbor.loadAttempts();
  const exams = Harbor.loadExams();
  if (!attempts.length && !exams.length) {
    root.appendChild(h("p", { text: "Answer some questions and your trend will show here." }));
    return;
  }

  const now = Date.now();
  const twoWeeks = 14 * 24 * 60 * 60 * 1000;

  function ratio(rows) {
    const earned = rows.reduce(function (sum, item) { return sum + (item.earned || 0); }, 0);
    const possible = rows.reduce(function (sum, item) { return sum + (item.possible || 0); }, 0);
    return { earned: earned, possible: possible, pct: possible ? Math.round((earned / possible) * 100) : null };
  }

  function last(rows, n) {
    return rows.slice().sort(function (a, b) { return a.ts - b.ts; }).slice(-n);
  }

  const recent = last(attempts, 50);
  const overall = ratio(recent.length ? recent : attempts);
  let band = "Not enough items yet";
  if (overall.possible >= 10) {
    band = overall.pct < 60 ? "Below a practice line" : overall.pct < 75 ? "Near a practice line" : "Above a practice line";
  }
  const bandText = overall.possible >= 10 && overall.pct != null ? band + " · " + overall.pct + "% on the latest items" : band;
  root.appendChild(h("p", { class: "badge", text: bandText }));
  root.appendChild(h("p", { text: "Estimate from your practice only. Not real NCLEX scoring and not a pass prediction." }));

  const span = attempts.length ? Math.max.apply(null, attempts.map(function (item) { return item.ts; })) - Math.min.apply(null, attempts.map(function (item) { return item.ts; })) : 0;
  const weekly = span > 21 * 24 * 60 * 60 * 1000;
  function bucket(ts) {
    const date = new Date(ts);
    if (weekly) {
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay());
      return start.getFullYear() + "-" + String(start.getMonth() + 1).padStart(2, "0") + "-" + String(start.getDate()).padStart(2, "0");
    }
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  const buckets = {};
  attempts.forEach(function (item) {
    const key = bucket(item.ts || now);
    if (!buckets[key]) buckets[key] = { all: [], bySub: {} };
    buckets[key].all.push(item);
    if (!buckets[key].bySub[item.subcategory]) buckets[key].bySub[item.subcategory] = [];
    buckets[key].bySub[item.subcategory].push(item);
  });
  const keys = Object.keys(buckets).sort();
  const colors = ["#0e5966", "#7a2438", "#145c38", "#4d3b10", "#3e4a56", "#8a4b08", "#1d4e89", "#5c3d6e"];
  const selected = { overall: true };
  const chartBox = h("div", { id: "trend-chart" });
  const toggles = h("div", { class: "choice-list" });
  toggles.appendChild(h("label", {}, [
    h("input", { type: "checkbox", checked: true, "data-line": "overall" }),
    document.createTextNode(" Overall")
  ]));
  Harbor.SUBCATEGORIES.forEach(function (sub, index) {
    const input = h("input", { type: "checkbox", "data-line": sub.id });
    toggles.appendChild(h("label", {}, [input, document.createTextNode(" " + sub.name)]));
    input.addEventListener("change", function () {
      selected[sub.id] = input.checked;
      draw();
    });
    sub.color = colors[index % colors.length];
  });
  toggles.querySelector('input[data-line="overall"]').addEventListener("change", function (event) {
    selected.overall = event.target.checked;
    draw();
  });

  function series(id) {
    return keys.map(function (key) {
      const rows = id === "overall" ? buckets[key].all : (buckets[key].bySub[id] || []);
      return ratio(rows).pct;
    });
  }

  function draw() {
    Harbor.clear(chartBox);
    if (!keys.length) {
      chartBox.appendChild(h("p", { text: "Answer some questions and your trend will show here." }));
      return;
    }
    const width = 720;
    const height = 260;
    const pad = 36;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Accuracy over " + (weekly ? "weeks" : "days"));
    const axis = document.createElementNS("http://www.w3.org/2000/svg", "line");
    axis.setAttribute("x1", pad);
    axis.setAttribute("y1", height - pad);
    axis.setAttribute("x2", width - 10);
    axis.setAttribute("y2", height - pad);
    axis.setAttribute("stroke", "#e3d9cc");
    svg.appendChild(axis);
    function line(points, color) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", color);
      path.setAttribute("stroke-width", "2");
      path.setAttribute("points", points.map(function (point) { return point[0] + "," + point[1]; }).join(" "));
      svg.appendChild(path);
    }
    function plot(id, color) {
      const values = series(id);
      const pts = [];
      values.forEach(function (pct, index) {
        if (pct == null) return;
        const x = pad + (keys.length === 1 ? 0 : (index / (keys.length - 1)) * (width - pad - 16));
        const y = height - pad - (pct / 100) * (height - pad - 12);
        pts.push([x, y]);
      });
      if (pts.length) line(pts, color);
    }
    if (selected.overall) plot("overall", "#0e5966");
    Harbor.SUBCATEGORIES.forEach(function (sub) {
      if (selected[sub.id]) plot(sub.id, sub.color);
    });
    chartBox.appendChild(svg);
    chartBox.appendChild(h("p", { class: "hint", text: (weekly ? "Each point is a week." : "Each point is a day.") + " The line is points earned divided by points possible." }));
  }
  root.appendChild(h("h2", { text: "Accuracy over time" }));
  root.appendChild(toggles);
  root.appendChild(chartBox);
  draw();

  root.appendChild(h("h2", { text: "By category" }));
  root.appendChild(h("p", { class: "hint", text: "Current accuracy uses the latest 50 attempts in that topic. The earlier column uses attempts from more than two weeks ago." }));
  const table = h("table", { class: "matrix" });
  table.appendChild(h("thead", {}, [h("tr", {}, ["Topic", "Now", "Earlier", "Change", "Attempts", ""].map(function (label) {
    return h("th", { text: label });
  }))]));
  const body = h("tbody");
  Harbor.SUBCATEGORIES.forEach(function (sub) {
    const rows = attempts.filter(function (item) { return item.subcategory === sub.id; });
    const current = ratio(last(rows, 50));
    const older = ratio(last(rows.filter(function (item) { return item.ts < now - twoWeeks; }), 50));
    const change = current.pct != null && older.pct != null ? (current.pct - older.pct) : null;
    body.appendChild(h("tr", {}, [
      h("td", { text: sub.name }),
      h("td", { text: current.pct == null ? "—" : current.pct + "%" }),
      h("td", { text: older.pct == null ? "—" : older.pct + "%" }),
      h("td", { text: change == null ? "—" : (change > 0 ? "+" : "") + change + " points" }),
      h("td", { text: String(rows.length) }),
      h("td", {}, [h("a", { href: "practice.html?sub=" + encodeURIComponent(sub.id) + "&autostart=1&n=10", text: "Practice this" })])
    ]));
  });
  table.appendChild(body);
  root.appendChild(table);

  root.appendChild(h("h2", { text: "Mock and exit exams" }));
  if (!exams.length) {
    root.appendChild(h("p", { text: "Finished exams will be listed here." }));
  } else {
    const list = h("ul");
    exams.forEach(function (exam) {
      const earned = (exam.answers || []).reduce(function (sum, item) { return sum + item.earned; }, 0);
      const possible = (exam.answers || []).reduce(function (sum, item) { return sum + item.possible; }, 0);
      const pct = possible ? Math.round((earned / possible) * 100) : 0;
      const when = new Date(exam.finishedAt || exam.startedAt || Date.now()).toLocaleDateString();
      const name = exam.mode === "exit150" ? "Exit exam" : exam.mode === "full" ? "Full-length mock" : (exam.mode + "-item mock");
      const outcome = exam.outcome && exam.outcome.title ? exam.outcome.title : "Saved";
      list.appendChild(h("li", {}, [
        h("a", { href: "exam.html#r=" + encodeURIComponent(exam.id), text: when + " · " + name }),
        document.createTextNode(" · " + (exam.answers || []).length + " items · " + pct + "% · " + outcome)
      ]));
    });
    root.appendChild(list);
  }
})();
