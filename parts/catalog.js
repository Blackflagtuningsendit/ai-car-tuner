/* Client-side catalog. Loads the compact index at data/catalog.json
 * (dictionary-coded rows generated from data/parts.json) and filters it
 * in memory. Detail pages are static HTML and do not use this file.
 */
(function () {
  var PAGE = 48;
  var state = { rows: [], limit: PAGE, timer: 0 };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function priceToCents(raw) {
    if (raw == null || raw === "") return null;
    var parts = String(raw).split(".");
    var whole = parseInt(parts[0], 10);
    if (!isFinite(whole)) return null;
    var frac = (parts[1] || "00").slice(0, 2);
    if (frac.length === 1) frac += "0";
    return whole * 100 + parseInt(frac, 10);
  }

  function moneyText(raw) {
    if (raw == null || raw === "") return "";
    var parts = String(raw).split(".");
    var whole = Number(parts[0]).toLocaleString("en-US");
    return parts.length > 1 ? "$" + whole + "." + parts[1] : "$" + whole;
  }

  function yearsNote(platform) {
    var text = String(platform || "").toLowerCase();
    return text.indexOf("unverified") !== -1 || text.indexOf("unspecified") !== -1;
  }

  function optionList(select, values, placeholder) {
    var current = select.value;
    var seen = {};
    var html = '<option value="">' + esc(placeholder) + "</option>";
    values.forEach(function (value) {
      if (!value || seen[value]) return;
      seen[value] = 1;
      html += '<option value="' + esc(value) + '">' + esc(value) + "</option>";
    });
    select.innerHTML = html;
    select.value = seen[current] ? current : "";
  }

  function uniqueSorted(rows, field, predicate) {
    var seen = {};
    rows.forEach(function (row) {
      if (predicate && !predicate(row)) return;
      if (row[field]) seen[row[field]] = 1;
    });
    return Object.keys(seen).sort(function (a, b) {
      return a.localeCompare(b, "en", { sensitivity: "base" });
    });
  }

  function refill() {
    var make = $("make").value;
    var group = $("category").value;
    optionList($("model"), uniqueSorted(state.rows, "model", function (row) {
      return !make || row.make === make;
    }), "Any model");
    optionList($("platform"), uniqueSorted(state.rows, "platform", function (row) {
      return (!make || row.make === make) && (!$("model").value || row.model === $("model").value);
    }), "Any platform");
    optionList($("type"), uniqueSorted(state.rows, "category", function (row) {
      return !group || row.group === group;
    }), "Any type");
  }

  function readNumber(id) {
    var raw = $(id).value.trim();
    if (raw === "") return null;
    var n = Number(raw);
    if (!isFinite(n) || n < 0) return null;
    return Math.round(n * 100);
  }

  function currentFilters() {
    return {
      q: $("q").value.trim().toLowerCase(),
      make: $("make").value,
      model: $("model").value,
      platform: $("platform").value,
      engine: $("engine").value,
      group: $("category").value,
      type: $("type").value,
      brand: $("brand").value,
      min: readNumber("min"),
      max: readNumber("max"),
      sort: $("sort").value || "name"
    };
  }

  function matches(row, filters) {
    if (filters.make && row.make !== filters.make) return false;
    if (filters.model && row.model !== filters.model) return false;
    if (filters.platform && row.platform !== filters.platform) return false;
    if (filters.engine && row.engine !== filters.engine) return false;
    if (filters.group && row.group !== filters.group) return false;
    if (filters.type && row.category !== filters.type) return false;
    if (filters.brand && row.brand !== filters.brand) return false;
    if (!filters.q) return true;
    var tokens = filters.q.split(/\s+/);
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i] && row.hay.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function compare(a, b, sort) {
    if (sort === "price-asc" || sort === "price-desc") {
      var dir = sort === "price-asc" ? 1 : -1;
      if (a.price_cents == null && b.price_cents == null) {
        return a.name.localeCompare(b.name, "en", { sensitivity: "base", ignorePunctuation: true });
      }
      if (a.price_cents == null) return 1;
      if (b.price_cents == null) return -1;
      if (a.price_cents !== b.price_cents) return (a.price_cents - b.price_cents) * dir;
    } else if (sort === "brand") {
      var byBrand = a.brand.localeCompare(b.brand, "en", { sensitivity: "base", ignorePunctuation: true });
      if (byBrand) return byBrand;
    }
    return a.name.localeCompare(b.name, "en", { sensitivity: "base", ignorePunctuation: true });
  }

  function writeUrl(filters) {
    var params = new URLSearchParams();
    function put(key, value) {
      if (value) params.set(key, value);
    }
    put("q", $("q").value.trim());
    put("make", filters.make);
    put("model", filters.model);
    put("platform", filters.platform);
    put("engine", filters.engine);
    put("category", filters.group);
    put("type", filters.type);
    put("brand", filters.brand);
    if ($("min").value.trim() !== "") put("min", $("min").value.trim());
    if ($("max").value.trim() !== "") put("max", $("max").value.trim());
    if (filters.sort && filters.sort !== "name") put("sort", filters.sort);
    var query = params.toString();
    var path = window.location.pathname;
    history.replaceState(null, "", query ? path + "?" + query : path);
  }

  function tag(text, warn) {
    if (!text) return "";
    return '<span class="tag' + (warn ? " warn" : "") + '">' + esc(text) + "</span>";
  }

  function card(row) {
    var bits = [
      '<a class="part" href="' + esc(row.id) + '/">',
      '<span class="brand">' + esc(row.brand) + "</span>",
      '<span class="name">' + esc(row.name) + "</span>"
    ];
    if (row.pn) bits.push('<span class="pn">Part ' + esc(row.pn) + "</span>");
    bits.push('<span class="tags">' +
      tag(row.category, false) +
      tag(row.platform, yearsNote(row.platform)) +
      tag(row.years, false) +
      tag(row.engine, false) +
      "</span>");
    if (row.fitment && row.fitment !== row.name) {
      bits.push('<span class="fit">' + esc(row.fitment) + "</span>");
    }
    if (row.price) bits.push('<span class="price">' + esc(moneyText(row.price)) + "</span>");
    bits.push("</a>");
    return bits.join("");
  }

  function render() {
    var filters = currentFilters();
    var matched = [];
    var hiddenPrice = 0;
    var priceOn = filters.min != null || filters.max != null;
    for (var i = 0; i < state.rows.length; i++) {
      var row = state.rows[i];
      if (!matches(row, filters)) continue;
      if (priceOn) {
        if (row.price_cents == null) {
          hiddenPrice += 1;
          continue;
        }
        if (filters.min != null && row.price_cents < filters.min) continue;
        if (filters.max != null && row.price_cents > filters.max) continue;
      }
      matched.push(row);
    }
    matched.sort(function (a, b) { return compare(a, b, filters.sort); });
    var shown = matched.slice(0, state.limit);
    var count = $("count");
    count.textContent = matched.length.toLocaleString("en-US") + (matched.length === 1 ? " part" : " parts");
    var note = $("price-note");
    note.textContent = hiddenPrice
      ? hiddenPrice.toLocaleString("en-US") + (hiddenPrice === 1 ? " part has" : " parts have") + " no price in the catalog and " + (hiddenPrice === 1 ? "is" : "are") + " hidden while the price filter is on."
      : "";
    var results = $("results");
    results.innerHTML = shown.length
      ? shown.map(card).join("")
      : '<p class="empty">No parts match these filters.</p>';
    var more = $("more");
    if (shown.length < matched.length) {
      more.hidden = false;
      more.textContent = "Show more (" + (matched.length - shown.length).toLocaleString("en-US") + " left)";
    } else {
      more.hidden = true;
    }
    writeUrl(filters);
  }

  function schedule() {
    clearTimeout(state.timer);
    state.timer = setTimeout(function () {
      state.limit = PAGE;
      render();
    }, 80);
  }

  function applyUrl() {
    var params = new URLSearchParams(window.location.search);
    function set(id, key) {
      var value = params.get(key);
      if (value != null) $(id).value = value;
    }
    set("q", "q");
    set("make", "make");
    refill();
    set("model", "model");
    refill();
    set("platform", "platform");
    set("engine", "engine");
    set("category", "category");
    refill();
    set("type", "type");
    set("brand", "brand");
    set("min", "min");
    set("max", "max");
    set("sort", "sort");
  }

  function bind() {
    ["make", "model", "platform", "engine", "category", "type", "brand", "sort"].forEach(function (id) {
      $(id).addEventListener("change", function () {
        if (id === "make" || id === "model" || id === "category") refill();
        state.limit = PAGE;
        render();
      });
    });
    ["q", "min", "max"].forEach(function (id) {
      $(id).addEventListener("input", schedule);
    });
    $("filters").addEventListener("submit", function (event) {
      event.preventDefault();
      state.limit = PAGE;
      render();
    });
    $("clear").addEventListener("click", function () {
      ["q", "make", "model", "platform", "engine", "category", "type", "brand", "min", "max"].forEach(function (id) {
        $(id).value = "";
      });
      $("sort").value = "name";
      refill();
      state.limit = PAGE;
      render();
    });
    $("more").addEventListener("click", function () {
      state.limit += PAGE;
      render();
    });
  }

  function fail(message) {
    $("count").textContent = "Catalog unavailable";
    $("results").innerHTML = '<p class="empty">' + esc(message) + "</p>";
  }

  fetch("data/catalog.json", { credentials: "same-origin" })
    .then(function (response) {
      if (response.status === 401) {
        window.location.href = "/account.html?next=" + encodeURIComponent(location.pathname + location.search + location.hash);
        throw new Error("Sign in first.");
      }
      if (!response.ok) throw new Error("The parts index did not load.");
      return response.json();
    })
    .then(function (data) {
      if (!data || !data.rows || !data.brand) throw new Error("The parts index is missing rows.");
      state.rows = data.rows.map(function (raw) {
        var row = {
          id: raw[0],
          name: raw[1],
          pn: raw[2],
          brand: data.brand[raw[3]] || "",
          group: data.group[raw[4]] || "",
          category: data.category[raw[5]] || "",
          platform: data.platform[raw[6]] || "",
          make: data.make[raw[7]] || "",
          model: data.model[raw[8]] || "",
          years: raw[9] || "",
          engine: data.engine[raw[10]] || "",
          price: raw[11] == null ? "" : String(raw[11]),
          fitment: raw[12] || ""
        };
        row.price_cents = priceToCents(row.price);
        row.hay = [row.name, row.pn, row.brand, row.group, row.category, row.platform, row.make, row.model, row.years, row.engine, row.fitment]
          .join(" ").toLowerCase();
        return row;
      });
      optionList($("make"), uniqueSorted(state.rows, "make"), "Any make");
      optionList($("engine"), uniqueSorted(state.rows, "engine"), "Any engine");
      optionList($("category"), uniqueSorted(state.rows, "group"), "Any category");
      optionList($("brand"), uniqueSorted(state.rows, "brand"), "Any brand");
      refill();
      var brands = {};
      state.rows.forEach(function (row) { if (row.brand) brands[row.brand] = 1; });
      $("lede").textContent = state.rows.length.toLocaleString("en-US") + " parts from " +
        Object.keys(brands).length.toLocaleString("en-US") +
        " brands. Search and the filters run in the browser from the recorded catalog fields.";
      applyUrl();
      bind();
      render();
    })
    .catch(function (err) {
      fail(err && err.message ? err.message : "The parts index did not load.");
    });
})();
