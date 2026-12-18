/* Read-only SAE J1979 scan. The page calls this session. It does not talk to the adapter.
   A pack is names, descriptions, and PID scaling. Protocol init stays in the adapter. */

const SCAN_ORDER = [
  { bus: "can", rate: 500, idBits: 29 },
  { bus: "can", rate: 500, idBits: 11 },
  { bus: "can", rate: 250, idBits: 29 },
  { bus: "can", rate: 250, idBits: 11 },
  { bus: "kwp", init: "fast" },
  { bus: "kwp", init: "5baud" },
  { bus: "iso9141", init: "5baud" },
  { bus: "j1850", variant: "vpw" },
  { bus: "j1850", variant: "pwm" }
];

const SCAN_ATSP = {
  "can:500:29": "ATSP7",
  "can:500:11": "ATSP6",
  "can:250:29": "ATSP9",
  "can:250:11": "ATSP8",
  "kwp:fast": "ATSP5",
  "kwp:5baud": "ATSP4",
  "iso9141:5baud": "ATSP3",
  "j1850:vpw": "ATSP2",
  "j1850:pwm": "ATSP1"
};

const SCAN_PHYS_11 = [0x7E0, 0x7E1, 0x7E2, 0x7E3, 0x7E4, 0x7E5, 0x7E6, 0x7E7];
const SCAN_PHYS_29 = [0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17].map((n) => 0x18DA0000 + (n << 8) + 0xF1);

const SCAN_GENERIC_MODULES = {
  "7E0": "Engine",
  "7E1": "Transmission",
  "7E2": "Module 7E2",
  "7E3": "Module 7E3",
  "7E4": "Module 7E4",
  "7E5": "Module 7E5",
  "7E6": "Module 7E6",
  "7E7": "Module 7E7"
};

const SCAN_SAE = {
  P0300: "Random or multiple misfire",
  P0301: "Cylinder 1 misfire",
  P0302: "Cylinder 2 misfire",
  P0303: "Cylinder 3 misfire",
  P0304: "Cylinder 4 misfire",
  P0305: "Cylinder 5 misfire",
  P0306: "Cylinder 6 misfire",
  P0307: "Cylinder 7 misfire",
  P0308: "Cylinder 8 misfire",
  P0316: "Misfire at start",
  P0171: "System too lean, bank 1",
  P0172: "System too rich, bank 1",
  P0174: "System too lean, bank 2",
  P0420: "Catalyst efficiency, bank 1",
  P0430: "Catalyst efficiency, bank 2",
  P0128: "Coolant below thermostat temp",
  P0455: "EVAP leak, large",
  P0456: "EVAP leak, small",
  P0457: "EVAP leak, cap loose",
  P0440: "EVAP system fault",
  P0446: "EVAP vent control",
  P0401: "EGR flow insufficient",
  P0402: "EGR flow excessive",
  P0299: "Underboost",
  P0234: "Overboost",
  P2263: "Turbo boost performance",
  P0101: "MAF range or performance",
  P0106: "MAP range or performance",
  P0113: "IAT sensor high",
  P0118: "Coolant temp sensor high",
  P0121: "Throttle position range",
  P0122: "Throttle position low",
  P0135: "O2 heater, bank 1 sensor 1",
  P2187: "Idle too lean, bank 1",
  P2096: "Post-catalyst lean, bank 1",
  P0016: "Crank and cam correlation",
  P0335: "Crankshaft position sensor",
  P0340: "Camshaft position sensor",
  P0351: "Ignition coil A primary",
  P0507: "Idle higher than commanded",
  P0087: "Fuel rail pressure low",
  P0521: "Oil pressure sensor range",
  P0562: "System voltage low",
  P0700: "Transmission control requests MIL",
  P0741: "Torque converter clutch stuck off",
  P2463: "DPF soot accumulation",
  P2002: "DPF efficiency",
  P20EE: "SCR NOx efficiency",
  U0100: "Lost communication with ECM",
  P0606: "ECM processor fault"
};

const SCAN_LIVE = [
  { id: "rpm", name: "Rpm", pid: 0x0C, priority: 1, scale: "rpm", unit: "rpm" },
  { id: "speed", name: "Speed", pid: 0x0D, priority: 2, scale: "mph", unit: "mph" },
  { id: "coolant", name: "Coolant", pid: 0x05, priority: 3, scale: "temp", unit: "°F" },
  { id: "load", name: "Load", pid: 0x04, priority: 4, scale: "pct", unit: "%" },
  { id: "throttle", name: "Throttle", pid: 0x11, priority: 5, scale: "pct", unit: "%" }
];

const SCAN_PACK_BAN = ["bus", "init", "request", "command", "payload", "service", "routine", "wire", "atsp", "header"];

const scanPacks = [];
const scanMem = new Map();
const scanSim = { cleared: false, tick: 0 };
const scanModel = {
  voltage: 12.6,
  ignition: true,
  engineRun: false,
  confirmGated: false,
  redact: true,
  error: "",
  warnings: [],
  note: "",
  attempts: [],
  report: null,
  cacheVin: "",
  packName: "",
  link: null,
  live: {},
  journal: [],
  busy: false
};

function scanScheduler() {
  this.q = [];
  this.running = false;
}
scanScheduler.prototype.set = function (pids) {
  this.q = pids.slice().sort((a, b) => a.priority - b.priority);
};
scanScheduler.prototype.stop = function () {
  this.running = false;
};
scanScheduler.prototype.once = async function (link, onSample) {
  for (const p of this.q) {
    const raw = await link.request(Uint8Array.from([0x01, p.pid]), 300).catch(() => null);
    if (raw && raw[0] === 0x41) onSample(scanDecodePid(p, raw));
  }
};
scanScheduler.prototype.run = async function (link, onSample) {
  if (this.running) return;
  this.running = true;
  while (this.running) {
    await this.once(link, onSample);
    if (!this.running) return;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
};
const scanSched = new scanScheduler();

function scanEsc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function scanProfileKey(p) {
  if (p.bus === "can") return "can:" + p.rate + ":" + p.idBits;
  if (p.bus === "kwp") return "kwp:" + p.init;
  if (p.bus === "iso9141") return "iso9141:" + p.init;
  if (p.bus === "j1850") return "j1850:" + p.variant;
  return p.bus;
}

function scanProfileLabel(p) {
  if (!p) return "";
  if (p.bus === "can") return "CAN " + p.rate + "k " + p.idBits + "-bit";
  if (p.bus === "kwp") return "KWP " + p.init;
  if (p.bus === "iso9141") return "ISO 9141";
  if (p.bus === "j1850") return "J1850 " + String(p.variant || "").toUpperCase();
  return p.bus;
}

function scanGate(p, need) {
  const voltage = Number(p.voltage);
  if (!Number.isFinite(voltage) || voltage < 11.8) {
    const shown = Number.isFinite(voltage) ? voltage.toFixed(1) : "unreadable";
    throw new Error("voltage " + shown + "V — charge before " + need);
  }
  if (!p.ignition) throw new Error("ignition off");
  const warnings = [];
  if (need === "clear" && !p.engineRun) warnings.push("engine off — clear will not re-run monitors");
  if (need === "clear") warnings.push("clearing resets readiness and fails emissions until monitors rerun");
  if ((need === "clear" || need === "routine" || need === "o2") && !p.confirmed) {
    throw new Error(need + " stays gated until you confirm");
  }
  return warnings;
}

function scanDecodeDtc(b0, b1) {
  const letters = ["P", "C", "B", "U"];
  const letter = letters[(b0 >> 6) & 0x03];
  const d1 = (b0 >> 4) & 0x03;
  const rest = ((b0 & 0x0f) << 8) | b1;
  return letter + d1 + rest.toString(16).toUpperCase().padStart(3, "0");
}

function scanSeverity(code) {
  if (/^P0(3|4|5|7)/.test(code)) return "stop";
  if (/^P0(1|2)/.test(code)) return "warn";
  if (/^U/.test(code)) return "warn";
  return "info";
}

function scanDtcs(raw, mode, bus) {
  if (!raw || raw.length < 1 || raw[0] !== (0x40 + mode)) return [];
  let i = bus === "can" ? 2 : 1;
  const out = [];
  for (; i + 1 < raw.length; i += 2) {
    if (raw[i] === 0 && raw[i + 1] === 0) continue;
    out.push(scanDecodeDtc(raw[i], raw[i + 1]));
  }
  return out;
}

function scanNormalizePack(obj) {
  const out = Object.assign({}, obj);
  if (Array.isArray(out.dtcs)) {
    const map = {};
    out.dtcs.forEach((row) => {
      if (!row || typeof row.desc !== "string" || !row.code || !row.src) throw new Error("dtc entry needs code, desc, and src");
      map[row.code] = { desc: row.desc, src: row.src, severity: row.severity || "" };
    });
    out.dtcs = map;
  }
  if (Array.isArray(out.modules)) {
    const map = {};
    out.modules.forEach((row) => {
      if (!row || !row.req || !row.name || !row.src) throw new Error("module entry needs req, name, and src");
      map[String(row.req).toUpperCase()] = row.name;
    });
    out.modules = map;
  }
  return out;
}

function scanLoadPack(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("pack is not data");
  obj = scanNormalizePack(obj);
  const stack = [obj];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || typeof cur !== "object") continue;
    if (Array.isArray(cur)) {
      cur.forEach((item) => { if (item && typeof item === "object") stack.push(item); });
      continue;
    }
    for (const key of Object.keys(cur)) {
      if (SCAN_PACK_BAN.indexOf(String(key).toLowerCase()) >= 0) throw new Error("packs are data only");
      if (cur[key] && typeof cur[key] === "object") stack.push(cur[key]);
    }
  }
  scanPacks.push(obj);
  return obj.id || "pack";
}

function scanDescribe(code) {
  for (let i = scanPacks.length - 1; i >= 0; i--) {
    const table = scanPacks[i].dtcs || {};
    if (table[code]) {
      const hit = table[code];
      if (typeof hit === "string") return { text: hit, source: "pack", src: "" };
      if (hit && hit.desc) return { text: String(hit.desc), source: "pack", src: String(hit.src || ""), severity: hit.severity || "" };
    }
  }
  if (SCAN_SAE[code]) return { text: SCAN_SAE[code], source: "sae" };
  return null;
}

function scanModuleName(req) {
  const key = (req >>> 0).toString(16).toUpperCase();
  for (let i = scanPacks.length - 1; i >= 0; i--) {
    const mods = scanPacks[i].modules || {};
    if (mods[key]) return String(mods[key]);
  }
  return SCAN_GENERIC_MODULES[key] || ("Module " + key);
}

function scanCacheGet(vin) {
  if (!vin) return null;
  if (scanMem.has(vin)) return scanMem.get(vin);
  try {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem("scan-proto-" + vin);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function scanCacheSet(vin, profile) {
  if (!vin || !profile) return;
  scanMem.set(vin, profile);
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem("scan-proto-" + vin, JSON.stringify(profile));
  } catch (e) { /* private mode */ }
}

function scanCacheClear() {
  scanMem.clear();
  scanPacks.length = 0;
  scanSim.cleared = false;
  scanSim.tick = 0;
  scanModel.report = null;
  scanModel.cacheVin = "";
  scanModel.error = "";
  scanModel.warnings = [];
  scanModel.note = "";
  scanModel.attempts = [];
  scanModel.packName = "";
  scanModel.link = null;
  scanModel.live = {};
  scanModel.journal = [];
  scanModel.confirmGated = false;
  scanSched.stop();
}

function scanProbe(link) {
  return link.request(Uint8Array.from([0x01, 0x00]), 300).then((r) => !!(r && r.length >= 6 && r[0] === 0x41)).catch(() => false);
}

async function scanNegotiate(adapter, vin) {
  scanModel.attempts = [];
  if (vin) {
    const cached = scanCacheGet(vin);
    if (cached) {
      const link = await adapter.open(cached).catch(() => null);
      if (link && await scanProbe(link)) {
        scanModel.attempts.push("cache");
        link.profile = cached;
        return link;
      }
      if (link && link.close) await link.close();
    }
  }
  for (const profile of SCAN_ORDER) {
    scanModel.attempts.push(scanProfileLabel(profile));
    const link = await adapter.open(profile).catch(() => null);
    if (!link) continue;
    if (await scanProbe(link)) {
      if (vin) scanCacheSet(vin, profile);
      link.profile = profile;
      return link;
    }
    if (link.close) await link.close();
  }
  throw new Error("no protocol responded — check ignition, adapter, and pin 16");
}

async function scanSweep(link) {
  const addrs = link.caps && link.caps.idBits === 29 ? SCAN_PHYS_29 : SCAN_PHYS_11;
  const found = [];
  for (const req of addrs) {
    const r = await link.request(Uint8Array.from([0x3E, 0x00]), 60, req).catch(() => null);
    if (!r || r[0] !== 0x7E) continue;
    found.push({ req, resp: link.responderOf(req), name: scanModuleName(req), codes: [] });
  }
  return found;
}

function scanCodeRow(code, status, freeze) {
  const described = scanDescribe(code);
  return {
    code,
    status,
    severity: (described && described.severity) || scanSeverity(code),
    description: described ? described.text : "",
    source: described ? described.source : "",
    src: described && described.src ? described.src : "",
    freeze: freeze || null
  };
}

function scanAscii(raw, skip) {
  if (!raw) return "";
  let text = "";
  for (let i = skip; i < raw.length; i++) {
    const c = raw[i];
    if (c >= 32 && c < 127) text += String.fromCharCode(c);
  }
  return text.trim();
}

async function scanFreeze(link, req) {
  const head = await link.request(Uint8Array.from([0x02, 0x02, 0x00]), 500, req).catch(() => null);
  if (!head || head[0] !== 0x42 || head.length < 4) return null;
  if (head[2] === 0 && head[3] === 0) return null;
  const code = scanDecodeDtc(head[2], head[3]);
  const rpmRaw = await link.request(Uint8Array.from([0x02, 0x0C, 0x00]), 500, req).catch(() => null);
  const loadRaw = await link.request(Uint8Array.from([0x02, 0x04, 0x00]), 500, req).catch(() => null);
  const ectRaw = await link.request(Uint8Array.from([0x02, 0x05, 0x00]), 500, req).catch(() => null);
  const frame = { code, rpm: null, load: null, coolantF: null };
  if (rpmRaw && rpmRaw[0] === 0x42 && rpmRaw.length >= 4) frame.rpm = ((rpmRaw[2] * 256) + rpmRaw[3]) / 4;
  if (loadRaw && loadRaw[0] === 0x42 && loadRaw.length >= 3) frame.load = loadRaw[2] * 100 / 255;
  if (ectRaw && ectRaw[0] === 0x42 && ectRaw.length >= 3) frame.coolantF = (ectRaw[2] - 40) * 9 / 5 + 32;
  return frame;
}

async function scanReadModules(link) {
  const modules = await scanSweep(link);
  const bus = link.profile && link.profile.bus;
  for (const mod of modules) {
    const stored = scanDtcs(await link.request(Uint8Array.from([0x03]), 500, mod.req).catch(() => null), 0x03, bus);
    const pending = scanDtcs(await link.request(Uint8Array.from([0x07]), 500, mod.req).catch(() => null), 0x07, bus);
    const permanent = scanDtcs(await link.request(Uint8Array.from([0x0A]), 500, mod.req).catch(() => null), 0x0A, bus);
    let frame = null;
    if (stored.length) frame = await scanFreeze(link, mod.req);
    stored.forEach((code) => {
      mod.codes.push(scanCodeRow(code, "stored", frame && frame.code === code ? frame : null));
    });
    pending.forEach((code) => mod.codes.push(scanCodeRow(code, "pending", null)));
    permanent.forEach((code) => mod.codes.push(scanCodeRow(code, "permanent", null)));
    mod.name = scanModuleName(mod.req);
  }
  return modules;
}

function scanReadiness(raw) {
  if (!raw || raw[0] !== 0x41 || raw[1] !== 0x01 || raw.length < 6) return null;
  return {
    mil: (raw[2] & 0x80) !== 0,
    count: raw[2] & 0x7f,
    catalystComplete: (raw[5] & 0x01) === 0
  };
}

async function scanInfo(link) {
  const vinRaw = await link.request(Uint8Array.from([0x09, 0x02]), 800).catch(() => null);
  const calRaw = await link.request(Uint8Array.from([0x09, 0x04]), 800).catch(() => null);
  const readyRaw = await link.request(Uint8Array.from([0x01, 0x01]), 500).catch(() => null);
  const mode6 = await link.request(Uint8Array.from([0x06]), 500).catch(() => null);
  return {
    vin: scanAscii(vinRaw, 3),
    calid: scanAscii(calRaw, 3),
    readiness: scanReadiness(readyRaw),
    mode6: mode6 && mode6[0] === 0x46 ? "answered" : "not supported"
  };
}

function scanRedactVin(vin) {
  if (!vin || vin.length < 8) return "redacted";
  return vin.slice(0, 3) + "**********" + vin.slice(-4);
}

function scanDecorate(report) {
  if (!report) return;
  report.modules.forEach((mod) => {
    mod.name = scanModuleName(mod.req);
    mod.codes.forEach((row) => {
      const described = scanDescribe(row.code);
      row.description = described ? described.text : "";
      row.source = described ? described.source : "";
      row.src = described && described.src ? described.src : "";
      if (described && described.severity) row.severity = described.severity;
    });
  });
}

function scanShownVin(report) {
  if (!report || !report.vin) return "not reported";
  return scanModel.redact ? scanRedactVin(report.vin) : report.vin;
}

function scanState() { return scanModel; }
function scanSimState() { return scanSim; }
function scanLiveRunning() { return scanSched.running; }

function scanPublicReport() {
  const report = scanModel.report;
  if (!report) return null;
  return {
    readOnly: true,
    protocol: scanProfileLabel(report.protocol),
    vin: scanShownVin(report),
    calid: report.calid,
    readiness: report.readiness,
    mode6: report.mode6,
    modules: report.modules.map((mod) => ({
      name: mod.name,
      address: mod.req.toString(16).toUpperCase(),
      codes: mod.codes.map((row) => ({
        code: row.code,
        status: row.status,
        severity: row.severity,
        description: row.description,
        source: row.source,
        src: row.src || "",
        freeze: row.freeze
      }))
    })),
    warnings: scanModel.warnings.slice(),
    note: scanModel.note
  };
}

function scanPreconditions(need) {
  return {
    voltage: scanModel.voltage,
    ignition: scanModel.ignition,
    engineRun: scanModel.engineRun,
    confirmed: scanModel.confirmGated
  };
}

function scanSyncForm() {
  if (typeof document === "undefined") return;
  const voltage = document.getElementById("scan-v");
  const ignition = document.getElementById("scan-ign");
  const engine = document.getElementById("scan-run");
  const confirm = document.getElementById("scan-confirm");
  const redact = document.getElementById("scan-redact");
  if (voltage) scanModel.voltage = parseFloat(voltage.value);
  if (ignition) scanModel.ignition = ignition.checked;
  if (engine) scanModel.engineRun = engine.checked;
  if (confirm) scanModel.confirmGated = confirm.checked;
  if (redact) scanModel.redact = redact.checked;
}

function scanPickAdapter() {
  if (typeof obd !== "undefined" && obd.connected && typeof elm === "function") return scanElmAdapter();
  return scanSimAdapter();
}

async function scanReadVehicle() {
  if (scanModel.busy) return;
  scanSyncForm();
  scanSched.stop();
  scanModel.busy = true;
  scanModel.note = "";
  try {
    scanGate(scanPreconditions("scan"), "scan");
    const adapter = scanPickAdapter();
    const link = await scanNegotiate(adapter, scanModel.cacheVin);
    scanModel.link = link;
    const info = await scanInfo(link);
    const modules = await scanReadModules(link);
    if (info.vin) {
      scanModel.cacheVin = info.vin;
      scanCacheSet(info.vin, link.profile);
    }
    scanModel.report = {
      protocol: link.profile,
      vin: info.vin,
      calid: info.calid,
      readiness: info.readiness,
      mode6: info.mode6,
      modules
    };
    scanDecorate(scanModel.report);
    scanModel.error = "";
    scanModel.warnings = [];
  } catch (e) {
    scanModel.error = e.message || "Scan failed";
  } finally {
    scanModel.busy = false;
  }
}

async function scanClearVehicle() {
  if (scanModel.busy) return;
  scanSyncForm();
  scanModel.busy = true;
  try {
    const warnings = scanGate(scanPreconditions("clear"), "clear");
    scanModel.error = "";
    if (!scanModel.link) {
      scanModel.busy = false;
      await scanReadVehicle();
      scanModel.busy = true;
      if (scanModel.error) return;
    }
    if (!scanModel.link) return;
    const raw = await scanModel.link.request(Uint8Array.from([0x04]), 800);
    if (!raw || (raw[0] !== 0x44 && raw[0] !== 0x7F)) throw new Error("clear was not acknowledged");
    if (raw[0] === 0x7F) throw new Error("module refused the clear");
    scanModel.busy = false;
    await scanReadVehicle();
    scanModel.warnings = warnings;
    scanModel.note = "Mode 04 was sent after confirmation. Permanent codes are still listed.";
    scanRemember("Mode 04 clear", "acknowledged");
  } catch (e) {
    scanModel.error = e.message || "Clear failed";
  } finally {
    scanModel.busy = false;
  }
}

async function scanGatedService(mode, label) {
  if (scanModel.busy) return;
  scanSyncForm();
  scanModel.busy = true;
  try {
    scanGate(scanPreconditions(mode === 0x05 ? "o2" : "routine"), mode === 0x05 ? "o2" : "routine");
    if (!scanModel.link) throw new Error("Read the vehicle first");
    const raw = await scanModel.link.request(Uint8Array.from([mode, 0x01]), 800);
    if (raw && raw[0] === 0x7F) {
      scanModel.note = label + " was sent after confirmation. This module does not support it.";
      scanModel.error = "";
      scanRemember(label, "sent, module does not support it");
      return;
    }
    scanModel.note = label + " answered.";
    scanModel.error = "";
    scanRemember(label, "answered");
  } catch (e) {
    scanModel.error = e.message || (label + " failed");
  } finally {
    scanModel.busy = false;
  }
}

function scanStamp() {
  return new Date().toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short"
  });
}

function scanRemember(action, result) {
  scanModel.journal.unshift({ at: scanStamp(), action: action, result: result });
  scanModel.journal = scanModel.journal.slice(0, 20);
}

function scanStopLive() {
  scanSched.stop();
}

async function scanToggleLive() {
  scanSyncForm();
  if (scanSched.running) {
    scanSched.stop();
    return;
  }
  scanGate(scanPreconditions("scan"), "scan");
  if (!scanModel.link) throw new Error("Read the vehicle before live data");
  scanModel.error = "";
  scanSched.set(SCAN_LIVE);
  scanSched.run(scanModel.link, (sample) => {
    scanModel.live[sample.id] = sample;
    if (typeof document === "undefined") return;
    const el = document.getElementById("pid-" + sample.id);
    if (el) el.textContent = sample.text;
  });
}

function scanOnView(view) {
  if (view !== "scan") scanSched.stop();
}

function SimLink(profile) {
  this.profile = profile;
  this.caps = { idBits: profile.idBits || 11 };
}
SimLink.prototype.close = async function () {};
SimLink.prototype.responderOf = function (req) {
  if (this.caps.idBits === 29) {
    const dest = (req >> 8) & 0xff;
    return 0x18DA0000 | (0xF1 << 8) | dest;
  }
  return (req + 8) & 0x7ff;
};
SimLink.prototype.request = async function (payload, timeout, req) {
  const profile = this.profile || {};
  const accepted = profile.bus === "can" && profile.rate === 500 && profile.idBits === 11;
  if (!accepted) return Uint8Array.from([0x00]);
  const mode = payload[0];
  const pid = payload[1];
  if (mode === 0x01 && pid === 0x00) return Uint8Array.from([0x41, 0x00, 0xBE, 0x3F, 0xA8, 0x13]);
  if (mode === 0x01 && pid === 0x01) {
    return Uint8Array.from([0x41, 0x01, scanSim.cleared ? 0x00 : 0x82, 0x07, 0xE5, 0x01]);
  }
  if (mode === 0x01 && pid === 0x0C) {
    scanSim.tick += 1;
    const rpm = 800 + Math.round(Math.sin(scanSim.tick) * 30);
    const v = rpm * 4;
    return Uint8Array.from([0x41, 0x0C, (v >> 8) & 0xff, v & 0xff]);
  }
  if (mode === 0x01 && pid === 0x0D) return Uint8Array.from([0x41, 0x0D, 0x00]);
  if (mode === 0x01 && pid === 0x05) return Uint8Array.from([0x41, 0x05, 0x78]);
  if (mode === 0x01 && pid === 0x04) return Uint8Array.from([0x41, 0x04, 0x30]);
  if (mode === 0x01 && pid === 0x11) return Uint8Array.from([0x41, 0x11, 0x0C]);
  if (mode === 0x3E) {
    if (req === 0x7E0 || req === 0x7E1) return Uint8Array.from([0x7E, 0x00]);
    return null;
  }
  if (mode === 0x03) {
    if (req && req !== 0x7E0 && req !== 0x7E1) return null;
    if (req === 0x7E1) return scanSim.cleared ? Uint8Array.from([0x43, 0x00]) : Uint8Array.from([0x43, 0x01, 0x07, 0x00]);
    return scanSim.cleared ? Uint8Array.from([0x43, 0x00]) : Uint8Array.from([0x43, 0x02, 0x03, 0x00, 0x04, 0x20]);
  }
  if (mode === 0x07) {
    if (req === 0x7E1) return Uint8Array.from([0x47, 0x00]);
    return scanSim.cleared ? Uint8Array.from([0x47, 0x00]) : Uint8Array.from([0x47, 0x01, 0x01, 0x71]);
  }
  if (mode === 0x0A) {
    if (req === 0x7E1) return Uint8Array.from([0x4A, 0x00]);
    return Uint8Array.from([0x4A, 0x01, 0x04, 0x20]);
  }
  if (mode === 0x02 && pid === 0x02) {
    if (scanSim.cleared) return Uint8Array.from([0x42, 0x02, 0x00, 0x00]);
    return Uint8Array.from([0x42, 0x02, 0x03, 0x00]);
  }
  if (mode === 0x02 && pid === 0x0C) return Uint8Array.from([0x42, 0x0C, 0x1C, 0x20]);
  if (mode === 0x02 && pid === 0x04) return Uint8Array.from([0x42, 0x04, 0x57]);
  if (mode === 0x02 && pid === 0x05) return Uint8Array.from([0x42, 0x05, 0x80]);
  if (mode === 0x09 && pid === 0x02) {
    const vin = "1BFSCAN0SIM000001";
    const bytes = [0x49, 0x02, 0x01];
    for (let i = 0; i < vin.length; i++) bytes.push(vin.charCodeAt(i));
    return Uint8Array.from(bytes);
  }
  if (mode === 0x09 && pid === 0x04) {
    const id = "SIMCAL01";
    const bytes = [0x49, 0x04, 0x01];
    for (let i = 0; i < id.length; i++) bytes.push(id.charCodeAt(i));
    return Uint8Array.from(bytes);
  }
  if (mode === 0x04) {
    scanSim.cleared = true;
    return Uint8Array.from([0x44]);
  }
  if (mode === 0x05 || mode === 0x06 || mode === 0x08) return Uint8Array.from([0x7F, mode, 0x11]);
  return null;
};

function scanSimAdapter() {
  return {
    open(profile) {
      return Promise.resolve(new SimLink(profile));
    }
  };
}

function scanParseElm(text) {
  if (!text) return null;
  if (/NO DATA|UNABLE|ERROR|\?/i.test(text) && !/[0-9A-F]{2}/i.test(text.replace(/SEARCHING/gi, ""))) return null;
  const lines = String(text).split(/[\r\n]+/).map((s) => s.replace(/>/g, "").trim()).filter(Boolean);
  const hexLines = lines.filter((line) => /^[0-9A-F ]+$/i.test(line));
  if (!hexLines.length) return null;
  const hex = hexLines.join("").replace(/\s/g, "");
  if (hex.length < 2) return null;
  const out = [];
  for (let i = 0; i + 1 < hex.length; i += 2) out.push(parseInt(hex.slice(i, i + 2), 16));
  return Uint8Array.from(out);
}

function ElmLink(profile) {
  this.profile = profile;
  this.caps = { idBits: profile.idBits || 11 };
}
ElmLink.prototype.close = async function () {
  try { await elm("ATSH7DF", 600); } catch (e) { /* leave the header */ }
};
ElmLink.prototype.responderOf = function (req) {
  if (this.caps.idBits === 29) {
    const dest = (req >> 8) & 0xff;
    return 0x18DA0000 | (0xF1 << 8) | dest;
  }
  return (req + 8) & 0x7ff;
};
ElmLink.prototype.request = async function (payload, timeout, req) {
  if (req) await elm("ATSH" + req.toString(16).toUpperCase(), 800);
  const hex = Array.from(payload).map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join("");
  const raw = await elm(hex, timeout || 800);
  return scanParseElm(raw);
};

function scanElmAdapter() {
  return {
    async open(profile) {
      const cmd = SCAN_ATSP[scanProfileKey(profile)];
      if (!cmd) return null;
      await elm(cmd, 2500);
      await elm("ATSH7DF", 800);
      return new ElmLink(profile);
    }
  };
}

function scanDecodePid(def, raw) {
  const A = raw[2];
  const B = raw.length > 3 ? raw[3] : 0;
  let value = 0;
  if (def.scale === "rpm") value = ((A * 256) + B) / 4;
  else if (def.scale === "mph") value = A * 0.621371;
  else if (def.scale === "temp") value = (A - 40) * 9 / 5 + 32;
  else if (def.scale === "pct") value = A * 100 / 255;
  else return null;
  const rounded = def.scale === "pct" ? Math.round(value) : Math.round(value);
  return { id: def.id, name: def.name, text: rounded + " " + def.unit, value };
}

function scanFreezeText(frame) {
  if (!frame) return "";
  const bits = [];
  if (frame.rpm != null) bits.push(Math.round(frame.rpm) + " rpm");
  if (frame.load != null) bits.push(Math.round(frame.load) + "% load");
  if (frame.coolantF != null) bits.push(Math.round(frame.coolantF) + "°F coolant");
  return bits.join(" · ");
}

function scanRender() {
  const report = scanModel.report;
  const sevClass = { stop: "bad", warn: "warn", info: "muted" };
  let body = "";
  if (scanModel.error) body += `<p class="sev bad">${scanEsc(scanModel.error)}</p>`;
  scanModel.warnings.forEach((w) => { body += `<p class="sev warn">${scanEsc(w)}</p>`; });
  if (scanModel.note) body += `<p>${scanEsc(scanModel.note)}</p>`;
  if (report) {
    const ready = report.readiness;
    const readyLine = ready
      ? (ready.mil ? "MIL on. " : "MIL off. ") + (ready.catalystComplete ? "Catalyst monitor complete." : "Catalyst monitor is not complete.")
      : "No readiness reply.";
    const attempt = scanModel.attempts[0] === "cache"
      ? "Cached protocol for this VIN."
      : "Negotiated " + scanModel.attempts.join(", then ") + ".";
    body += `<p><b>${scanEsc(scanProfileLabel(report.protocol))}</b>. ${scanEsc(attempt)}</p>`;
    body += `<p>VIN ${scanEsc(scanShownVin(report))} · CALID ${scanEsc(report.calid || "not reported")}</p>`;
    body += `<p>${scanEsc(readyLine)} Mode 06 ${scanEsc(report.mode6)}.</p>`;
    body += report.modules.map((mod) => {
      const rows = mod.codes.map((row) => {
        const title = row.description ? scanEsc(row.description) : "No description in the pack or the SAE table.";
        const cite = row.src ? ` <span class="tag">${scanEsc(row.src)}</span>` : "";
        const src = row.source ? ` <span class="tag">${scanEsc(row.source)}</span>` : "";
        const freeze = row.freeze ? `<br><span class="muted">Freeze frame ${scanEsc(scanFreezeText(row.freeze))}</span>` : "";
        return `<p><span class="sev ${sevClass[row.severity] || "muted"}">${scanEsc(row.severity)}</span> <b>${scanEsc(row.code)}</b> <span class="tag">${scanEsc(row.status)}</span>${src}<br>${title}${cite}${freeze}</p>`;
      }).join("") || `<p class="muted">No stored, pending, or permanent codes.</p>`;
      return `<h2>${scanEsc(mod.name)} <span class="tag">${scanEsc(mod.req.toString(16).toUpperCase())}</span></h2>${rows}`;
    }).join("");
    const permanent = report.modules.some((mod) => mod.codes.some((row) => row.status === "permanent"));
    body += `<p>${permanent ? "Permanent codes are listed above. They survive a clear." : "No permanent codes. A clear does not answer whether it is fixed until this list is read."}</p>`;
  } else if (!scanModel.error) {
    body += `<p class="muted">No scan yet. The simulator answers like a parked car on 11-bit CAN at 500k.</p>`;
  }
  const live = SCAN_LIVE.map((def) => {
    const sample = scanModel.live[def.id];
    return `<div class="scan-pid"><span class="tag">${scanEsc(def.name)}</span><b id="pid-${def.id}">${scanEsc(sample ? sample.text : "—")}</b></div>`;
  }).join("");
  return `<h1>Scan</h1>
  <p class="sub">Read-only. Generic SAE J1979, stored, pending, and permanent codes. A pack adds names and descriptions. It cannot change the wire format. Mode 04, Mode 05, and Mode 08 stay off until you confirm them. This does not write a calibration. Protocol init, including 5-baud, is the adapter's job. The steps, and nothing else, are on the <a href="../diy.html">DIY page</a>.</p>
  <div class="card noprint"><div class="row">
    <label class="field">Voltage<input id="scan-v" type="number" step="0.1" min="0" max="16" value="${scanEsc(scanModel.voltage)}"></label>
    <label class="row"><input id="scan-ign" type="checkbox" ${scanModel.ignition ? "checked" : ""}> Ignition on</label>
    <label class="row"><input id="scan-run" type="checkbox" ${scanModel.engineRun ? "checked" : ""}> Engine running</label>
  </div>
  <div class="row" style="margin-top:8px">
    <button class="primary" type="button" data-act="scanNow">Read</button>
    <button class="ghost" type="button" data-act="scanLive">${scanSched.running ? "Stop live" : "Live data"}</button>
    <button class="ghost" type="button" data-act="scanSamplePack">Load sample pack</button>
    <button class="ghost" type="button" data-act="scanSaePack">Load SAE pack</button>
    <label class="ghost" style="padding:10px 14px">Pack JSON<input id="scan-pack" type="file" accept="application/json" data-act="scanPackFile" data-evt="change" hidden></label>
  </div>
  <p class="muted">${scanModel.packName ? "Pack " + scanEsc(scanModel.packName) + " is data on top of the generic scan." : "No enhanced pack loaded. Titles fall back to the SAE table, then the raw code."}</p>
  </div>
  <div class="card" id="scan-report" style="margin-top:12px">${body}</div>
  <div class="card noprint" style="margin-top:12px"><h2>Live</h2>
  <p class="muted">Five PIDs, highest priority first. A long list is what drops a K-line scan to a crawl.</p>
  <div class="scan-grid">${live}</div></div>
  <div class="card" style="margin-top:12px"><h2>Journal</h2>
  ${scanModel.journal.length ? scanModel.journal.map((row) => `<p><span class="tag">${scanEsc(row.at)}</span> ${scanEsc(row.action)} — ${scanEsc(row.result)}</p>`).join("") : `<p class="muted">No confirmed command yet. A read is not listed here.</p>`}
  </div>
  <div class="card noprint" style="margin-top:12px"><h2>Gated commands</h2>
  <p>Clearing codes resets readiness and an emissions test fails until the monitors run again. Mode 05 and Mode 08 are not part of the read.</p>
  <label class="row"><input id="scan-confirm" type="checkbox" ${scanModel.confirmGated ? "checked" : ""}> Confirm Mode 04, Mode 05, and Mode 08</label>
  <div class="row" style="margin-top:8px">
    <button class="danger" type="button" data-act="scanClear">Clear codes</button>
    <button class="ghost" type="button" data-act="scanO2">Mode 05</button>
    <button class="ghost" type="button" data-act="scanRoutine">Mode 08</button>
  </div>
  <label class="row" style="margin-top:8px"><input id="scan-redact" type="checkbox" ${scanModel.redact ? "checked" : ""}> Redact the VIN in the report</label>
  <div class="row" style="margin-top:8px">
    <button class="ghost" type="button" data-act="scanJson">Download JSON</button>
    <button class="ghost" type="button" data-act="scanPrint">Print</button>
  </div></div>`;
}

async function scanLoadSamplePack() {
  const res = await fetch("packs/gm.json");
  if (!res.ok) throw new Error("sample pack did not load");
  const id = scanLoadPack(await res.json());
  scanModel.packName = id;
  if (scanModel.report) scanDecorate(scanModel.report);
  return id;
}

function scanDownload() {
  const report = scanPublicReport();
  if (!report || typeof document === "undefined") return;
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "scan.json";
  a.click();
}
