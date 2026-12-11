(function () {
  "use strict";
  const h = Harbor.h;

  function sourceLine(sources) {
    const line = h("p", { class: "source-line" });
    line.appendChild(document.createTextNode("Source: "));
    (sources || []).forEach(function (source, index) {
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
    return line;
  }

  function renderNote(note) {
    const root = document.getElementById("note-root");
    Harbor.clear(root);
    const sub = Harbor.subcategory(note.subcategory);
    const article = h("article", { class: "panel note-body", id: note.id });
    article.appendChild(h("p", { class: "kicker", text: sub ? sub.name : note.subcategory }));
    article.appendChild(h("h2", { text: note.title }));
    (note.paragraphs || []).forEach(function (paragraph) {
      article.appendChild(h("p", { text: paragraph }));
    });
    if (note.practice && note.practice.length) {
      article.appendChild(h("h3", { text: "Practice" }));
      const actions = h("div", { class: "actions" });
      note.practice.forEach(function (link) {
        actions.appendChild(h("a", { class: "btn", href: link.href, text: link.label }));
      });
      article.appendChild(actions);
    }
    article.appendChild(sourceLine(note.sources));
    root.appendChild(article);
  }

  function renderIndex(notes) {
    const index = document.getElementById("note-index");
    Harbor.clear(index);
    Harbor.SUBCATEGORIES.forEach(function (sub) {
      const group = notes.filter(function (note) { return note.subcategory === sub.id; });
      if (!group.length) return;
      const panel = h("section", { class: "panel" });
      panel.appendChild(h("h2", { text: sub.name }));
      const list = h("ul");
      group.forEach(function (note) {
        const link = h("a", { href: "#" + note.id, text: note.title });
        link.addEventListener("click", function () { renderNote(note); });
        list.appendChild(h("li", {}, [link]));
      });
      panel.appendChild(list);
      index.appendChild(panel);
    });
  }

  Harbor.loadBank().then(function (bank) {
    const notes = bank.notes || [];
    renderIndex(notes);
    function openFromHash() {
      const id = decodeURIComponent((location.hash || "").replace(/^#/, ""));
      const note = notes.find(function (item) { return item.id === id; });
      if (note) {
        renderNote(note);
        const root = document.getElementById("note-root");
        if (root) root.scrollIntoView();
      }
    }
    window.addEventListener("hashchange", openFromHash);
    openFromHash();
    Harbor.setStatus(notes.length ? "" : "No study notes are in this copy yet.");
  }).catch(function (err) {
    Harbor.setStatus("The notes did not load. Open this site through a local server or the Pages preview. " + err.message);
  });
})();
