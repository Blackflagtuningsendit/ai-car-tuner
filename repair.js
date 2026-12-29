(function () {
  "use strict";

  var FREE_GUIDES = 3;
  var STORE = "bf_repair_uses_v1";
  var codes = window.BFT_CODES || [];
  var gate = window.BFTGate;
  var catalog = null;

  function $(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function uses() {
    try { return JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { return []; }
  }

  function remember(code) {
    var list = uses();
    if (list.indexOf(code) === -1) list.push(code);
    localStorage.setItem(STORE, JSON.stringify(list.slice(-40)));
    return list;
  }

  function findRows(query) {
    var q = query.trim().toUpperCase();
    if (!q) return [];
    var exact = codes.filter(function (row) { return row[0] === q; });
    if (exact.length) return exact;
    return codes.filter(function (row) {
      var hay = (row[0] + " " + row[1] + " " + row[3] + " " + row[4].join(" ")).toUpperCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function quotaText(paid) {
    if (paid) return "Diagnostics unlock is on. Full repair guides stay open.";
    var left = Math.max(0, FREE_GUIDES - uses().length);
    return left + " free repair guide" + (left === 1 ? "" : "s") + " left on this browser.";
  }

  async function loadCatalog() {
    if (catalog) return catalog;
    var res = await fetch("/parts/data/catalog.json");
    catalog = await res.json();
    return catalog;
  }

  function decodeRow(data, row) {
    return {
      id: row[0],
      name: row[1],
      mfr: row[2],
      brand: data.brand[row[3]] || "",
      category: data.category[row[5]] || "",
      make: data.make[row[7]] || "",
      model: data.model[row[8]] || "",
      price: row[11] || ""
    };
  }

  function matchParts(data, guide) {
    var cats = {};
    (guide.categories || []).forEach(function (name) { cats[name.toLowerCase()] = true; });
    var words = (guide.causes || []).join(" ").toLowerCase();
    var hits = [];
    data.rows.forEach(function (row) {
      var item = decodeRow(data, row);
      var cat = item.category.toLowerCase();
      var name = (item.name + " " + item.category).toLowerCase();
      var catHit = cats[cat];
      var wordHit = /coil/.test(words) && /coil/.test(name)
        || /maf|mass.air/.test(words) && /maf|mass air|air meter/.test(name)
        || /pump/.test(words) && /fuel pump/.test(name)
        || /injector/.test(words) && /injector/.test(name)
        || /thermostat|coolant/.test(words) && /cool/.test(name);
      if (catHit || wordHit) hits.push(item);
    });
    return hits.slice(0, 8);
  }

  function renderGuide(guide) {
    $("repair-guide").innerHTML =
      '<article class="card">' +
        '<p class="eyebrow">' + esc(guide.severity) + " · " + esc(guide.difficulty) + "</p>" +
        "<h2>" + esc(guide.code) + "</h2>" +
        "<p><b>" + esc(guide.title) + "</b></p>" +
        "<p>" + esc(guide.summary || "") + "</p>" +
        "<h3>Likely causes</h3><ul>" + guide.causes.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>" +
        "<h3>Repair steps</h3><ol>" + guide.steps.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ol>" +
        "<h3>Tools</h3><ul>" + guide.tools.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>" +
        '<p class="sub">Difficulty: ' + esc(guide.difficulty) + ". Confirm the factory procedure for this chassis.</p>" +
      "</article>";
  }

  function renderParts(items) {
    if (!items.length) {
      $("repair-parts").innerHTML = '<p class="sub">No catalog match for this code. <a href="/parts/">Browse the parts catalog</a>.</p>';
      return;
    }
    $("repair-parts").innerHTML = "<h2>Parts from the catalog</h2><div class=\"desk-links\">" + items.map(function (item) {
      return '<a class="card" href="/parts/' + encodeURIComponent(item.id) + '/"><b>' + esc(item.name) + "</b><span>" +
        esc(item.brand) + " · " + esc(item.category) + (item.price ? " · $" + esc(item.price) : "") + "</span></a>";
    }).join("") + "</div>";
  }

  async function openGuide(query) {
    var rows = findRows(query);
    $("repair-lock").innerHTML = "";
    $("repair-guide").innerHTML = "";
    $("repair-parts").innerHTML = "";
    if (!rows.length) {
      $("repair-guide").innerHTML = '<article class="card"><h2>' + esc(query) + "</h2><p>No write-up for that code. Confirm the chassis definition before you buy parts.</p></article>";
      return;
    }
    var row = rows[0];
    var state = await gate.refresh();
    var paid = !!(state.capabilities && state.capabilities.diagnostics);
    var seen = uses();
    if (!paid && seen.indexOf(row[0]) === -1 && seen.length >= FREE_GUIDES) {
      $("repair-quota").textContent = quotaText(false);
      $("repair-lock").innerHTML = gate.lockCard({
        title: "Auto repair",
        blurb: "Free preview is used up. Unlock diagnostics for $20, or get it with Desk, Log Review, or a Tune plan.",
        items: ["Likely causes and repair steps", "Difficulty and tools", "Matching parts from the catalog"],
        plan: "obd_diagnostics",
        planLabel: "Unlock diagnostics — $20",
        next: "/repair.html?q=" + encodeURIComponent(row[0])
      });
      return;
    }
    if (!paid) remember(row[0]);
    $("repair-quota").textContent = quotaText(paid);
    var guide = window.BFTRepair.lookup(row);
    renderGuide(guide);
    try {
      var data = await loadCatalog();
      renderParts(matchParts(data, guide));
    } catch (e) {
      $("repair-parts").innerHTML = '<p class="sub">The parts catalog could not load. Open <a href="/parts/">Parts</a> and search by category.</p>';
    }
  }

  document.getElementById("repair-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = $("repair-q").value.trim();
    var next = q ? "repair.html?q=" + encodeURIComponent(q) : "repair.html";
    history.replaceState(null, "", next);
    openGuide(q);
  });

  var params = new URLSearchParams(location.search);
  $("repair-q").value = params.get("q") || "";
  gate.refresh().then(function (state) {
    $("repair-quota").textContent = quotaText(!!(state.capabilities && state.capabilities.diagnostics));
    if ($("repair-q").value) openGuide($("repair-q").value);
  });
})();
