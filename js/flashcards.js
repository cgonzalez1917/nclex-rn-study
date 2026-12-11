(function () {
  "use strict";
  const h = Harbor.h;
  const DECKS = [
    { id: "meds", name: "Medications" },
    { id: "labs", name: "Lab values" },
    { id: "priority", name: "Priority and delegation" }
  ];

  Harbor.loadBank().then(function (bank) {
    let deckId = sessionStorage.getItem("harbor.v1.deck") || "meds";
    let order = [];
    let index = 0;
    let flipped = false;
    const switcher = document.getElementById("deck-switch");
    const stage = document.getElementById("card-stage");
    const note = document.getElementById("deck-note");
    const counter = document.getElementById("card-counter");

    function cardsInDeck() {
      const marks = Harbor.loadCards();
      const filter = document.getElementById("card-filter").value;
      return order.map(function (id) { return bank.cards.find(function (card) { return card.id === id; }); }).filter(function (card) {
        if (!card || card.deck !== deckId) return false;
        if (filter === "known") return marks[card.id] === "known";
        if (filter === "learning") return marks[card.id] !== "known";
        return true;
      });
    }

    function shuffleDeck() {
      order = Harbor.shuffle(bank.cards.filter(function (card) { return card.deck === deckId; }).map(function (card) { return card.id; }));
      index = 0;
      flipped = false;
      render();
    }

    function renderSwitcher() {
      Harbor.clear(switcher);
      DECKS.forEach(function (deck) {
        const button = h("button", {
          type: "button",
          class: "btn",
          "aria-pressed": deck.id === deckId ? "true" : "false",
          text: deck.name
        });
        button.addEventListener("click", function () {
          deckId = deck.id;
          sessionStorage.setItem("harbor.v1.deck", deckId);
          shuffleDeck();
          renderSwitcher();
        });
        switcher.appendChild(button);
      });
    }

    function render() {
      const visible = cardsInDeck();
      Harbor.clear(stage);
      note.textContent = deckId === "labs"
        ? "Reference ranges vary by laboratory and by method. Use the range printed on the report and your facility’s values."
        : deckId === "priority"
          ? "Scope of practice also depends on state law and facility policy. When those differ, follow the stricter rule."
          : "Generic names are used. Doses and holds still follow the order and the client in front of you.";
      if (!visible.length) {
        counter.textContent = "0 cards";
        stage.appendChild(h("p", { text: "No cards in this view. Switch the filter or pick another deck." }));
        return;
      }
      if (index >= visible.length) index = visible.length - 1;
      if (index < 0) index = 0;
      const card = visible[index];
      const marks = Harbor.loadCards();
      counter.textContent = (index + 1) + " of " + visible.length;
      const face = h("div", { class: "flip-card", id: "flip-card" });
      face.appendChild(h("p", { class: "kicker", text: DECKS.find(function (deck) { return deck.id === deckId; }).name }));
      face.appendChild(h("h2", { text: card.title }));
      if (flipped) {
        (card.lines || []).forEach(function (line) {
          face.appendChild(h("p", { class: "card-line" }, [
            h("span", { text: line.label }),
            document.createTextNode(line.text)
          ]));
        });
        if (card.sources && card.sources.length) {
          const line = h("p", { class: "source-line" });
          line.appendChild(document.createTextNode("Source: "));
          card.sources.forEach(function (source, index) {
            if (index) line.appendChild(document.createTextNode(" · "));
            if (source.url) {
              line.appendChild(h("a", {
                href: source.url,
                rel: "noopener noreferrer",
                target: "_blank",
                text: source.label
              }));
            } else {
              line.appendChild(document.createTextNode(source.label));
            }
          });
          face.appendChild(line);
        }
      } else {
        face.appendChild(h("p", { text: "Tap Flip to see the teaching points." }));
      }
      stage.appendChild(face);
      const status = marks[card.id] === "known" ? "Marked known" : marks[card.id] === "learning" ? "Marked still learning" : "Not marked yet";
      stage.appendChild(h("p", { class: "hint", id: "card-status", text: status }));
      const prev = h("button", { type: "button", class: "btn", id: "prev-card", text: "Previous" });
      const flip = h("button", { type: "button", class: "btn btn-primary", id: "flip-card-btn", text: flipped ? "Show front" : "Flip" });
      const next = h("button", { type: "button", class: "btn", id: "next-card", text: "Next" });
      const known = h("button", { type: "button", class: "btn", id: "mark-known", "aria-pressed": marks[card.id] === "known" ? "true" : "false", text: "I know this" });
      const learning = h("button", { type: "button", class: "btn", id: "mark-learning", "aria-pressed": marks[card.id] === "learning" ? "true" : "false", text: "Still learning" });
      if (index === 0) prev.disabled = true;
      if (index === visible.length - 1) next.disabled = true;
      prev.addEventListener("click", function () { index -= 1; flipped = false; render(); });
      next.addEventListener("click", function () { index += 1; flipped = false; render(); });
      flip.addEventListener("click", function () { flipped = !flipped; render(); document.getElementById("flip-card-btn").focus(); });
      known.addEventListener("click", function () {
        Harbor.setCardStatus(card.id, marks[card.id] === "known" ? "" : "known");
        render();
      });
      learning.addEventListener("click", function () {
        Harbor.setCardStatus(card.id, "learning");
        render();
      });
      stage.appendChild(h("div", { class: "actions" }, [prev, flip, next, known, learning]));
    }

    document.getElementById("shuffle-cards").addEventListener("click", shuffleDeck);
    document.getElementById("card-filter").addEventListener("change", function () { index = 0; flipped = false; render(); });
    document.addEventListener("keydown", function (event) {
      if (event.target && event.target.matches && event.target.matches("input, select, textarea")) return;
      if (event.key === "ArrowRight") {
        const button = document.getElementById("next-card");
        if (button && !button.disabled) button.click();
      }
      if (event.key === "ArrowLeft") {
        const button = document.getElementById("prev-card");
        if (button && !button.disabled) button.click();
      }
    });
    renderSwitcher();
    shuffleDeck();
  }).catch(function (err) {
    Harbor.setStatus("The flashcard files did not load. " + err.message);
  });
})();
