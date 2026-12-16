(function () {
  "use strict";

  var sheet = null;
  var query = document.getElementById("cheat-query");
  var jumps = document.getElementById("cheat-jumps");
  var sections = document.getElementById("cheat-sections");
  var count = document.getElementById("cheat-count");
  var empty = document.getElementById("cheat-empty");
  var intro = document.getElementById("cheat-intro");
  var printButton = document.getElementById("cheat-print");

  function text(value) {
    return document.createTextNode(value == null ? "" : String(value));
  }

  function render() {
    intro.textContent = sheet.intro || "";
    jumps.textContent = "";
    sections.textContent = "";
    (sheet.sections || []).forEach(function (section) {
      var link = document.createElement("a");
      link.href = "#" + section.id;
      link.textContent = section.title;
      jumps.appendChild(link);

      var block = document.createElement("section");
      block.className = "cheat-section";
      block.id = section.id;
      var heading = document.createElement("h2");
      heading.appendChild(text(section.title));
      block.appendChild(heading);

      var list = document.createElement("dl");
      list.className = "cheat-list";
      (section.entries || []).forEach(function (entry) {
        var row = document.createElement("div");
        row.className = "cheat-entry";
        row.dataset.haystack = (entry.label + " " + entry.value + " " + section.title).toLowerCase();
        var term = document.createElement("dt");
        term.appendChild(text(entry.label));
        var detail = document.createElement("dd");
        detail.appendChild(text(entry.value));
        row.appendChild(term);
        row.appendChild(detail);
        list.appendChild(row);
      });
      block.appendChild(list);
      sections.appendChild(block);
    });
    applyFilter();
  }

  function applyFilter() {
    var needle = (query.value || "").trim().toLowerCase();
    var shown = 0;
    var total = 0;
    sections.querySelectorAll(".cheat-section").forEach(function (section) {
      var visible = 0;
      section.querySelectorAll(".cheat-entry").forEach(function (entry) {
        total += 1;
        var match = !needle || entry.dataset.haystack.indexOf(needle) !== -1;
        entry.classList.toggle("is-hidden", !match);
        if (match) {
          visible += 1;
          shown += 1;
        }
      });
      section.classList.toggle("is-hidden", visible === 0);
      var jump = jumps.querySelector('a[href="#' + section.id + '"]');
      if (jump) jump.classList.toggle("is-hidden", visible === 0);
    });
    if (!needle) count.textContent = total + " lines";
    else count.textContent = shown + " of " + total + " lines";
    empty.hidden = shown !== 0;
  }

  if (printButton) {
    printButton.addEventListener("click", function () {
      query.value = "";
      applyFilter();
      window.print();
    });
  }
  if (query) query.addEventListener("input", applyFilter);

  fetch("data/cheatsheet.json")
    .then(function (response) {
      if (!response.ok) throw new Error("missing");
      return response.json();
    })
    .then(function (data) {
      sheet = data;
      render();
    })
    .catch(function () {
      intro.textContent = "The cheat sheet could not be loaded.";
    });
})();
