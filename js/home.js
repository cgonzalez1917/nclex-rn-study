(function () {
  "use strict";
  const h = Harbor.h;

  function daysUntil(iso) {
    if (!iso) return null;
    const parts = iso.split("-").map(Number);
    if (parts.length !== 3) return null;
    const exam = new Date(parts[0], parts[1] - 1, parts[2]);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((exam - today) / 86400000);
  }

  Harbor.loadBank().then(function (bank) {
    const attempts = Harbor.loadAttempts();
    const stats = Harbor.summarize(attempts);
    const cards = Harbor.loadCards();
    const plan = Harbor.loadPlan();
    const exams = Harbor.loadExams();
    const weak = Harbor.weakest(attempts, 1)[0];
    const known = bank.cards.filter(function (card) { return cards[card.id] === "known"; }).length;
    const days = plan ? daysUntil(plan.examDate) : null;
    const mount = document.getElementById("home-stats");
    const overall = stats.overall.possible
      ? Harbor.pointsLabel(stats.overall.earned, stats.overall.possible)
      : "No questions yet";
    const tiles = [
      { label: "Points so far", value: overall },
      { label: "Answered items", value: String(stats.overall.count) },
      { label: "Shakiest topic", value: weak ? weak.name : "Need a little more practice" },
      { label: "Flashcards known", value: known + " of " + bank.cards.length },
      { label: "Exam date", value: days == null ? "Not set" : days < 0 ? "Date has passed" : days === 0 ? "Today" : days + " days" },
      { label: "Last mock", value: exams[0] && exams[0].outcome ? exams[0].outcome.title : "None yet" }
    ];
    tiles.forEach(function (tile) {
      mount.appendChild(h("article", { class: "stat" }, [
        h("p", { text: tile.label }),
        h("strong", { text: tile.value })
      ]));
    });
    const counts = document.getElementById("bank-counts");
    const caseItems = bank.cases.reduce(function (sum, item) { return sum + item.items.length; }, 0);
    const noteCount = bank.notes ? bank.notes.length : 0;
    counts.textContent = "This copy has " + bank.questions.length + " standalone questions, " + bank.cases.length + " unfolding cases (" + caseItems + " items), " + bank.cards.length + " flashcards, and " + noteCount + " study notes.";
  }).catch(function (err) {
    Harbor.setStatus("The question files did not load. Use a local server or the Pages preview. " + err.message);
  });
})();
