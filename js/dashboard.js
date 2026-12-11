(function () {
  "use strict";
  const h = Harbor.h;

  function draw() {
    const attempts = Harbor.loadAttempts();
    const stats = Harbor.summarize(attempts);
    const mount = document.getElementById("dashboard-root");
    Harbor.clear(mount);
    mount.appendChild(h("p", {
      text: stats.overall.possible
        ? "Overall: " + Harbor.pointsLabel(stats.overall.earned, stats.overall.possible) + " across " + stats.overall.count + " answered items. Accuracy counts every attempt, including partial credit."
        : "Answer a practice set or a mock exam and your topic bars will show up here."
    }));
    const weak = Harbor.weakest(attempts, 3);
    const weakLink = document.getElementById("weak-link");
    if (weak.length) {
      weakLink.href = "practice.html?focus=weak&autostart=1&n=10";
      weakLink.textContent = "Practice my weakest areas";
    } else {
      weakLink.href = "practice.html";
      weakLink.textContent = "Practice questions";
    }
    mount.appendChild(h("h2", { text: "By topic" }));
    const topics = h("div");
    Harbor.appendBars(topics, Harbor.SUBCATEGORIES.map(function (sub) {
      const row = stats.bySub[sub.id];
      return { label: sub.name, earned: row.earned, possible: row.possible, note: sub.blurb };
    }));
    mount.appendChild(topics);
    mount.appendChild(h("h2", { text: "By item type" }));
    const types = h("div");
    Harbor.appendBars(types, Harbor.TYPES.map(function (type) {
      const row = stats.byType[type.id];
      return { label: type.name, earned: row.earned, possible: row.possible };
    }));
    mount.appendChild(types);
    const noteMount = h("div", { id: "weak-notes" });
    mount.appendChild(noteMount);
    if (Harbor.loadBank) {
      Harbor.loadBank().then(function (bank) {
        Harbor.clear(noteMount);
        const weakNow = Harbor.weakest(Harbor.loadAttempts(), 3);
        const notes = bank.notes || [];
        if (!weakNow.length || !notes.length) return;
        noteMount.appendChild(h("h2", { text: "Study notes for weaker topics" }));
        weakNow.forEach(function (row) {
          const related = notes.filter(function (note) { return note.subcategory === row.id; });
          if (!related.length) return;
          const panel = h("section", { class: "panel" });
          panel.appendChild(h("h3", { text: row.name }));
          const list = h("ul");
          related.forEach(function (note) {
            list.appendChild(h("li", {}, [
              h("a", { href: "notes.html#" + encodeURIComponent(note.id), text: note.title })
            ]));
          });
          panel.appendChild(list);
          noteMount.appendChild(panel);
        });
      }).catch(function () {
        Harbor.clear(noteMount);
      });
    }
    const exams = Harbor.loadExams();
    if (exams.length) {
      mount.appendChild(h("h2", { text: "Recent mock exams" }));
      const list = h("ul");
      exams.slice(0, 5).forEach(function (exam) {
        const when = new Date(exam.finishedAt || exam.startedAt);
        const title = exam.outcome ? exam.outcome.title : "Finished";
        const link = h("a", { href: "exam.html#r=" + encodeURIComponent(exam.id), text: title + " · " + exam.answers.length + " items · " + when.toLocaleDateString() });
        list.appendChild(h("li", {}, [link]));
      });
      mount.appendChild(list);
    }
  }

  draw();
  const confirmBox = document.getElementById("reset-confirm");
  document.getElementById("reset-btn").addEventListener("click", function () {
    confirmBox.hidden = false;
  });
  document.getElementById("reset-no").addEventListener("click", function () {
    confirmBox.hidden = true;
  });
  document.getElementById("reset-yes").addEventListener("click", function () {
    Harbor.clearAllProgress();
    confirmBox.hidden = true;
    draw();
    Harbor.setStatus("Progress in this browser was reset.");
  });
})();
