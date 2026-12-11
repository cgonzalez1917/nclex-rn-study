(function () {
  "use strict";
  const h = Harbor.h;

  function parseISODate(value) {
    const parts = value.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function isoDate(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function buildPlan(examDate, hours, attempts) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exam = parseISODate(examDate);
    if (exam < today) return { error: "Pick today or a future exam date." };
    let span = Math.round((exam - today) / 86400000) + 1;
    let capNote = "";
    if (span > 84) {
      span = 84;
      capNote = "This plan covers the next 12 weeks. Build it again when those weeks are done.";
    }
    const stats = Harbor.summarize(attempts);
    const weights = {};
    Harbor.SUBCATEGORIES.forEach(function (sub) {
      const row = stats.bySub[sub.id];
      let weight = sub.weight;
      if (row && row.possible >= 5 && row.earned / row.possible < 0.7) weight *= 2;
      weights[sub.id] = weight;
    });
    const ids = Object.keys(weights);
    const sum = ids.reduce(function (total, id) { return total + weights[id]; }, 0);
    const assigned = {};
    ids.forEach(function (id) { assigned[id] = 0; });
    const focus = [];
    for (let day = 0; day < span; day += 1) {
      let best = ids[0];
      let bestDeficit = -Infinity;
      ids.forEach(function (id) {
        const deficit = (weights[id] / sum) * (day + 1) - assigned[id];
        if (deficit > bestDeficit) {
          bestDeficit = deficit;
          best = id;
        }
      });
      assigned[best] += 1;
      focus.push(best);
    }
    const questions = Math.max(8, Math.min(50, Math.round(hours * 12)));
    const cards = Math.max(6, Math.min(30, Math.round(hours * 6)));
    const days = focus.map(function (subId, offset) {
      const date = new Date(today.getTime());
      date.setDate(today.getDate() + offset);
      const sub = Harbor.subcategory(subId);
      const key = isoDate(date);
      const light = date.getDay() === 0;
      const tasks = light
        ? [
            { id: key + "-light-" + subId, text: "Practice " + Math.max(5, Math.round(questions / 2)) + " mixed questions, including ones you missed." },
            { id: key + "-cards-" + subId, text: "Review " + cards + " flashcards, mostly ones marked still learning." }
          ]
        : [
            { id: key + "-q-" + subId, text: "Practice " + questions + " " + sub.name.toLowerCase() + " questions and read every rationale." },
            { id: key + "-c-" + subId, text: "Review " + cards + " flashcards, including ones you marked still learning." }
          ];
      if (!light && hours >= 2 && offset % 3 === 1) {
        tasks.push({ id: key + "-case", text: "Work one full unfolding case, all 6 items, and review the rationales." });
      }
      return {
        id: key,
        label: date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }),
        focus: subId,
        focusName: sub.name,
        tasks: tasks
      };
    });
    const weeks = [];
    for (let start = 0; start < days.length; start += 7) {
      const slice = days.slice(start, start + 7);
      const tally = {};
      slice.forEach(function (day) { tally[day.focusName] = (tally[day.focusName] || 0) + 1; });
      const theme = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; })[0];
      weeks.push({
        title: "Week " + (weeks.length + 1),
        range: slice[0].label + " – " + slice[slice.length - 1].label,
        theme: theme + " shows up most this week.",
        days: slice
      });
    }
    const previous = Harbor.loadPlan();
    const checks = previous && previous.checks ? previous.checks : {};
    return {
      examDate: examDate,
      hours: hours,
      builtAt: Date.now(),
      capNote: capNote,
      weeks: weeks,
      checks: checks
    };
  }

  function render(plan) {
    const mount = document.getElementById("plan-root");
    Harbor.clear(mount);
    if (!plan) {
      mount.appendChild(h("p", { text: "Choose your exam date and how many hours you can study on a typical day. The plan leans toward the larger exam areas and gives extra days to topics where your points are low." }));
      return;
    }
    if (plan.capNote) mount.appendChild(h("p", { class: "banner", text: plan.capNote }));
    mount.appendChild(h("p", { text: "Built for " + plan.hours + " hour(s) a day, aimed at " + plan.examDate + ". Check a box when the task is done. Checks stay in this browser." }));
    plan.weeks.forEach(function (week, weekIndex) {
      const block = h("section", { class: "plan-week" });
      const details = h("details");
      if (weekIndex === 0) details.open = true;
      details.appendChild(h("summary", {}, [
        h("strong", { text: week.title + " · " + week.range }),
        document.createTextNode(" — " + week.theme)
      ]));
      week.days.forEach(function (day) {
        const dayEl = h("div", { class: "plan-day" });
        dayEl.appendChild(h("h3", { text: day.label }));
        dayEl.appendChild(h("p", { class: "hint", text: "Focus: " + day.focusName }));
        day.tasks.forEach(function (task) {
          const input = h("input", { type: "checkbox", id: task.id });
          input.checked = !!plan.checks[task.id];
          input.addEventListener("change", function () {
            plan.checks[task.id] = input.checked;
            Harbor.savePlan(plan);
          });
          dayEl.appendChild(h("label", { class: "task", for: task.id }, [input, h("span", { text: task.text })]));
        });
        details.appendChild(dayEl);
      });
      block.appendChild(details);
      mount.appendChild(block);
    });
  }

  const saved = Harbor.loadPlan();
  const dateInput = document.getElementById("exam-date");
  const hoursInput = document.getElementById("hours-per-day");
  const today = new Date();
  dateInput.min = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
  if (saved) {
    dateInput.value = saved.examDate;
    hoursInput.value = String(saved.hours);
    render(saved);
  } else render(null);

  document.getElementById("plan-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const next = buildPlan(dateInput.value, Number(hoursInput.value), Harbor.loadAttempts());
    if (next.error) {
      Harbor.setStatus(next.error);
      return;
    }
    Harbor.setStatus("");
    Harbor.savePlan(next);
    render(Harbor.loadPlan());
  });
})();
