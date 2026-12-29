/* Torque-style live gauge dashboard for Black Flag Tuning. */
(function () {
  "use strict";

  var P = window.BFTPids;
  var STORE = "bf_gauges_v1";
  var ACCENTS = ["#c8102e", "#ff2d2d", "#ffb020", "#3ddc97", "#7fd0ff", "#ececed", "#e6193a"];

  var elm = window.BFTElm.createElm();
  var sim = window.BFTSim.createSim();
  var live = {};
  var display = {};
  var history = {};
  var peaks = {};
  var logging = false;
  var logRows = [];
  var lastFrame = 0;
  var toastTimer = 0;
  var editingId = "";

  var THEMES = {
    blackflag: { name: "Black Flag", face: "carbon", needle: "#ff2d2d", glow: "#c8102e", faceColor: "#101114", font: "condensed" },
    night: { name: "Night glow", face: "carbon", needle: "#3ddc97", glow: "#3ddc97", faceColor: "#07140f", font: "mono" },
    ice: { name: "Ice", face: "metal", needle: "#7fd0ff", glow: "#7fd0ff", faceColor: "#10161c", font: "sans" },
    amber: { name: "Amber", face: "carbon", needle: "#ffb020", glow: "#ffb020", faceColor: "#16120a", font: "condensed" },
    steel: { name: "Brushed steel", face: "metal", needle: "#ececed", glow: "#c8102e", faceColor: "#1a1c20", font: "sans" }
  };

  var FONTS = {
    condensed: '"Arial Narrow", "Segoe UI", sans-serif',
    sans: "ui-sans-serif, system-ui, sans-serif",
    mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
  };

  var PRESETS = {
    street: {
      name: "Street / Daily",
      gauges: [
        g("rpm", "radial", "large", "RPM", "#ff2d2d"),
        g("speed", "radial", "large", "Speed", "#7fd0ff"),
        g("coolant", "digital", "medium", "Coolant", "#ffb020"),
        g("voltage", "digital", "medium", "Volts", "#3ddc97"),
        g("throttle", "bar", "medium", "Throttle", "#c8102e"),
        g("load", "bar", "medium", "Load", "#ffb020")
      ]
    },
    track: {
      name: "Track / WOT Pull",
      gauges: [
        g("rpm", "radial", "large", "RPM", "#ff2d2d"),
        g("boost", "bar", "large", "Boost", "#ffb020"),
        g("speed", "radial", "medium", "Speed", "#7fd0ff"),
        g("afr", "digital", "medium", "AFR", "#3ddc97"),
        g("timing", "spark", "medium", "Timing", "#ececed"),
        g("iat", "digital", "compact", "IAT", "#7fd0ff"),
        g("coolant", "digital", "compact", "Coolant", "#ffb020"),
        g("throttle", "bar", "medium", "Throttle", "#c8102e")
      ]
    },
    tuning: {
      name: "Tuning & Fuel Trims",
      gauges: [
        g("stft1", "digital", "medium", "STFT B1", "#3ddc97"),
        g("ltft1", "digital", "medium", "LTFT B1", "#7fd0ff"),
        g("stft2", "digital", "medium", "STFT B2", "#3ddc97"),
        g("ltft2", "digital", "medium", "LTFT B2", "#7fd0ff"),
        g("afr", "radial", "large", "AFR", "#3ddc97"),
        g("lambda", "digital", "compact", "Lambda", "#ececed"),
        g("maf", "spark", "medium", "MAF", "#ffb020"),
        g("rail", "bar", "medium", "Fuel rail", "#c8102e"),
        g("map", "spark", "medium", "MAP", "#ffb020"),
        g("rpm", "spark", "large", "RPM", "#ff2d2d")
      ]
    },
    showcase: {
      name: "Style showcase",
      gauges: [
        g("rpm", "radial", "large", "RPM", "#ff2d2d"),
        g("speed", "glow", "large", "Speed", "#7fd0ff"),
        g("boost", "bar", "medium", "Boost", "#ffb020"),
        g("throttle", "barv", "medium", "Throttle", "#c8102e"),
        g("afr", "digital", "medium", "AFR", "#3ddc97"),
        g("coolant", "tile", "compact", "Coolant", "#ffb020"),
        g("timing", "spark", "medium", "Timing", "#ececed"),
        g("rpm", "shift", "medium", "Shift", "#ff2d2d")
      ]
    }
  };

  function g(pidId, style, size, label, accent) {
    var def = P.catalogById(pidId);
    var range = P.defaultRangeForUnits(def, "imperial");
    return decorate({
      id: uid(),
      pidId: pidId,
      custom: null,
      style: style,
      size: size,
      label: label || def.short,
      min: range.min,
      max: range.max,
      warn: range.warn,
      danger: range.danger,
      accent: accent || "#c8102e",
      invertWarn: !!def.invertWarn
    });
  }

  function decorate(gauge) {
    var theme = THEMES[state && state.theme] || THEMES.blackflag;
    gauge.face = gauge.face || theme.face;
    gauge.faceColor = gauge.faceColor || theme.faceColor;
    gauge.needle = gauge.needle || gauge.accent || theme.needle;
    gauge.glow = gauge.glow || theme.glow;
    gauge.font = gauge.font || theme.font;
    gauge.unit = gauge.unit || "";
    return gauge;
  }

  function uid() {
    return "g" + Math.random().toString(36).slice(2, 9);
  }

  var state = loadState();

  function defaultState() {
    return {
      units: "imperial",
      preset: "street",
      demo: true,
      demoMode: "auto",
      gauges: PRESETS.street.gauges.map(cloneGauge),
      customPids: [],
      saved: {},
      theme: "blackflag",
      supported: []
    };
  }

  function cloneGauge(x) {
    return JSON.parse(JSON.stringify(x));
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      var base = defaultState();
      if (!parsed || !Array.isArray(parsed.gauges) || !parsed.gauges.length) return base;
      base.units = parsed.units === "metric" ? "metric" : "imperial";
      base.preset = parsed.preset || "custom";
      base.demo = parsed.demo !== false;
      base.demoMode = parsed.demoMode || "auto";
      base.gauges = parsed.gauges;
      base.customPids = Array.isArray(parsed.customPids) ? parsed.customPids : [];
      base.saved = parsed.saved && typeof parsed.saved === "object" ? parsed.saved : {};
      base.theme = THEMES[parsed.theme] ? parsed.theme : "blackflag";
      base.supported = Array.isArray(parsed.supported) ? parsed.supported : [];
      base.gauges = base.gauges.map(decorate);
      return base;
    } catch (e) {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORE, JSON.stringify({
      units: state.units,
      preset: state.preset,
      demo: state.demo,
      demoMode: state.demoMode,
      gauges: state.gauges,
      customPids: state.customPids,
      saved: state.saved,
      theme: state.theme,
      supported: state.supported
    }));
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2800);
  }

  function pidMeta(gauge) {
    if (gauge.custom) {
      return {
        id: gauge.pidId,
        pid: gauge.custom.pid,
        name: gauge.custom.name,
        short: gauge.custom.name,
        kind: "custom",
        unit: gauge.custom.unit || "",
        decimals: 2,
        invertWarn: false
      };
    }
    return P.catalogById(gauge.pidId) || P.catalogById("rpm");
  }

  function unitFor(gauge) {
    if (gauge.unit) return gauge.unit;
    var meta = pidMeta(gauge);
    if (meta.kind === "custom") return meta.unit || "";
    return P.displayUnit(meta.kind, state.units) || meta.unit;
  }

  function pidAllowed(def) {
    if (state.demo || !state.supported || !state.supported.length) return true;
    var hex = String(def.pid || "").slice(-2).toUpperCase();
    return state.supported.indexOf(hex) !== -1 || def.pid === "ATRV";
  }

  function siValue(gauge) {
    var meta = pidMeta(gauge);
    if (meta.kind === "custom") {
      var sample = live.custom && live.custom[gauge.custom.pid];
      return sample;
    }
    if (meta.id === "boost") {
      if (!Number.isFinite(live.map)) return null;
      return P.boostFromMap(live.map, live.baro);
    }
    if (meta.id === "afr") {
      if (!Number.isFinite(live.lambda)) return null;
      return live.lambda * P.STOICH_GAS;
    }
    if (meta.id === "atrv") return Number.isFinite(live.atrv) ? live.atrv : live.voltage;
    return live[meta.id];
  }

  function shownValue(gauge) {
    var meta = pidMeta(gauge);
    var si = siValue(gauge);
    if (!Number.isFinite(si)) return null;
    if (meta.kind === "custom") return si;
    return P.toDisplay(meta.kind, si, state.units);
  }

  function neededCommands() {
    var set = {};
    var needBaro = false;
    state.gauges.forEach(function (gauge) {
      var meta = pidMeta(gauge);
      if (meta.id === "boost") {
        set["010B"] = true;
        needBaro = true;
      } else if (meta.id === "afr" || meta.id === "lambda") {
        set["0144"] = true;
      } else if (meta.pid) {
        set[meta.pid] = true;
      }
    });
    if (needBaro) set["0133"] = true;
    return Object.keys(set);
  }

  function applyDecoded(cmd, raw) {
    if (cmd === "ATRV") {
      var v = P.parseAtrv(raw);
      if (v != null) live.atrv = v;
      return;
    }
    var custom = state.customPids.filter(function (c) { return c.pid === cmd; })[0];
    if (custom) {
      var bytes = P.extractMode01(raw, cmd.slice(2));
      if (!bytes) return;
      try {
        var val = P.evalFormula(custom.formula, {
          A: bytes[0] || 0,
          B: bytes[1] || 0,
          C: bytes[2] || 0,
          D: bytes[3] || 0
        });
        live.custom = live.custom || {};
        live.custom[cmd] = val;
      } catch (e) { /* bad formula stays blank */ }
      return;
    }
    var decoded = P.decodeSample(cmd, raw, { baroKpa: live.baro });
    if (!decoded) return;
    var map = {
      "010C": "rpm",
      "010D": "speed",
      "010B": "map",
      "0105": "coolant",
      "010F": "iat",
      "0111": "throttle",
      "010E": "timing",
      "0104": "load",
      "0110": "maf",
      "0106": "stft1",
      "0107": "ltft1",
      "0108": "stft2",
      "0109": "ltft2",
      "0144": "lambda",
      "0142": "voltage",
      "015C": "oil",
      "0133": "baro",
      "0123": "rail",
      "0146": "ambient"
    };
    var key = map[cmd];
    if (key) live[key] = decoded.value;
    else {
      live.custom = live.custom || {};
      live.custom[cmd] = decoded.value;
    }
    if (key === "lambda") live.afr = decoded.value * P.STOICH_GAS;
    if (key === "map") live.boost = P.boostFromMap(decoded.value, live.baro);
  }

  function applySim(snap) {
    live.rpm = snap.rpm;
    live.speed = snap.speed;
    live.map = snap.map;
    live.boost = snap.boost;
    live.coolant = snap.coolant;
    live.iat = snap.iat;
    live.throttle = snap.throttle;
    live.timing = snap.timing;
    live.load = snap.load;
    live.maf = snap.maf;
    live.stft1 = snap.stft1;
    live.ltft1 = snap.ltft1;
    live.stft2 = snap.stft2;
    live.ltft2 = snap.ltft2;
    live.lambda = snap.lambda;
    live.afr = snap.afr;
    live.voltage = snap.voltage;
    live.atrv = snap.atrv;
    live.oil = snap.oil;
    live.baro = snap.baro;
    live.rail = snap.rail;
    live.ambient = snap.ambient;
    state.customPids.forEach(function (c) {
      live.custom = live.custom || {};
      live.custom[c.pid] = snap.rpm / 100;
    });
  }

  function alertLevel(gauge, value) {
    if (!Number.isFinite(value)) return "";
    if (gauge.invertWarn) {
      if (gauge.danger != null && value <= gauge.danger) return "danger";
      if (gauge.warn != null && value <= gauge.warn) return "warn";
      return "";
    }
    if (gauge.danger != null && value >= gauge.danger) return "danger";
    if (gauge.warn != null && value >= gauge.warn) return "warn";
    return "";
  }

  function polar(cx, cy, r, angle) {
    var a = (angle - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }

  function arcPath(cx, cy, r, start, end) {
    var s = polar(cx, cy, r, end);
    var e = polar(cx, cy, r, start);
    var large = end - start <= 180 ? "0" : "1";
    return "M " + s.x + " " + s.y + " A " + r + " " + r + " 0 " + large + " 0 " + e.x + " " + e.y;
  }

  function redlineT(gauge) {
    var min = Number(gauge.min);
    var max = Number(gauge.max);
    if (gauge.danger == null) return 0.84;
    return P.clamp((gauge.danger - min) / (max - min || 1), 0, 1);
  }

  function renderRadial(gauge, value) {
    return window.BFTPremium.markup("dash-" + gauge.id, {
      face: gauge.face,
      glow: gauge.glow || gauge.accent,
      needle: gauge.needle || gauge.accent,
      unit: unitFor(gauge),
      redline: redlineT(gauge),
      ticks: gauge.size === "compact" ? 8 : 10
    });
  }

  function renderBar(gauge, value) {
    var min = Number(gauge.min);
    var max = Number(gauge.max);
    var t = Number.isFinite(value) ? P.clamp((value - min) / (max - min || 1), 0, 1) : 0;
    var warnT = gauge.warn != null ? P.clamp((gauge.warn - min) / (max - min || 1), 0, 1) : 1;
    var vertical = gauge.style === "barv";
    return '<div class="bar-track' + (vertical ? " vertical" : "") + '"><i class="bar-fill" style="' +
      (vertical ? "height:" : "width:") + (t * 100).toFixed(1) + "%;background:" + (gauge.needle || gauge.accent) + '"></i>' +
      '<b class="bar-warn" style="' + (vertical ? "bottom:" : "left:") + (warnT * 100).toFixed(1) + '%"></b></div>';
  }

  function renderShift(gauge, value) {
    var min = Number(gauge.min);
    var max = Number(gauge.max);
    var t = Number.isFinite(value) ? P.clamp((value - min) / (max - min || 1), 0, 1) : 0;
    var html = '<div class="shift-row">';
    for (var i = 0; i < 12; i += 1) {
      var on = t >= (i + 1) / 12;
      var hot = i > 8;
      html += '<i class="shift-led' + (on ? " on" : "") + (hot ? " hot" : "") + '" style="--led:' + (hot ? "#ff2d2d" : (gauge.glow || gauge.accent)) + '"></i>';
    }
    return html + "</div>";
  }

  function renderSpark(gauge) {
    var pts = history[gauge.id] || [];
    if (pts.length < 2) return '<svg class="spark" viewBox="0 0 120 36"></svg>';
    var min = Number(gauge.min);
    var max = Number(gauge.max);
    var d = pts.map(function (v, i) {
      var x = (i / (pts.length - 1)) * 120;
      var y = 34 - P.clamp((v - min) / (max - min || 1), 0, 1) * 32;
      return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ");
    return '<svg class="spark" viewBox="0 0 120 36"><path d="' + d + '" fill="none" stroke="' + gauge.accent + '" stroke-width="2"/></svg>';
  }

  function gaugeHtml(gauge) {
    var meta = pidMeta(gauge);
    var value = display[gauge.id];
    var text = P.formatValue(value, meta.decimals);
    var unit = unitFor(gauge);
    var level = alertLevel(gauge, value);
    var peak = peaks[gauge.id] || {};
    var body = "";
    if (gauge.style === "radial" || gauge.style === "glow") body = renderRadial(gauge, value);
    else if (gauge.style === "bar" || gauge.style === "barv") body = renderBar(gauge, value);
    else if (gauge.style === "spark") body = renderSpark(gauge);
    else if (gauge.style === "shift") body = renderShift(gauge, value);
    var extra = "";
    if (meta.kind === "boost" && state.units !== "metric" && Number.isFinite(value) && value < 0) {
      extra = '<span class="vac">' + P.vacuumInHg(P.fromDisplay("boost", value, state.units)).toFixed(1) + " inHg vac</span>";
    }
    var peakLine = gauge.style === "digital"
      ? '<span class="peaks">min ' + P.formatValue(peak.min, meta.decimals) + " · max " + P.formatValue(peak.max, meta.decimals) + "</span>"
      : "";
    return '<article class="gauge size-' + gauge.size + " style-" + gauge.style + " face-" + (gauge.face || "carbon") + (level ? " alert-" + level : "") + '" data-id="' + gauge.id + '" style="--accent:' + (gauge.needle || gauge.accent) + ";--glow:" + (gauge.glow || gauge.accent) + ";--face:" + (gauge.faceColor || "#101114") + ";font-family:" + (FONTS[gauge.font] || FONTS.sans) + '">' +
      '<header><b>' + esc(gauge.label) + "</b><span>" + esc(unit) + "</span></header>" +
      body +
      '<div class="readout"><strong>' + text + "</strong>" + extra + peakLine + "</div>" +
      '<div class="gauge-tools">' +
        '<button type="button" data-act="edit" data-id="' + gauge.id + '">Edit</button>' +
        '<button type="button" data-act="left" data-id="' + gauge.id + '">←</button>' +
        '<button type="button" data-act="right" data-id="' + gauge.id + '">→</button>' +
        '<button type="button" data-act="remove" data-id="' + gauge.id + '">Remove</button>' +
      "</div></article>";
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderGrid() {
    document.getElementById("grid").innerHTML = state.gauges.map(gaugeHtml).join("") ||
      '<p class="empty">No gauges yet. Add one, or load a preset.</p>';
  }

  function paintLive() {
    state.gauges.forEach(function (gauge) {
      var card = document.querySelector('.gauge[data-id="' + gauge.id + '"]');
      if (!card) return;
      var meta = pidMeta(gauge);
      var value = display[gauge.id];
      var strong = card.querySelector(".readout strong");
      if (strong) strong.textContent = P.formatValue(value, meta.decimals);
      var level = alertLevel(gauge, value);
      card.classList.toggle("alert-warn", level === "warn");
      card.classList.toggle("alert-danger", level === "danger");
      if (gauge.style === "radial" || gauge.style === "glow") {
        var peak = peaks[gauge.id] && peaks[gauge.id].max;
        if (window.BFTPremium) BFTPremium.set("dash-" + gauge.id, value, gauge.min, gauge.max, peak);
      } else if (gauge.style === "bar" || gauge.style === "barv") {
        var fill = card.querySelector(".bar-fill");
        if (fill && Number.isFinite(value)) {
          var t = P.clamp((value - gauge.min) / (gauge.max - gauge.min || 1), 0, 1);
          if (gauge.style === "barv") fill.style.height = (t * 100).toFixed(1) + "%";
          else fill.style.width = (t * 100).toFixed(1) + "%";
        }
      } else if (gauge.style === "shift") {
        var leds = card.querySelectorAll(".shift-led");
        var st = Number.isFinite(value) ? P.clamp((value - gauge.min) / (gauge.max - gauge.min || 1), 0, 1) : 0;
        leds.forEach(function (led, i) { led.classList.toggle("on", st >= (i + 1) / 12); });
      } else if (gauge.style === "spark") {
        var spark = card.querySelector("svg.spark");
        if (spark) {
          var hold = document.createElement("div");
          hold.innerHTML = renderSpark(gauge);
          spark.replaceWith(hold.firstChild);
        }
      }
      if (gauge.style === "digital") {
        var peaksEl = card.querySelector(".peaks");
        var peak = peaks[gauge.id] || {};
        if (peaksEl) peaksEl.textContent = "min " + P.formatValue(peak.min, meta.decimals) + " · max " + P.formatValue(peak.max, meta.decimals);
      }
    });
  }

  function updateConnectionUi() {
    var snap = elm.snapshot();
    var pill = document.getElementById("conn");
    var info = document.getElementById("adapter-info");
    var caps = elm.support();
    if (state.demo) {
      pill.textContent = "Demo · " + sim.getPhase();
      pill.className = "pill demo";
    } else if (snap.connected) {
      pill.textContent = snap.status === "live" ? "Live" : snap.status;
      pill.className = "pill live";
    } else {
      pill.textContent = "Disconnected";
      pill.className = "pill";
    }
    var bits = [];
    if (snap.adapter) bits.push(snap.adapter);
    if (snap.protocol) bits.push(snap.protocol);
    if (snap.voltage != null) bits.push(snap.voltage.toFixed(1) + " V");
    if (snap.error) bits.push(snap.error);
    info.textContent = bits.join(" · ") || (caps.bluetooth || caps.serial ? "Pair a BLE ELM327, or use USB / classic serial." : "This browser cannot talk to an adapter. Demo mode still runs.");
    document.getElementById("btn-ble").disabled = !caps.bluetooth;
    document.getElementById("btn-serial").disabled = !caps.serial;
    document.getElementById("btn-drop").disabled = !snap.connected;
    var note = document.getElementById("browser-note");
    if (!caps.bluetooth && !caps.serial) {
      note.hidden = false;
      note.textContent = "This browser cannot open Web Bluetooth or Web Serial. iPhone Safari needs Bluefy for BLE. Demo mode still lets you build and preview the dash.";
    } else if (!caps.bluetooth) {
      note.hidden = false;
      note.textContent = "Web Bluetooth is missing here. USB or paired classic-Bluetooth serial still works in desktop Chrome or Edge. Demo mode is on until you connect.";
    } else if (!caps.serial) {
      note.hidden = false;
      note.textContent = "Web Serial is not in this browser. BLE ELM327 adapters still work. Classic Bluetooth SPP needs desktop Chrome or Edge.";
    } else {
      note.hidden = true;
    }
  }

  function fillPresetSelect() {
    var sel = document.getElementById("preset");
    var html = '<option value="street">Street / Daily</option><option value="track">Track / WOT Pull</option><option value="tuning">Tuning &amp; Fuel Trims</option><option value="showcase">Style showcase</option>';
    Object.keys(state.saved).forEach(function (name) {
      html += '<option value="saved:' + esc(name) + '">' + esc(name) + "</option>";
    });
    html += '<option value="custom">Custom layout</option>';
    sel.innerHTML = html;
    sel.value = state.preset.indexOf("saved:") === 0 || PRESETS[state.preset] ? state.preset : "custom";
  }

  function applyTheme(key) {
    var theme = THEMES[key] || THEMES.blackflag;
    state.theme = THEMES[key] ? key : "blackflag";
    state.gauges = state.gauges.map(function (gauge) {
      gauge.face = theme.face;
      gauge.faceColor = theme.faceColor;
      gauge.needle = theme.needle;
      gauge.glow = theme.glow;
      gauge.font = theme.font;
      gauge.accent = theme.needle;
      return gauge;
    });
    saveState();
    renderGrid();
    toast(theme.name + " theme applied");
  }

  async function saveAccountLayout() {
    var res = await fetch("/api/gauge-layout", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        layout: {
          units: state.units,
          preset: state.preset,
          gauges: state.gauges,
          customPids: state.customPids,
          saved: state.saved,
          theme: state.theme
        }
      })
    });
    var data = await res.json().catch(function () { return {}; });
    if (res.status === 401) {
      location.href = "/account?next=" + encodeURIComponent("/gauges/");
      return;
    }
    toast(res.ok ? "Layout saved to your account" : (data.error || "Could not save layout"));
  }

  async function loadAccountLayout() {
    var res = await fetch("/api/gauge-layout", { credentials: "same-origin" });
    var data = await res.json().catch(function () { return {}; });
    if (res.status === 401) {
      location.href = "/account?next=" + encodeURIComponent("/gauges/");
      return;
    }
    if (!data.layout || !Array.isArray(data.layout.gauges)) {
      toast("No account layout saved yet");
      return;
    }
    state.gauges = data.layout.gauges.map(decorate);
    state.customPids = Array.isArray(data.layout.customPids) ? data.layout.customPids : state.customPids;
    state.saved = data.layout.saved && typeof data.layout.saved === "object" ? data.layout.saved : state.saved;
    if (data.layout.units === "metric" || data.layout.units === "imperial") state.units = data.layout.units;
    if (THEMES[data.layout.theme]) state.theme = data.layout.theme;
    state.preset = data.layout.preset || "custom";
    saveState();
    document.getElementById("units").value = state.units;
    document.getElementById("theme").value = state.theme;
    fillPresetSelect();
    renderGrid();
    toast("Account layout loaded");
  }

  function applyPreset(key) {
    if (PRESETS[key]) {
      state.gauges = PRESETS[key].gauges.map(function (x) {
        var copy = cloneGauge(x);
        copy.id = uid();
        return copy;
      });
      if (state.units === "metric") convertAllRanges("imperial", "metric");
      state.preset = key;
    } else if (key.indexOf("saved:") === 0) {
      var name = key.slice(6);
      if (state.saved[name]) {
        state.gauges = state.saved[name].map(cloneGauge);
        state.preset = key;
      }
    }
    peaks = {};
    history = {};
    saveState();
    fillPresetSelect();
    renderGrid();
  }

  function convertAllRanges(fromUnits, toUnits) {
    if (fromUnits === toUnits) return;
    state.gauges.forEach(function (gauge) {
      var meta = pidMeta(gauge);
      if (meta.kind === "custom") return;
      gauge.min = P.toDisplay(meta.kind, P.fromDisplay(meta.kind, gauge.min, fromUnits), toUnits);
      gauge.max = P.toDisplay(meta.kind, P.fromDisplay(meta.kind, gauge.max, fromUnits), toUnits);
      if (gauge.warn != null) gauge.warn = P.toDisplay(meta.kind, P.fromDisplay(meta.kind, gauge.warn, fromUnits), toUnits);
      if (gauge.danger != null) gauge.danger = P.toDisplay(meta.kind, P.fromDisplay(meta.kind, gauge.danger, fromUnits), toUnits);
    });
  }

  function openModal(id) {
    editingId = id || "";
    var modal = document.getElementById("modal");
    var gauge = state.gauges.filter(function (x) { return x.id === editingId; })[0];
    document.getElementById("modal-title").textContent = gauge ? "Customize gauge" : "Add gauge";
    var pidOptions = P.CATALOG.filter(pidAllowed).map(function (p) {
      return '<option value="' + p.id + '"' + (gauge && gauge.pidId === p.id ? " selected" : "") + ">" + esc(p.name) + " · " + p.pid + "</option>";
    }).join("");
    state.customPids.forEach(function (c) {
      pidOptions += '<option value="custom:' + esc(c.pid) + '"' + (gauge && gauge.custom && gauge.custom.pid === c.pid ? " selected" : "") + ">" + esc(c.name) + " · " + c.pid + "</option>";
    });
    document.getElementById("modal-body").innerHTML =
      '<label>PID<select id="f-pid">' + pidOptions + "</select></label>" +
      '<label>Label<input id="f-label" value="' + esc(gauge ? gauge.label : "") + '"></label>' +
      '<label>Style<select id="f-style">' +
        opt("radial", "Analog sweep dial", gauge && gauge.style) +
        opt("glow", "White-face glow", gauge && gauge.style) +
        opt("bar", "Horizontal bar", gauge && gauge.style) +
        opt("barv", "Vertical bar", gauge && gauge.style) +
        opt("digital", "Digital readout", gauge && gauge.style) +
        opt("tile", "Big-number tile", gauge && gauge.style) +
        opt("spark", "Sparkline / trend", gauge && gauge.style) +
        opt("shift", "LED shift light", gauge && gauge.style) +
      "</select></label>" +
      '<label>Size<select id="f-size">' +
        opt("compact", "Compact", gauge && gauge.size) +
        opt("medium", "Medium", gauge && gauge.size) +
        opt("large", "Large", gauge && gauge.size) +
      "</select></label>" +
      '<div class="pair"><label>Min<input id="f-min" type="number" step="any" value="' + (gauge ? gauge.min : 0) + '"></label>' +
      '<label>Max<input id="f-max" type="number" step="any" value="' + (gauge ? gauge.max : 100) + '"></label></div>' +
      '<div class="pair"><label>Warning<input id="f-warn" type="number" step="any" value="' + (gauge && gauge.warn != null ? gauge.warn : "") + '"></label>' +
      '<label>Redline / danger<input id="f-danger" type="number" step="any" value="' + (gauge && gauge.danger != null ? gauge.danger : "") + '"></label></div>' +
      '<div class="pair"><label>Face color<input id="f-face" type="color" value="' + esc((gauge && gauge.faceColor) || "#101114") + '"></label>' +
      '<label>Needle color<input id="f-needle" type="color" value="' + esc((gauge && (gauge.needle || gauge.accent)) || "#ff2d2d") + '"></label></div>' +
      '<div class="pair"><label>Glow / backlight<input id="f-glow" type="color" value="' + esc((gauge && gauge.glow) || "#c8102e") + '"></label>' +
      '<label>Face<select id="f-material">' + opt("carbon", "Dark carbon", gauge && gauge.face) + opt("metal", "Brushed metal", gauge && gauge.face) + "</select></label></div>" +
      '<div class="pair"><label>Font<select id="f-font">' + opt("condensed", "Condensed", gauge && gauge.font) + opt("sans", "Sans", gauge && gauge.font) + opt("mono", "Mono", gauge && gauge.font) + "</select></label>" +
      '<label>Units<input id="f-unit" value="' + esc(gauge && gauge.unit ? gauge.unit : "") + '" placeholder="mph, psi, °F"></label></div>' +
      '<details class="custom-pid"><summary>Custom user PID</summary>' +
      '<div class="pair"><label>Mode<input id="f-mode" value="01" maxlength="2"></label><label>PID hex<input id="f-pidhex" placeholder="0C" maxlength="2"></label></div>' +
      '<label>Name<input id="f-cname" placeholder="Custom PID"></label>' +
      '<label>Unit<input id="f-cunit" placeholder="%"></label>' +
      '<label>Formula<input id="f-formula" placeholder="(A*256+B)/4"></label>' +
      '<p class="hint">Safe math only: A–D bytes, numbers, + − × ÷ % and parentheses.</p>' +
      '<button type="button" class="ghost" id="save-custom">Save custom PID</button></details>';
    modal.hidden = false;
    if (!gauge) fillDefaultsFromPid();
    document.getElementById("f-pid").addEventListener("change", fillDefaultsFromPid);
    document.getElementById("save-custom").addEventListener("click", saveCustomPid);
  }

  function opt(value, label, current) {
    return '<option value="' + value + '"' + (current === value ? " selected" : "") + ">" + label + "</option>";
  }

  function fillDefaultsFromPid() {
    var pid = document.getElementById("f-pid").value;
    if (pid.indexOf("custom:") === 0) return;
    var def = P.catalogById(pid);
    if (!def) return;
    var range = P.defaultRangeForUnits(def, state.units);
    if (!document.getElementById("f-label").value) document.getElementById("f-label").value = def.short;
    document.getElementById("f-min").value = range.min;
    document.getElementById("f-max").value = range.max;
    document.getElementById("f-warn").value = range.warn;
    document.getElementById("f-danger").value = range.danger;
  }

  function saveCustomPid() {
    var mode = document.getElementById("f-mode").value;
    var pidHex = document.getElementById("f-pidhex").value;
    var pid = P.normalizePid(mode, pidHex);
    var name = document.getElementById("f-cname").value.trim() || "Custom";
    var unit = document.getElementById("f-cunit").value.trim();
    var formula = document.getElementById("f-formula").value.trim() || "A";
    if (!pid) { toast("Mode and PID must be hex bytes."); return; }
    try { P.evalFormula(formula, { A: 1, B: 2, C: 3, D: 4 }); }
    catch (e) { toast(e.message); return; }
    state.customPids = state.customPids.filter(function (c) { return c.pid !== pid; });
    state.customPids.push({ pid: pid, name: name, unit: unit, formula: formula });
    saveState();
    toast("Custom PID saved");
    openModal(editingId);
    document.getElementById("f-pid").value = "custom:" + pid;
  }

  function closeModal() {
    document.getElementById("modal").hidden = true;
    editingId = "";
  }

  function saveModal() {
    var pidVal = document.getElementById("f-pid").value;
    var custom = null;
    var pidId = pidVal;
    if (pidVal.indexOf("custom:") === 0) {
      var hex = pidVal.slice(7);
      custom = state.customPids.filter(function (c) { return c.pid === hex; })[0];
      pidId = "custom-" + hex;
    }
    var next = {
      id: editingId || uid(),
      pidId: pidId,
      custom: custom,
      style: document.getElementById("f-style").value,
      size: document.getElementById("f-size").value,
      label: document.getElementById("f-label").value.trim() || "Gauge",
      min: Number(document.getElementById("f-min").value),
      max: Number(document.getElementById("f-max").value),
      warn: numOrNull(document.getElementById("f-warn").value),
      danger: numOrNull(document.getElementById("f-danger").value),
      accent: document.getElementById("f-needle").value,
      needle: document.getElementById("f-needle").value,
      glow: document.getElementById("f-glow").value,
      face: document.getElementById("f-material").value === "metal" ? "metal" : "carbon",
      faceColor: document.getElementById("f-face").value,
      font: document.getElementById("f-font").value,
      unit: document.getElementById("f-unit").value.trim(),
      invertWarn: !custom && !!(P.catalogById(pidId) && P.catalogById(pidId).invertWarn)
    };
    if (editingId) {
      state.gauges = state.gauges.map(function (x) { return x.id === editingId ? next : x; });
    } else {
      state.gauges.push(next);
    }
    state.preset = "custom";
    saveState();
    fillPresetSelect();
    renderGrid();
    closeModal();
  }

  function numOrNull(v) {
    if (v === "" || v == null) return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function moveGauge(id, dir) {
    var i = state.gauges.findIndex(function (x) { return x.id === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.gauges.length) return;
    var tmp = state.gauges[i];
    state.gauges[i] = state.gauges[j];
    state.gauges[j] = tmp;
    state.preset = "custom";
    saveState();
    fillPresetSelect();
    renderGrid();
  }

  function exportJson() {
    var blob = new Blob([JSON.stringify({
      units: state.units,
      gauges: state.gauges,
      customPids: state.customPids,
      saved: state.saved
    }, null, 2)], { type: "application/json" });
    download(blob, "black-flag-gauges.json");
  }

  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.gauges)) throw new Error("That file is not a gauge layout.");
        state.gauges = data.gauges.map(decorate);
        state.customPids = Array.isArray(data.customPids) ? data.customPids : state.customPids;
        state.saved = data.saved && typeof data.saved === "object" ? data.saved : state.saved;
        if (data.units === "metric" || data.units === "imperial") state.units = data.units;
        state.preset = "custom";
        saveState();
        document.getElementById("units").value = state.units;
        fillPresetSelect();
        renderGrid();
        toast("Layout imported");
      } catch (e) {
        toast(e.message || "Could not import that file");
      }
    };
    reader.readAsText(file);
  }

  function download(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function toggleLog() {
    logging = !logging;
    document.getElementById("btn-log").textContent = logging ? "Stop log" : "Start log";
    if (logging) {
      logRows = [];
      toast("Datalog started");
    } else {
      toast(logRows.length ? "Datalog stopped" : "No samples captured");
    }
    document.getElementById("btn-csv").disabled = logging || !logRows.length;
  }

  function downloadCsv() {
    if (!logRows.length) return;
    var keys = neededCommands();
    var header = ["timestamp"].concat(state.gauges.map(function (g) { return g.label; }));
    var lines = [header.join(",")];
    logRows.forEach(function (row) {
      lines.push([row.t].concat(row.vals.map(csvCell)).join(","));
    });
    download(new Blob([lines.join("\n")], { type: "text/csv" }), "black-flag-datalog.csv");
  }

  function csvCell(v) {
    if (v == null || v === "") return "";
    var s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function captureLog() {
    if (!logging) return;
    logRows.push({
      t: new Date().toISOString(),
      vals: state.gauges.map(function (g) { return shownValue(g); })
    });
  }

  function resumeDemoIfIdle() {
    if (elm.snapshot().connected) return;
    state.demo = true;
    document.getElementById("demo").checked = true;
    saveState();
  }

  async function liveAllowed() {
    if (window.BFTWorkbench && typeof window.BFTWorkbench.ensureLive === "function") {
      return window.BFTWorkbench.ensureLive();
    }
    return true;
  }

  async function scanSupported() {
    var found = [];
    var bases = ["00", "20", "40", "60"];
    for (var i = 0; i < bases.length; i += 1) {
      try {
        var raw = await elm.send("01" + bases[i], 2000);
        found = found.concat(P.parseSupported(raw, bases[i]));
      } catch (e) { /* a missing bank just ends the list */ }
    }
    state.supported = found;
    saveState();
    if (found.length) toast(found.length + " PIDs reported by the ECU");
  }

  async function connectBle() {
    if (!(await liveAllowed())) return;
    try {
      elm.stopPolling();
      await elm.connectBluetooth();
      state.demo = false;
      document.getElementById("demo").checked = false;
      saveState();
      updateConnectionUi();
      toast("Adapter ready");
      await scanSupported();
      elm.startPolling(neededCommands, function (cmd, raw) { applyDecoded(cmd, raw); });
    } catch (e) {
      resumeDemoIfIdle();
      if (e && (e.name === "NotFoundError" || e.name === "AbortError")) {
        updateConnectionUi();
        return;
      }
      toast(e.message || "Could not connect");
      updateConnectionUi();
    }
  }

  async function connectSerial() {
    if (!(await liveAllowed())) return;
    try {
      elm.stopPolling();
      await elm.connectSerial();
      state.demo = false;
      document.getElementById("demo").checked = false;
      saveState();
      updateConnectionUi();
      toast("Serial adapter ready");
      await scanSupported();
      elm.startPolling(neededCommands, function (cmd, raw) { applyDecoded(cmd, raw); });
    } catch (e) {
      resumeDemoIfIdle();
      if (e && (e.name === "NotFoundError" || e.name === "AbortError" || e.name === "NotAllowedError")) {
        updateConnectionUi();
        return;
      }
      toast(e.message || "Could not open serial");
      updateConnectionUi();
    }
  }

  async function disconnect() {
    elm.stopPolling();
    await elm.disconnect();
    updateConnectionUi();
  }

  function tick(now) {
    var dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    if (state.demo) {
      sim.setMode(state.demoMode);
      sim.step(dt);
      applySim(sim.snapshot());
    }
    state.gauges.forEach(function (gauge) {
      var target = shownValue(gauge);
      var cur = display[gauge.id];
      if (!Number.isFinite(target)) {
        display[gauge.id] = target;
        return;
      }
      if (!Number.isFinite(cur)) display[gauge.id] = target;
      else display[gauge.id] = cur + (target - cur) * (1 - Math.pow(0.001, dt));
      var v = display[gauge.id];
      history[gauge.id] = (history[gauge.id] || []).concat([v]).slice(-60);
      var peak = peaks[gauge.id] || { min: v, max: v };
      peak.min = Math.min(peak.min, v);
      peak.max = Math.max(peak.max, v);
      peaks[gauge.id] = peak;
    });
    paintLive();
    if (state.demo) updateConnectionUi();
    requestAnimationFrame(tick);
  }

  function bind() {
    document.getElementById("demo").checked = state.demo;
    document.getElementById("demo-mode").value = state.demoMode;
    document.getElementById("units").value = state.units;
    if (document.getElementById("theme")) document.getElementById("theme").value = state.theme || "blackflag";
    fillPresetSelect();
    renderGrid();
    updateConnectionUi();

    document.getElementById("demo").addEventListener("change", function (ev) {
      state.demo = ev.target.checked;
      if (state.demo) {
        elm.stopPolling();
      } else if (elm.snapshot().connected) {
        elm.startPolling(neededCommands, function (cmd, raw) { applyDecoded(cmd, raw); });
      }
      saveState();
      updateConnectionUi();
    });
    document.getElementById("demo-mode").addEventListener("change", function (ev) {
      state.demoMode = ev.target.value;
      saveState();
    });
    document.getElementById("units").addEventListener("change", function (ev) {
      var next = ev.target.value === "metric" ? "metric" : "imperial";
      convertAllRanges(state.units, next);
      state.units = next;
      saveState();
      renderGrid();
    });
    document.getElementById("preset").addEventListener("change", function (ev) {
      applyPreset(ev.target.value);
    });
    document.getElementById("theme").addEventListener("change", function (ev) {
      applyTheme(ev.target.value);
    });
    document.getElementById("btn-account").addEventListener("click", saveAccountLayout);
    document.getElementById("btn-load-account").addEventListener("click", loadAccountLayout);
    document.getElementById("btn-add").addEventListener("click", function () { openModal(""); });
    document.getElementById("btn-ble").addEventListener("click", connectBle);
    document.getElementById("btn-serial").addEventListener("click", connectSerial);
    document.getElementById("btn-drop").addEventListener("click", disconnect);
    document.getElementById("btn-save").addEventListener("click", function () {
      var name = prompt("Save this layout as", "My dash");
      if (!name) return;
      state.saved[name] = state.gauges.map(cloneGauge);
      state.preset = "saved:" + name;
      saveState();
      fillPresetSelect();
      toast("Layout saved");
    });
    document.getElementById("btn-export").addEventListener("click", exportJson);
    document.getElementById("import-file").addEventListener("change", function (ev) {
      if (ev.target.files && ev.target.files[0]) importJson(ev.target.files[0]);
      ev.target.value = "";
    });
    document.getElementById("btn-log").addEventListener("click", toggleLog);
    document.getElementById("btn-csv").addEventListener("click", downloadCsv);
    document.getElementById("btn-reset-peaks").addEventListener("click", function () { peaks = {}; toast("Peak hold reset"); });
    document.getElementById("modal-cancel").addEventListener("click", closeModal);
    document.getElementById("modal-save").addEventListener("click", saveModal);
    document.getElementById("grid").addEventListener("click", function (ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      var act = btn.getAttribute("data-act");
      if (act === "edit") openModal(id);
      if (act === "left") moveGauge(id, -1);
      if (act === "right") moveGauge(id, 1);
      if (act === "remove") {
        state.gauges = state.gauges.filter(function (x) { return x.id !== id; });
        state.preset = "custom";
        saveState();
        fillPresetSelect();
        renderGrid();
      }
    });
    elm.onChange(updateConnectionUi);
    elm.setDisconnectHandler(function (msg) {
      toast(msg || "Adapter disconnected");
      updateConnectionUi();
    });
    setInterval(captureLog, 250);
  }

  window.BFTDash = {
    elm: elm,
    sim: sim,
    toast: toast,
    isDemo: function () { return state.demo; },
    getLive: function () { return live; },
    connectBle: connectBle,
    connectSerial: connectSerial
  };

  bind();
  requestAnimationFrame(tick);
})();
