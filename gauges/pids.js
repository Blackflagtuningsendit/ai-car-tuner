/* SAE J1979 Mode 01 PID library, unit conversion, and a safe formula parser.
   Browser: window.BFTPids. Node tests: module.exports. */
(function (root) {
  "use strict";

  var STOICH_GAS = 14.7;

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function hexByte(n) {
    return (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
  }

  function normalizePid(mode, pid) {
    var m = String(mode || "01").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
    var p = String(pid || "").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
    if (m.length === 1) m = "0" + m;
    if (p.length === 1) p = "0" + p;
    if (m.length !== 2 || p.length !== 2) return "";
    return m + p;
  }

  function parseHexBytes(raw) {
    var clean = String(raw || "").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
    var bytes = [];
    for (var i = 0; i + 1 < clean.length; i += 2) {
      bytes.push(parseInt(clean.slice(i, i + 2), 16));
    }
    return bytes;
  }

  function extractMode01(raw, pidHex) {
    var clean = String(raw || "").replace(/[\s>\r\n]/g, "").toUpperCase();
    if (!clean || /NODATA|UNABLE|ERROR|STOPPED|CANERROR|\?/.test(clean)) return null;
    var needle = "41" + String(pidHex || "").toUpperCase();
    var i = clean.indexOf(needle);
    if (i < 0) return null;
    var data = clean.slice(i + 4);
    var bytes = parseHexBytes(data);
    if (!bytes.length) return null;
    return bytes;
  }

  function parseAtrv(raw) {
    var m = String(raw || "").match(/([0-9]+(?:\.[0-9]+)?)\s*V/i);
    if (!m) return null;
    var v = Number(m[1]);
    return Number.isFinite(v) ? v : null;
  }

  /* Recursive-descent parser: numbers, A-D, + - * / %, parentheses, unary minus. */
  function evalFormula(expr, vars) {
    var src = String(expr || "").trim();
    if (!src) throw new Error("Formula is empty.");
    if (src.length > 80) throw new Error("Formula is too long.");
    if (!/^[0-9A-Da-d+\-*/%().\s]+$/.test(src)) {
      throw new Error("Formula may only use A–D, numbers, and + − × ÷ % ( ).");
    }
    var i = 0;
    function peek() { return src.charAt(i); }
    function skip() { while (src.charAt(i) === " ") i += 1; }
    function parseExpr() {
      var v = parseTerm();
      skip();
      while (peek() === "+" || peek() === "-") {
        var op = peek();
        i += 1;
        var r = parseTerm();
        v = op === "+" ? v + r : v - r;
        skip();
      }
      return v;
    }
    function parseTerm() {
      var v = parseFactor();
      skip();
      while (peek() === "*" || peek() === "/" || peek() === "%") {
        var op = peek();
        i += 1;
        var r = parseFactor();
        if ((op === "/" || op === "%") && r === 0) throw new Error("Division by zero.");
        if (op === "*") v *= r;
        else if (op === "/") v /= r;
        else v %= r;
        skip();
      }
      return v;
    }
    function parseFactor() {
      skip();
      if (peek() === "+") { i += 1; return parseFactor(); }
      if (peek() === "-") { i += 1; return -parseFactor(); }
      if (peek() === "(") {
        i += 1;
        var v = parseExpr();
        skip();
        if (peek() !== ")") throw new Error("Missing closing parenthesis.");
        i += 1;
        return v;
      }
      var ch = peek();
      if (/[A-Da-d]/.test(ch)) {
        i += 1;
        var key = ch.toUpperCase();
        var n = vars && vars[key];
        if (!Number.isFinite(n)) n = 0;
        return n;
      }
      if (/[0-9.]/.test(ch)) {
        var start = i;
        while (/[0-9.]/.test(peek())) i += 1;
        var num = Number(src.slice(start, i));
        if (!Number.isFinite(num)) throw new Error("Bad number in formula.");
        return num;
      }
      throw new Error("Unexpected character in formula.");
    }
    var result = parseExpr();
    skip();
    if (i < src.length) throw new Error("Unexpected trailing formula text.");
    if (!Number.isFinite(result)) throw new Error("Formula did not return a number.");
    return result;
  }

  function cToF(c) { return c * 9 / 5 + 32; }
  function fToC(f) { return (f - 32) * 5 / 9; }
  function kphToMph(k) { return k * 0.621371; }
  function mphToKph(m) { return m / 0.621371; }
  function kpaToPsi(k) { return k * 0.1450377377; }
  function psiToKpa(p) { return p / 0.1450377377; }
  function kpaToInHg(k) { return k * 0.2952998307; }

  var CATALOG = [
    { id: "rpm", pid: "010C", name: "Engine RPM", short: "RPM", kind: "rpm", unit: "rpm", min: 0, max: 8000, warn: 6200, danger: 6800, decimals: 0, bytes: 2 },
    { id: "speed", pid: "010D", name: "Vehicle speed", short: "Speed", kind: "speed", unit: "km/h", min: 0, max: 160, warn: 120, danger: 145, decimals: 0, bytes: 1 },
    { id: "map", pid: "010B", name: "Intake manifold pressure", short: "MAP", kind: "pressure", unit: "kPa", min: 0, max: 255, warn: 200, danger: 240, decimals: 0, bytes: 1 },
    { id: "boost", pid: "010B", name: "Boost / vacuum", short: "Boost", kind: "boost", unit: "kPa", min: -70, max: 150, warn: 90, danger: 120, decimals: 1, bytes: 1, derived: true },
    { id: "coolant", pid: "0105", name: "Coolant temperature", short: "Coolant", kind: "temp", unit: "°C", min: -20, max: 130, warn: 105, danger: 115, decimals: 0, bytes: 1 },
    { id: "iat", pid: "010F", name: "Intake air temperature", short: "IAT", kind: "temp", unit: "°C", min: -20, max: 80, warn: 55, danger: 70, decimals: 0, bytes: 1 },
    { id: "throttle", pid: "0111", name: "Throttle position", short: "Throttle", kind: "pct", unit: "%", min: 0, max: 100, warn: 90, danger: 98, decimals: 1, bytes: 1 },
    { id: "timing", pid: "010E", name: "Timing advance", short: "Timing", kind: "deg", unit: "°", min: -20, max: 60, warn: 40, danger: 50, decimals: 1, bytes: 1 },
    { id: "load", pid: "0104", name: "Engine load", short: "Load", kind: "pct", unit: "%", min: 0, max: 100, warn: 85, danger: 95, decimals: 1, bytes: 1 },
    { id: "maf", pid: "0110", name: "MAF airflow", short: "MAF", kind: "maf", unit: "g/s", min: 0, max: 300, warn: 220, danger: 270, decimals: 1, bytes: 2 },
    { id: "stft1", pid: "0106", name: "Short term fuel trim B1", short: "STFT1", kind: "trim", unit: "%", min: -25, max: 25, warn: 10, danger: 18, decimals: 1, bytes: 1 },
    { id: "ltft1", pid: "0107", name: "Long term fuel trim B1", short: "LTFT1", kind: "trim", unit: "%", min: -25, max: 25, warn: 10, danger: 18, decimals: 1, bytes: 1 },
    { id: "stft2", pid: "0108", name: "Short term fuel trim B2", short: "STFT2", kind: "trim", unit: "%", min: -25, max: 25, warn: 10, danger: 18, decimals: 1, bytes: 1 },
    { id: "ltft2", pid: "0109", name: "Long term fuel trim B2", short: "LTFT2", kind: "trim", unit: "%", min: -25, max: 25, warn: 10, danger: 18, decimals: 1, bytes: 1 },
    { id: "lambda", pid: "0144", name: "Commanded equivalence ratio", short: "Lambda", kind: "lambda", unit: "λ", min: 0.7, max: 1.3, warn: 1.05, danger: 1.15, decimals: 3, bytes: 2 },
    { id: "afr", pid: "0144", name: "Commanded AFR", short: "AFR", kind: "afr", unit: "AFR", min: 10, max: 18, warn: 15.2, danger: 16.2, decimals: 2, bytes: 2, derived: true },
    { id: "voltage", pid: "0142", name: "Control module voltage", short: "Volts", kind: "volt", unit: "V", min: 10, max: 16, warn: 12.2, danger: 11.8, decimals: 2, bytes: 2, invertWarn: true },
    { id: "atrv", pid: "ATRV", name: "Adapter battery voltage", short: "Batt", kind: "volt", unit: "V", min: 10, max: 16, warn: 12.2, danger: 11.8, decimals: 2, bytes: 0, invertWarn: true },
    { id: "oil", pid: "015C", name: "Engine oil temperature", short: "Oil", kind: "temp", unit: "°C", min: -20, max: 150, warn: 120, danger: 135, decimals: 0, bytes: 1 },
    { id: "baro", pid: "0133", name: "Barometric pressure", short: "Baro", kind: "pressure", unit: "kPa", min: 70, max: 110, warn: 105, danger: 108, decimals: 0, bytes: 1 },
    { id: "rail", pid: "0123", name: "Fuel rail pressure", short: "Rail", kind: "rail", unit: "kPa", min: 0, max: 20000, warn: 16000, danger: 18000, decimals: 0, bytes: 2 },
    { id: "ambient", pid: "0146", name: "Ambient air temperature", short: "Ambient", kind: "temp", unit: "°C", min: -20, max: 50, warn: 40, danger: 46, decimals: 0, bytes: 1 }
  ];

  function catalogById(id) {
    for (var i = 0; i < CATALOG.length; i += 1) {
      if (CATALOG[i].id === id) return CATALOG[i];
    }
    return null;
  }

  function decodePid(pid, bytes, ctx) {
    var A = bytes[0];
    var B = bytes[1];
    var C = bytes[2];
    var D = bytes[3];
    var baro = ctx && Number.isFinite(ctx.baroKpa) ? ctx.baroKpa : 101.325;
    switch (pid) {
      case "0104": return A * 100 / 255;
      case "0105": return A - 40;
      case "0106":
      case "0107":
      case "0108":
      case "0109": return (A - 128) * 100 / 128;
      case "010B": return A;
      case "010C": return ((A * 256) + B) / 4;
      case "010D": return A;
      case "010E": return A / 2 - 64;
      case "010F": return A - 40;
      case "0110": return ((A * 256) + B) / 100;
      case "0111": return A * 100 / 255;
      case "0123": return ((A * 256) + B) * 10;
      case "0133": return A;
      case "0142": return ((A * 256) + B) / 1000;
      case "0144": return ((A * 256) + B) / 32768;
      case "0146": return A - 40;
      case "015C": return A - 40;
      default:
        return { A: A, B: B, C: C, D: D, baro: baro };
    }
  }

  function decodeSample(pid, raw, ctx) {
    if (pid === "ATRV") {
      var v = parseAtrv(raw);
      return v == null ? null : { pid: pid, value: v, unit: "V" };
    }
    var modePid = String(pid || "").toUpperCase();
    var pidByte = modePid.slice(2);
    var bytes = extractMode01(raw, pidByte);
    if (!bytes) return null;
    var value = decodePid(modePid, bytes, ctx);
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return { pid: modePid, value: value, bytes: bytes };
  }

  function boostFromMap(mapKpa, baroKpa) {
    var baro = Number.isFinite(baroKpa) ? baroKpa : 101.325;
    return mapKpa - baro;
  }

  function displayUnit(kind, units) {
    var imperial = units !== "metric";
    switch (kind) {
      case "speed": return imperial ? "mph" : "km/h";
      case "temp": return imperial ? "°F" : "°C";
      case "pressure": return imperial ? "psi" : "kPa";
      case "boost": return imperial ? "psi" : "kPa";
      case "rail": return imperial ? "psi" : "kPa";
      case "maf": return imperial ? "lb/min" : "g/s";
      default: return null;
    }
  }

  function toDisplay(kind, siValue, units) {
    if (!Number.isFinite(siValue)) return siValue;
    var imperial = units !== "metric";
    if (!imperial) {
      if (kind === "maf") return siValue;
      return siValue;
    }
    switch (kind) {
      case "speed": return kphToMph(siValue);
      case "temp": return cToF(siValue);
      case "pressure": return kpaToPsi(siValue);
      case "boost": return kpaToPsi(siValue);
      case "rail": return kpaToPsi(siValue);
      case "maf": return siValue * 0.132277;
      default: return siValue;
    }
  }

  function fromDisplay(kind, displayValue, units) {
    if (!Number.isFinite(displayValue)) return displayValue;
    var imperial = units !== "metric";
    if (!imperial) return displayValue;
    switch (kind) {
      case "speed": return mphToKph(displayValue);
      case "temp": return fToC(displayValue);
      case "pressure":
      case "boost":
      case "rail": return psiToKpa(displayValue);
      case "maf": return displayValue / 0.132277;
      default: return displayValue;
    }
  }

  function convertRange(kind, min, max, warn, danger, units) {
    return {
      min: toDisplay(kind, min, units),
      max: toDisplay(kind, max, units),
      warn: warn == null ? null : toDisplay(kind, warn, units),
      danger: danger == null ? null : toDisplay(kind, danger, units)
    };
  }

  function defaultRangeForUnits(def, units) {
    var r = convertRange(def.kind, def.min, def.max, def.warn, def.danger, units);
    if (def.kind === "boost" && units !== "metric") {
      r.min = -20;
      r.max = 22;
      r.warn = 12;
      r.danger = 16;
    }
    if (def.kind === "speed" && units !== "metric") {
      r.min = 0;
      r.max = 160;
      r.warn = 85;
      r.danger = 110;
    }
    if (def.kind === "rail" && units !== "metric") {
      r.min = 0;
      r.max = 3000;
      r.warn = 2300;
      r.danger = 2600;
    }
    if (def.kind === "pressure" && def.id === "map" && units !== "metric") {
      r.min = 0;
      r.max = 37;
      r.warn = 29;
      r.danger = 35;
    }
    return r;
  }

  function formatValue(value, decimals) {
    if (!Number.isFinite(value)) return "—";
    var d = decimals == null ? 1 : decimals;
    return value.toFixed(d);
  }

  function vacuumInHg(boostKpa) {
    if (!Number.isFinite(boostKpa) || boostKpa >= 0) return 0;
    return kpaToInHg(-boostKpa);
  }

  function parseSupported(raw, pidHex) {
    var bytes = extractMode01(raw, pidHex);
    if (!bytes || bytes.length < 4) return [];
    var base = parseInt(pidHex, 16);
    var out = [];
    for (var i = 0; i < 32; i += 1) {
      var bit = (bytes[Math.floor(i / 8)] >> (7 - (i % 8))) & 1;
      if (bit) out.push(hexByte(base + i + 1));
    }
    return out;
  }

  var api = {
    CATALOG: CATALOG,
    STOICH_GAS: STOICH_GAS,
    catalogById: catalogById,
    normalizePid: normalizePid,
    extractMode01: extractMode01,
    parseAtrv: parseAtrv,
    evalFormula: evalFormula,
    decodePid: decodePid,
    decodeSample: decodeSample,
    boostFromMap: boostFromMap,
    displayUnit: displayUnit,
    toDisplay: toDisplay,
    fromDisplay: fromDisplay,
    defaultRangeForUnits: defaultRangeForUnits,
    formatValue: formatValue,
    vacuumInHg: vacuumInHg,
    parseSupported: parseSupported,
    hexByte: hexByte,
    clamp: clamp,
    cToF: cToF,
    kphToMph: kphToMph,
    kpaToPsi: kpaToPsi
  };

  root.BFTPids = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
