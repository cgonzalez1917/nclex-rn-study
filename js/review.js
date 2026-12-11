(function () {
  "use strict";
  const h = Harbor.h;
  Harbor.loadBank().then(function (bank) {
    const mount = document.getElementById("review-root");
    const missed = Harbor.missedItems(Harbor.loadAttempts()).filter(function (item) {
      return bank.find(item.itemId);
    });
    const link = document.getElementById("practice-missed");
    if (!missed.length) {
      mount.appendChild(h("p", { text: "No missed questions yet. An item leaves this list after your latest attempt earns full credit." }));
      link.hidden = true;
      return;
    }
    link.hidden = false;
    missed.forEach(function (attempt) {
      const found = bank.find(attempt.itemId);
      const sub = Harbor.subcategory(attempt.subcategory);
      const type = Harbor.typeInfo(attempt.type);
      const when = new Date(attempt.ts).toLocaleString();
      mount.appendChild(h("article", { class: "missed-item" }, [
        h("h2", { text: found.item.stem.slice(0, 140) + (found.item.stem.length > 140 ? "…" : "") }),
        h("p", { text: (sub ? sub.name : "") + " · " + (type ? type.name : "") + " · " + attempt.earned + " of " + attempt.possible + " points · " + when }),
        h("a", {
          class: "btn btn-small",
          href: "practice.html?item=" + encodeURIComponent(attempt.itemId) + "&autostart=1",
          text: "Retry this item"
        })
      ]));
    });
  }).catch(function (err) {
    Harbor.setStatus("The question files did not load. " + err.message);
  });
})();
