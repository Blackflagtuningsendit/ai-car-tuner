const KEY = "aicartuner.v2";
const STOICH = { "87": 14.7, "91": 14.7, "93": 14.7, E85: 9.76, diesel: 14.5 };

const sim = {
  throttle: 0.12, brake: 0, gear: 1, neutral: false, auto: true,
  speed: 0, rpm: 700, coolant: 190, iat: 80, oil: 200, knock: 0, g: 0,
  load: 12, boost: -6, lambda: 1, afr: 14.7, timing: 18, stft: 0,
  pull: false, pullT: 0, pullDist: 0, pullT60: null
};

const obd = {
  connected: false, sample: {}, writer: null, buf: "", waiters: [],
  pids: ["010C", "010D", "0105", "010B", "010F", "0111", "0104", "0106", "010E"],
  baro: 101, codes: []
};

let state;
let lastTick = performance.now();

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function num(v, fallback) {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function uid() { return Math.random().toString(36).slice(2, 9); }
function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
function catalogModelName(make, model) {
  if (model === "F150") return "F-150";
  if (make === "Ram" && model === "1500") return "Ram 1500";
  if (model === "Golf/GTI") return "GTI";
  return model;
}
function catalogLink(v) {
  const name = (v && v.name) || "";
  const rules = [
    [/mustang/i, "Ford", "Mustang"],
    [/camaro/i, "Chevrolet", "Camaro"],
    [/corvette/i, "Chevrolet", "Corvette"],
    [/challenger/i, "Dodge", "Challenger"],
    [/charger/i, "Dodge", "Charger"],
    [/f-?150/i, "Ford", "F-150"],
    [/ram\s*1500/i, "Ram", "Ram 1500"]
  ];
  let href = "../parts/";
  let label = "Browse the parts catalog";
  if (v && v.make && v.model) {
    const model = catalogModelName(v.make, v.model);
    href = "../parts/?make=" + encodeURIComponent(v.make) + "&model=" + encodeURIComponent(model);
    label = "Browse the parts catalog for " + v.make + " " + model;
  } else {
    for (let i = 0; i < rules.length; i++) {
      if (rules[i][0].test(name)) {
        href = "../parts/?make=" + encodeURIComponent(rules[i][1]) + "&model=" + encodeURIComponent(rules[i][2]);
        label = "Browse the parts catalog for " + rules[i][1] + " " + rules[i][2];
        break;
      }
    }
    if (href === "../parts/" && name) {
      href = "../parts/?q=" + encodeURIComponent(name);
      label = "Search the parts catalog for this vehicle";
    }
  }
  return `<a class="ghost" href="${esc(href)}">${esc(label)}</a>`;
}
function modById(id) { return DATA.mods.find((m) => m.id === id); }
function engineOf(v) { return DATA.engines[v.engine] || DATA.engines[DATA.presets[0].engine]; }

const fitmentUi = {
  year: "",
  make: "",
  model: "",
  engine: "",
  status: "idle",
  error: ""
};

function listedSpec(value) {
  return (window.BFTFitment && BFTFitment.listed) ? BFTFitment.listed(value) : (String(value || "").trim() || "not listed");
}

function currentFitmentSelection() {
  if (!fitmentUi.year || !fitmentUi.make || !fitmentUi.model || !window.BFTFitment) return null;
  const make = BFTFitment.findMake(fitmentUi.year, fitmentUi.make);
  const model = BFTFitment.findModel(fitmentUi.year, fitmentUi.make, fitmentUi.model);
  if (!make || !model) return null;
  return {
    year: Number(fitmentUi.year),
    make: make.name,
    makeSlug: make.slug,
    model: model.name,
    modelSlug: model.slug,
    engine: fitmentUi.engine || "",
    cat: model.cat
  };
}

function platformsForSelection(sel) {
  if (!sel || !window.BFTFitment || !BFTFitment.platforms) return [];
  return BFTFitment.matchPlatforms(BFTFitment.platforms, sel);
}

function platformsForVehicle(v) {
  if (!v || !window.BFTFitment || !BFTFitment.platforms) return [];
  if (v.fitment) return BFTFitment.matchPlatforms(BFTFitment.platforms, v.fitment);
  return [];
}

function ensureFitmentLoaded() {
  if (!window.BFTFitment) return;
  if (fitmentUi.status === "ready" || fitmentUi.status === "loading") return;
  fitmentUi.status = "loading";
  BFTFitment.loadIndex()
    .then((index) => BFTFitment.loadPlatforms().then(() => index))
    .then((index) => {
      if (!fitmentUi.year && index.years && index.years.length) fitmentUi.year = String(index.years[0]);
      return fitmentUi.year ? BFTFitment.loadYear(fitmentUi.year) : null;
    })
    .then(() => {
      fitmentUi.status = "ready";
      fitmentUi.error = "";
      if (state.view === "garage") render();
    })
    .catch((err) => {
      fitmentUi.status = "error";
      fitmentUi.error = err && err.message ? err.message : "Fitment data did not load.";
      if (state.view === "garage") render();
    });
}

function renderPlatformCards(rows) {
  if (!rows.length) {
    return `<p class="muted">No sourced platform generation is listed for this year, make, model, and engine.</p>`;
  }
  return rows.map((row) => {
    const years = row.year_start === row.year_end ? String(row.year_start) : (row.year_start + "–" + row.year_end);
    return `<div class="platform-card">
      <b>${esc(row.make)} ${esc(row.model)}</b>
      <span class="muted"> · ${esc(years)}${row.trims ? " · " + esc(row.trims) : ""}</span>
      <dl class="platform-specs">
        <dt>Engine code</dt><dd>${esc(listedSpec(row.engine_code))}</dd>
        <dt>Displacement</dt><dd>${esc(listedSpec(row.displacement_l))}${row.displacement_l ? " L" : ""}</dd>
        <dt>Induction</dt><dd>${esc(listedSpec(row.induction))}</dd>
        <dt>Stock hp</dt><dd>${esc(listedSpec(row.stock_hp))}</dd>
        <dt>Stock torque</dt><dd>${esc(listedSpec(row.stock_torque_lbft))}${row.stock_torque_lbft ? " lb-ft" : ""}</dd>
        <dt>ECU / PCM</dt><dd>${esc(listedSpec(row.ecu_pcm))}</dd>
        <dt>Tuning tools</dt><dd>${esc(listedSpec(row.tuning_software))}</dd>
      </dl>
      ${row.notes ? `<p class="muted" style="margin:8px 0 0">${esc(row.notes)}</p>` : ""}
    </div>`;
  }).join("");
}

function optionHtml(value, label, selected) {
  return `<option value="${esc(value)}" ${value === selected ? "selected" : ""}>${esc(label)}</option>`;
}

function renderFitmentPicker() {
  if (!window.BFTFitment) return "";
  if (fitmentUi.status === "idle" || fitmentUi.status === "loading") {
    ensureFitmentLoaded();
    return `<div class="card" style="margin-bottom:12px"><h2>Find a vehicle</h2><p class="muted">Loading the year, make, model, and engine list…</p></div>`;
  }
  if (fitmentUi.status === "error") {
    return `<div class="card" style="margin-bottom:12px"><h2>Find a vehicle</h2><p class="note">${esc(fitmentUi.error)}</p></div>`;
  }
  const years = (BFTFitment.index && BFTFitment.index.years) || [];
  const yearOpts = years.map((y) => optionHtml(String(y), String(y), fitmentUi.year)).join("");
  const makes = fitmentUi.year ? BFTFitment.makesFor(fitmentUi.year) : [];
  const makeOpts = `<option value="">Make</option>` + makes.map((m) =>
    optionHtml(m.slug, m.name + (m.cat !== "other" ? " · " + BFTFitment.catLabel(m.cat) : ""), fitmentUi.make)
  ).join("");
  const models = fitmentUi.make ? BFTFitment.modelsFor(fitmentUi.year, fitmentUi.make) : [];
  const modelOpts = `<option value="">Model</option>` + models.map((m) =>
    optionHtml(m.slug, m.name + (m.cat !== "other" ? " · " + BFTFitment.catLabel(m.cat) : ""), fitmentUi.model)
  ).join("");
  const engines = fitmentUi.model ? BFTFitment.enginesFor(fitmentUi.year, fitmentUi.make, fitmentUi.model) : [];
  const engineOpts = `<option value="">Engine</option>` + engines.map((e) => optionHtml(e, e, fitmentUi.engine)).join("");
  const sel = currentFitmentSelection();
  const ready = !!(sel && sel.engine);
  const platforms = ready ? platformsForSelection(sel) : [];
  return `<div class="card" style="margin-bottom:12px">
    <h2>Find a vehicle</h2>
    <p class="muted" style="margin:0 0 8px">US-market years 1996–2027 from EPA fuel-economy data. Makes and models are listed American muscle first, then sport compact, then Euro performance. Other vehicles stay selectable.</p>
    <div class="fitment-grid">
      <label class="field">Year<select data-act="pickFitmentYear" data-evt="change">${yearOpts}</select></label>
      <label class="field">Make<select data-act="pickFitmentMake" data-evt="change">${makeOpts}</select></label>
      <label class="field">Model<select data-act="pickFitmentModel" data-evt="change" ${fitmentUi.make ? "" : "disabled"}>${modelOpts}</select></label>
      <label class="field">Engine<select data-act="pickFitmentEngine" data-evt="change" ${fitmentUi.model ? "" : "disabled"}>${engineOpts}</select></label>
    </div>
    ${ready ? `<div style="margin-top:12px"><h2>Matching platform</h2>${renderPlatformCards(platforms)}
      <div class="row" style="margin-top:12px">
        <button class="primary" type="button" data-act="addFitmentVehicle">Use this vehicle</button>
        ${catalogLink({ make: sel.make, model: sel.model, name: sel.year + " " + sel.make + " " + sel.model })}
      </div></div>` : `<p class="muted" style="margin:10px 0 0">Choose year, make, model, and engine.</p>`}
  </div>`;
}

function compactKey(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function presetForFitment(sel) {
  if (!sel) return null;
  const year = Number(sel.year);
  const model = compactKey(sel.model);
  const engine = sel.engine || "";
  const disp = BFTFitment.engineDisp(engine);
  const induction = BFTFitment.engineInduction(engine);
  const cands = DATA.presets.filter((p) => {
    if (Number(p.year) !== year) return false;
    const name = compactKey(p.name);
    if (model === "f150") return name.indexOf("f150") !== -1;
    if (model === "1500" || model === "ram1500") return name.indexOf("ram") !== -1 && name.indexOf("1500") !== -1;
    if (model === "golfgti") return name.indexOf("gti") !== -1 || name.indexOf("golf") !== -1;
    return name.indexOf(model) !== -1;
  });
  if (!cands.length) return null;
  let best = null;
  let bestScore = 0;
  cands.forEach((p) => {
    const eng = DATA.engines[p.engine];
    let score = 0;
    if (disp != null && eng && Math.abs(Number(eng.disp) - disp) < 0.06) score += 3;
    if (induction === "supercharged" && /gt500|hellcat|zl1|trx|demon/i.test(p.name)) score += 2;
    if (induction === "turbo" && /ecoboost|raptor|wrx|si|gti/i.test(p.name)) score += 2;
    if (induction === "na" && disp != null && disp >= 4.6 && /\bgt\b|ss|stingray/i.test(p.name)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  });
  if (bestScore > 0) return best;
  return cands.length === 1 ? cands[0] : null;
}
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("on"), 1800);
}

function blankVehicle(p) {
  const box = DATA.boxes[p.box];
  return {
    id: uid(),
    name: p.name,
    engine: p.engine,
    year: p.year,
    trans: p.trans,
    driven: p.driven,
    weight: p.weight,
    traction: p.traction,
    cda: p.cda,
    tireW: p.tireW,
    tireA: p.tireA,
    tireR: p.tireR,
    final: p.final,
    box: p.box,
    gears: box.gears.slice(),
    fuel: p.fuel,
    miles: p.miles,
    oilAt: p.oilAt,
    goal: p.goal,
    group: p.group || "",
    make: p.make || "",
    model: p.model || "",
    engineLabel: p.engineLabel || "",
    fitment: p.fitment || null,
    simFromPrevious: !!p.simFromPrevious,
    mods: []
  };
}

function load() {
  try { state = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { state = null; }
  if (!state || !state.vehicles || !state.vehicles.length) {
    const v = blankVehicle(DATA.presets[0]);
    state = {
      vehicles: [v], activeId: v.id, logs: [], runs: [], posts: seedPosts(),
      shops: [], keys: { count: 2, note: "" }, oilInterval: 5000,
      channels: ["rpm", "speed", "boost", "afr"], view: "garage"
    };
  }
  state.recording = false;
  state.buffer = [];
  if (!state.channels) state.channels = ["rpm", "speed", "boost", "afr"];
}
function save() {
  const copy = Object.assign({}, state);
  delete copy.buffer;
  delete copy.recording;
  localStorage.setItem(KEY, JSON.stringify(copy));
}
function active() { return state.vehicles.find((v) => v.id === state.activeId) || state.vehicles[0]; }

function seedPosts() {
  return [
    { id: uid(), example: true, title: "Example · weekend GT", vehicle: "2020 Mustang GT", whp: 430, note: "Intake, cat-back, and a pump-gas tune. Example entry, not a logged dyno." },
    { id: uid(), example: true, title: "Example · B58 daily", vehicle: "2021 Supra", whp: 420, note: "Downpipe, intercooler, E50. Example only." }
  ];
}

function visibleMod(m, engine, ids) {
  if (m.fuelKind && m.fuelKind !== engine.fuelKind) return false;
  if (m.families && !m.families.includes(engine.family)) return false;
  const boosted = engine.aspiration === "fi" || ids.includes("blower") || ids.includes("turbokit");
  if (m.onlyAsp === "na" && engine.aspiration !== "na") return false;
  if (m.onlyAsp === "fi" && !boosted) return false;
  return true;
}

function compute(v) {
  const e = engineOf(v);
  const ids = v.mods || [];
  const selected = ids.map(modById).filter(Boolean);
  let scale = 1;
  let boost = e.boost || 0;
  const adds = [];
  const warnings = [];
  let traction = num(v.traction, 0.6);
  let weight = num(v.weight, 4000);
  let finalScale = 1;
  let forged = false;
  let fuelSystem = false;
  let kit = false;
  for (const m of selected) {
    if (m.mult) {
      if ((m.id === "blower" || m.id === "turbokit") && kit) {
        warnings.push("A supercharger and a turbo kit do not go on together. The sheet uses the first one.");
        continue;
      }
      if (m.id === "blower" || m.id === "turbokit") kit = true;
      scale *= m.mult;
      boost += m.boost || 0;
    }
  }
  const fi = e.aspiration === "fi" || kit;
  for (const m of selected) {
    if (m.mult) continue;
    let a = m.add || 0;
    if (m.fiAdd && fi) a += m.fiAdd;
    if (a) adds.push(a);
    if (m.boost) boost += m.boost;
    if (m.traction) traction += m.traction;
    if (m.weight) weight += m.weight;
    if (m.finalScale) finalScale *= m.finalScale;
    if (m.forged) forged = true;
    if (m.fuelSystem) fuelSystem = true;
  }
  adds.sort((a, b) => b - a);
  let dim = 1;
  for (const a of adds) { scale += a * dim; dim *= 0.82; }
  if (v.fuel === "E85" && fuelSystem) scale *= 1.03;
  if (v.fuel === "87" && boost > 6) warnings.push("87 octane plus boost is how pistons get lunch. Use 93 or E85 before you add timing.");
  if (kit && !forged && scale > 1.35) warnings.push("This boost on a stock bottom end is a gamble. Forged pistons belong in the budget.");
  if (e.fuelKind === "gas" && scale > 1.45 && !fuelSystem) warnings.push("The fuel system is the limiter before the calibration is.");
  if (fi && e.fuelKind === "gas" && (boost - (e.boost || 0)) > 2 && !ids.includes("plugs")) warnings.push("Colder plugs belong with the extra boost.");
  if (ids.includes("cam") && !ids.includes("springs")) warnings.push("That cam wants matching valve springs.");
  if (ids.includes("cam") && !ids.includes("tune")) warnings.push("A cam without a calibration just moves the torque curve and the idle.");
  traction = clamp(traction, 0.3, 1.05);
  const loss = v.trans === "manual" ? 0.15 : (v.driven === "awd" ? 0.2 : 0.18);
  const gears = (v.gears && v.gears.length) ? v.gears : DATA.boxes[v.box].gears;
  return {
    engine: e, scale, boost, traction, weight, cda: num(v.cda, 8),
    final: num(v.final, 3.5) * finalScale, loss, forged, fuelSystem, fi,
    crank: e.hp * scale, tq: e.tq * scale, whp: e.hp * scale * (1 - loss),
    wtq: e.tq * scale * (1 - loss), warnings, gears,
    diam: tireDiameterIn(num(v.tireW, 275), num(v.tireA, 40), num(v.tireR, 18)),
    fuel: v.fuel
  };
}

function lambdaFor(load, spec, goal) {
  if (spec.engine.fuelKind === "diesel") return null;
  let wot = spec.fuel === "87" ? 0.82 : spec.fuel === "E85" ? 0.8 : 0.85;
  if (spec.boost > 14) wot -= 0.02;
  if (goal === "tow") wot += 0.03;
  if (load < 25) return 1;
  if (load < 45) return 0.98;
  if (load < 65) return 0.92;
  if (load < 85) return Math.round(((wot + 0.92) / 2) * 100) / 100;
  return Math.round(wot * 100) / 100;
}

function timingFor(load, rpm, spec, goal) {
  const e = spec.engine;
  if (e.fuelKind === "diesel") {
    let t = 11 - (load / 100) * 5;
    if (goal === "tow") t -= 2;
    if (goal === "track") t += 1;
    return Math.round(clamp(t, 3, 14) * 10) / 10;
  }
  if (load <= 30 && spec.boost < 3) {
    let cruise = 30;
    if (spec.fuel === "87") cruise -= 2;
    if (spec.fuel === "E85") cruise += 2;
    return cruise;
  }
  let base = spec.fi ? 20 : 28;
  base -= Math.max(0, spec.boost - (e.boost || 0)) * 0.45;
  const loadFactor = 1 - (load / 100) * (spec.fi ? 0.32 : 0.2);
  const x = rpm / e.redline;
  const rpmFactor = 1 - Math.abs(x - 0.55) * 0.45;
  let t = base * loadFactor * (0.75 + 0.25 * rpmFactor);
  if (spec.fuel === "87") t -= 2.5;
  if (spec.fuel === "91") t -= 1;
  if (spec.fuel === "E85") t += 3;
  if (goal === "tow") t -= 2;
  if (goal === "daily") t -= 1;
  if (goal === "track") t += 0.8;
  const cap = spec.fuel === "E85" ? 30 : 26;
  return Math.round(clamp(t, 6, cap) * 10) / 10;
}

function boostSchedule(spec, goal) {
  if ((spec.boost || 0) < 1) return null;
  const stock = spec.engine.boost || 0;
  let target = spec.boost;
  if (goal === "daily") target = stock ? Math.min(spec.boost, stock + 1.5) : spec.boost * 0.8;
  if (goal === "tow") target = stock ? Math.min(spec.boost, stock + 1) : spec.boost * 0.65;
  if (goal === "track" && spec.fuel === "E85") target += 0.8;
  const cap = (stock || 8) + (spec.fuel === "E85" ? 5 : spec.fuel === "87" ? 1 : 3);
  target = Math.min(target, Math.max(spec.boost, cap));
  return spec.gears.map((_, i) => {
    let g = target;
    if (i === 0) g *= 0.62;
    else if (i === 1) g *= 0.86;
    else if (i === spec.gears.length - 1) g *= 0.94;
    return [i + 1, Math.round(g * 10) / 10];
  });
}

function plugAdvice(spec) {
  const over = spec.crank - spec.engine.hp;
  const colder = over > 180 ? "two steps colder" : over > 60 ? "one step colder" : "stock heat range";
  let gap = "0.044 in";
  if (spec.boost >= 16) gap = "0.022 in";
  else if (spec.boost >= 10) gap = "0.028 in";
  else if (spec.boost >= 5) gap = "0.032 in";
  return colder + ", gap about " + gap;
}

function buildTune(v) {
  const spec = compute(v);
  const goal = v.goal || "street";
  const loads = [20, 40, 60, 80, 100];
  const rpms = [];
  for (let r = 2000; r <= Math.min(spec.engine.redline, 7000); r += 1000) rpms.push(r);
  const timing = loads.map((load) => rpms.map((rpm) => timingFor(load, rpm, spec, goal)));
  const lambda = spec.engine.fuelKind === "diesel" ? null : loads.map((load) => lambdaFor(load, spec, goal));
  const boost = boostSchedule(spec, goal);
  return { spec, goal, loads, rpms, timing, lambda, boost, plugs: plugAdvice(spec) };
}

function tuneCsv(t) {
  const lines = ["AI Car Tuner discussion sheet", "Fuel," + t.spec.fuel, "Goal," + t.goal];
  if (t.lambda) {
    lines.push("Lambda");
    lines.push(["Load"].concat(t.rpms).join(","));
    t.loads.forEach((load, i) => lines.push([load + "%"].concat([t.lambda[i]]).join(",")));
    lines.push("Gasoline-scale AFR is lambda times 14.7. E85 stoich is 9.8, so do not type a gasoline AFR into an E85 lambda table.");
  }
  lines.push("Timing degrees");
  lines.push(["Load"].concat(t.rpms).join(","));
  t.loads.forEach((load, i) => lines.push([load + "%"].concat(t.timing[i]).join(",")));
  if (t.boost) {
    lines.push("Boost psi by gear");
    t.boost.forEach((row) => lines.push("G" + row[0] + "," + row[1]));
  }
  return lines.join("\n");
}

function passOpts(spec) {
  return {
    engine: spec.engine, gears: spec.gears, finalDrive: spec.final, diam: spec.diam,
    weight: spec.weight, loss: spec.loss, torqueScale: spec.scale,
    tractionG: spec.traction, cda: spec.cda
  };
}

function sampleNow(spec) {
  if (state.source === "obd" && obd.connected) {
    const s = obd.sample;
    return {
      rpm: s.rpm || 0, speed: s.speed || 0, boost: s.boost || 0, afr: s.afr || 0,
      coolant: s.coolant || 0, load: s.load || 0, throttle: s.throttle || 0, timing: s.timing || 0
    };
  }
  return {
    rpm: sim.rpm, speed: sim.speed, boost: sim.boost, afr: sim.afr,
    coolant: sim.coolant, load: sim.load, throttle: sim.throttle * 100, timing: sim.timing
  };
}

function integrate(spec, dt) {
  const e = spec.engine;
  if (sim.pull) { sim.throttle = 1; sim.brake = 0; sim.auto = true; sim.neutral = false; }
  if (sim.neutral) {
    const target = e.idle + sim.throttle * (e.redline - e.idle) * 0.75;
    sim.rpm += (target - sim.rpm) * Math.min(1, dt * 3);
    const force = wheelForceLb({
      engine: e, rpm: e.idle, speed: sim.speed, gear: 0, finalDrive: spec.final,
      diam: spec.diam, weight: spec.weight, loss: spec.loss, torqueScale: spec.scale,
      tractionG: spec.traction, cda: spec.cda, throttle: 0, brake: sim.brake
    });
    const prev = sim.speed;
    sim.speed = Math.max(0, sim.speed + (force / (spec.weight / 32.174) / 1.46667) * dt);
    sim.g = dt > 0 ? ((sim.speed - prev) / dt) / 21.9 : 0;
  } else {
    let gear = clamp(sim.gear, 1, spec.gears.length);
    let rpm = rpmAtSpeed(Math.max(sim.speed, 0.2), spec.gears[gear - 1], spec.final, spec.diam);
    if (sim.auto && rpm > e.redline * 0.97 && gear < spec.gears.length && sim.throttle > 0.45) {
      gear += 1;
      rpm = rpmAtSpeed(sim.speed, spec.gears[gear - 1], spec.final, spec.diam);
    }
    if (sim.auto && gear > 1 && rpm < e.idle * 1.15 && sim.throttle < 0.25 && sim.speed > 8) {
      gear -= 1;
      rpm = rpmAtSpeed(sim.speed, spec.gears[gear - 1], spec.final, spec.diam);
    }
    sim.gear = gear;
    const force = wheelForceLb({
      engine: e, rpm: Math.max(rpm, e.idle), speed: sim.speed, gear: spec.gears[gear - 1],
      finalDrive: spec.final, diam: spec.diam, weight: spec.weight, loss: spec.loss,
      torqueScale: spec.scale, tractionG: spec.traction, cda: spec.cda,
      throttle: sim.throttle, brake: sim.brake
    });
    const prev = sim.speed;
    const a = force / (spec.weight / 32.174);
    sim.speed = Math.max(0, sim.speed + (a / 1.46667) * dt);
    sim.g = dt > 0 ? ((sim.speed - prev) / dt) / 21.9 : 0;
    sim.rpm = rpmAtSpeed(Math.max(sim.speed, 0.15), spec.gears[gear - 1], spec.final, spec.diam);
    if (sim.rpm < e.idle) sim.rpm = e.idle;
    if (sim.speed < 1 && sim.throttle < 0.15) sim.rpm = e.idle;
  }
  const load = sim.neutral ? sim.throttle * 40 : sim.throttle * (40 + 60 * Math.min(1, sim.rpm / e.redline));
  sim.load = load;
  const rpmF = sim.rpm / e.redline;
  if (spec.boost < 0.8) sim.boost = -8 * (1 - sim.throttle) - 0.4;
  else {
    const spool = clamp((rpmF - 0.22) / 0.38, 0, 1);
    sim.boost = spec.boost * spool * Math.max(sim.throttle, 0.05);
  }
  sim.coolant += ((192 + sim.throttle * 22) - sim.coolant) * dt * 0.04;
  sim.iat += ((78 + Math.max(0, sim.boost) * 2.4) - sim.iat) * dt * 0.25;
  sim.oil += ((sim.coolant + 8) - sim.oil) * dt * 0.03;
  const lam = lambdaFor(sim.load, spec, active().goal) || 0.7;
  sim.lambda = lam;
  sim.afr = lam * (STOICH[spec.fuel] || 14.7);
  sim.timing = timingFor(sim.load, sim.rpm, spec, active().goal);
  sim.stft = Math.sin(performance.now() / 700) * 2.2;
  if (sim.pull) {
    sim.pullT += dt;
    sim.pullDist += sim.speed * 1.46667 * dt;
    if (sim.pullT60 == null && sim.speed >= 60) sim.pullT60 = sim.pullT;
    if (sim.pullDist >= 1320 || sim.pullT > 35) finishPull(spec);
  }
}

function finishPull(spec) {
  sim.pull = false;
  sim.throttle = 0.12;
  state.runs.unshift({
    id: uid(), when: Date.now(), name: active().name, whp: Math.round(spec.whp),
    t60: sim.pullT60 ? Math.round(sim.pullT60 * 100) / 100 : null,
    et: sim.pullDist >= 1320 ? Math.round(sim.pullT * 100) / 100 : null,
    trap: Math.round(sim.speed * 10) / 10, played: true
  });
  state.runs = state.runs.slice(0, 12);
  save();
  if (state.view === "perf") render();
  toast("Pass logged");
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTick) / 1000);
  lastTick = now;
  const v = active();
  const spec = compute(v);
  if (state.source !== "obd") integrate(spec, dt);
  else if (obd.sample.speed != null) {
    const prev = sim.speed;
    sim.speed = obd.sample.speed;
    sim.rpm = obd.sample.rpm || sim.rpm;
    sim.g = dt > 0 ? ((sim.speed - prev) / dt) / 21.9 : 0;
  }
  if (state.recording) {
    state._acc = (state._acc || 0) + dt;
    if (state._acc >= 0.1) {
      state._acc = 0;
      const s = sampleNow(spec);
      s.t = Math.round((state.buffer.length ? state.buffer[state.buffer.length - 1].t + 0.1 : 0) * 10) / 10;
      state.buffer.push(s);
      if (state.buffer.length > 1800) state.buffer.shift();
      if (state.view === "log") {
        const count = document.getElementById("sample-count");
        if (count) count.textContent = String(state.buffer.length);
        paintLogChart();
      }
    }
  }
  if (state.view === "live" || state.view === "perf") paintDynamic(spec);
  requestAnimationFrame(tick);
}

function fmt(n, d) {
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(d);
}

function paintDynamic(spec) {
  const src = state.source === "obd" && obd.connected ? obd.sample : null;
  const rpm = src ? (src.rpm || 0) : sim.rpm;
  const speed = src ? (src.speed || 0) : sim.speed;
  const boost = src ? (src.boost || 0) : sim.boost;
  const afr = src ? (src.afr || 0) : sim.afr;
  deskPeaks.rpm = Math.max(deskPeaks.rpm, rpm);
  deskPeaks.spd = Math.max(deskPeaks.spd, speed);
  deskPeaks.boost = Math.max(deskPeaks.boost, boost);
  deskPeaks.afr = Math.max(deskPeaks.afr, afr || 0);
  const sto = STOICH[spec.fuel] || 14.7;
  if (window.BFTPremium) {
    BFTPremium.set("a-rpm", rpm, 0, spec.engine.redline, deskPeaks.rpm);
    BFTPremium.set("a-spd", speed, 0, 160, deskPeaks.spd);
    BFTPremium.set("a-boost", boost, -10, Math.max(20, spec.boost + 6), deskPeaks.boost);
    BFTPremium.set("a-afr", afr, sto * 0.75, sto * 1.08, deskPeaks.afr);
  }
  setText("s-cool", Math.round(src ? (src.coolant || 0) : sim.coolant) + "°F");
  setText("s-iat", Math.round(src ? (src.iat || 0) : sim.iat) + "°F");
  setText("s-load", Math.round(src ? (src.load || 0) : sim.load) + "%");
  setText("s-thr", Math.round(src ? (src.throttle || 0) : sim.throttle * 100) + "%");
  setText("s-tim", fmt(src ? (src.timing || 0) : sim.timing, 1) + "°");
  setText("s-g", fmt(sim.g, 2) + " g");
  setText("s-gear", sim.neutral ? "N" : String(sim.gear));
  setText("s-stft", fmt(src ? (src.stft || 0) : sim.stft, 1) + "%");
  const pull = document.getElementById("pull-read");
  if (pull && sim.pull) {
    pull.textContent = "Rolling · " + fmt(sim.pullT, 1) + "s · " + Math.round(sim.speed) + " mph · " + Math.round(sim.pullDist) + " ft";
  }
}
function setText(id, value) {
  const n = document.getElementById(id);
  if (n) n.textContent = value;
}
function setArc(id, value, min, max) {
  const n = document.getElementById(id);
  if (!n) return;
  const t = clamp((value - min) / (max - min || 1), 0, 1);
  n.setAttribute("stroke-dasharray", (t * 193).toFixed(1) + " 300");
}

const deskPeaks = { rpm: 0, spd: 0, boost: -10, afr: 0 };

function gauge(arcId, valueId, label, color) {
  return `<div class="gauge card">${BFTPremium.markup(arcId, { face: "carbon", glow: color, needle: color, unit: label, redline: 0.84 })}</div>`;
}

const DESK_VIEWS = { garage: 1, live: 1, perf: 1, curves: 1, mods: 1, tune: 1, dream: 1, math: 1, diag: 1, scan: 1, log: 1, builds: 1, unlocks: 1, compacts: 1, guide: 1 };
function viewFromHash() {
  const id = decodeURIComponent((location.hash || "").replace(/^#/, ""));
  return DESK_VIEWS[id] ? id : "";
}
function go(view) {
  state.view = view;
  if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  save();
  render();
}
function render() {
  if (typeof scanOnView === "function") scanOnView(state.view);
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === state.view));
  const v = active();
  document.getElementById("carname").textContent = v.name;
  const conn = document.getElementById("conn");
  conn.textContent = obd.connected ? "Adapter" : "Simulator";
  conn.classList.toggle("on", obd.connected);
  const root = document.getElementById("view");
  const views = { garage: viewGarage, live: viewLive, perf: viewPerf, curves: viewCurves, mods: viewMods, tune: viewTune, dream: viewDream, math: viewMath, diag: viewDiag, scan: viewScan, log: viewLog, builds: viewBuilds, unlocks: viewUnlocks, compacts: viewCompacts, guide: viewGuide };
  root.innerHTML = (views[state.view] || viewGarage)(v, compute(v));
  bind(root);
  if (state.view === "curves") drawCurves();
  if (state.view === "log") paintLogChart();
  if (state.view === "math") {
    paintSpeedCalc();
    paintTireCalc();
    paintInj();
    paintCr();
    paintTrap();
    paintBoostCalc();
  }
  if (state.view === "live" || state.view === "perf") paintDynamic(compute(v));
}

function bind(root) {
  root.querySelectorAll("[data-act]").forEach((el) => {
    const evt = el.dataset.evt || "click";
    el.addEventListener(evt, () => actions[el.dataset.act](el));
  });
}

const actions = {
  saveVehicle(el) {
    const v = active();
    const f = el.closest("form");
    v.name = f.name.value.trim() || v.name;
    v.engine = f.engine.value;
    v.trans = f.trans.value;
    v.driven = f.driven.value;
    v.fuel = engineOf(v).fuelKind === "diesel" ? "diesel" : f.fuel.value;
    v.goal = f.goal.value;
    v.weight = num(f.weight.value, v.weight);
    v.traction = num(f.traction.value, v.traction);
    v.cda = num(f.cda.value, v.cda);
    v.final = num(f.final.value, v.final);
    v.tireW = num(f.tireW.value, v.tireW);
    v.tireA = num(f.tireA.value, v.tireA);
    v.tireR = num(f.tireR.value, v.tireR);
    v.miles = num(f.miles.value, v.miles);
    v.oilAt = num(f.oilAt.value, v.oilAt);
    v.box = f.box.value;
    if (f.gears.value.trim()) {
      const gears = f.gears.value.split(",").map((x) => parseFloat(x.trim())).filter((n) => n > 0);
      if (gears.length) v.gears = gears;
    }
    save();
    toast("Vehicle saved");
    render();
  },
  pickBox(el) {
    const box = DATA.boxes[el.value];
    const gears = el.form.gears;
    if (box && gears) gears.value = box.gears.join(", ");
  },
  addPreset(el) {
    const p = DATA.presets.find((x) => x.name === el.dataset.name);
    const v = blankVehicle(p);
    state.vehicles.push(v);
    state.activeId = v.id;
    save();
    toast("Added " + v.name);
    render();
  },
  pickFitmentYear(el) {
    fitmentUi.year = el.value;
    fitmentUi.make = "";
    fitmentUi.model = "";
    fitmentUi.engine = "";
    fitmentUi.status = "loading";
    BFTFitment.loadYear(fitmentUi.year).then(() => {
      fitmentUi.status = "ready";
      render();
    }).catch((err) => {
      fitmentUi.status = "error";
      fitmentUi.error = err && err.message ? err.message : "That model year did not load.";
      render();
    });
  },
  pickFitmentMake(el) {
    fitmentUi.make = el.value;
    fitmentUi.model = "";
    fitmentUi.engine = "";
    render();
  },
  pickFitmentModel(el) {
    fitmentUi.model = el.value;
    fitmentUi.engine = "";
    render();
  },
  pickFitmentEngine(el) {
    fitmentUi.engine = el.value;
    render();
  },
  addFitmentVehicle() {
    const sel = currentFitmentSelection();
    if (!sel || !sel.engine) { toast("Choose year, make, model, and engine"); return; }
    const preset = presetForFitment(sel);
    let v;
    if (preset) {
      v = blankVehicle(preset);
    } else {
      const current = active();
      v = blankVehicle({
        name: sel.year + " " + sel.make + " " + sel.model,
        engine: current.engine,
        year: sel.year,
        trans: current.trans,
        driven: current.driven,
        weight: current.weight,
        traction: current.traction,
        cda: current.cda,
        tireW: current.tireW,
        tireA: current.tireA,
        tireR: current.tireR,
        final: current.final,
        box: current.box,
        fuel: current.fuel,
        miles: current.miles,
        oilAt: current.oilAt,
        goal: current.goal,
        group: current.group || "",
        simFromPrevious: true
      });
      v.gears = (current.gears || []).slice();
    }
    v.year = sel.year;
    v.make = sel.make;
    v.model = sel.model;
    v.engineLabel = sel.engine;
    v.fitment = sel;
    v.name = sel.year + " " + sel.make + " " + sel.model;
    if (preset) v.name = preset.name;
    state.vehicles.push(v);
    state.activeId = v.id;
    save();
    toast("Added " + v.name);
    render();
  },
  searchPlatforms(el) {
    state.platformQuery = el.value;
    render();
    const input = document.querySelector('[name="platformQuery"]');
    if (input) {
      input.focus();
      const len = input.value.length;
      input.setSelectionRange(len, len);
    }
  },
  filterPlatforms(el) {
    state.platformGroup = el.dataset.group || "All";
    render();
  },
  setActive(el) {
    state.activeId = el.value;
    save();
    render();
  },
  emailCompact() {
    const v = active();
    window.location.href = "mailto:scott@blackflagtuning.com?subject=" + encodeURIComponent("Compacts — " + v.name) + "&body=" + encodeURIComponent(compactEmailBody(v));
  },
  emailUnlock() {
    const v = active();
    const u = unlockFor(v);
    const spec = engineOf(v);
    const body = [
      "Vehicle: " + v.name,
      "Year: " + (v.year || ""),
      "Engine: " + (spec.name || v.engine),
      "Path: " + u.title,
      "Tool: " + u.tools.map((t) => t.name + " " + t.url).join(", "),
      famLine(v),
      "We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk.",
      "",
      "VIN:"
    ].join("\n");
    window.location.href = "mailto:scott@blackflagtuning.com?subject=" + encodeURIComponent("Unlock — " + v.name) + "&body=" + encodeURIComponent(body);
  },
  deleteVehicle() {
    if (state.vehicles.length < 2) { toast("Keep at least one vehicle"); return; }
    state.vehicles = state.vehicles.filter((v) => v.id !== state.activeId);
    state.activeId = state.vehicles[0].id;
    save();
    render();
  },
  exportData() {
    download("ai-car-tuner-backup.json", JSON.stringify(state, null, 2), "application/json");
  },
  importData(el) {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const next = JSON.parse(reader.result);
        if (!next.vehicles || !next.vehicles.length) throw new Error("empty");
        state = next;
        state.recording = false;
        state.buffer = [];
        save();
        toast("Backup restored");
        render();
      } catch (e) { toast("That file is not a tuner backup"); }
    };
    reader.readAsText(file);
  },
  throttle(el) { sim.throttle = num(el.value, 0) / 100; },
  brake(el) { sim.brake = num(el.value, 0) / 100; },
  gearDown() { sim.auto = false; sim.neutral = false; sim.gear = Math.max(1, sim.gear - 1); syncAutoBox(); },
  gearUp() {
    sim.auto = false; sim.neutral = false;
    sim.gear = Math.min(compute(active()).gears.length, sim.gear + 1);
    syncAutoBox();
  },
  neutral() { sim.neutral = !sim.neutral; },
  toggleAuto(el) { sim.auto = el.checked; },
  startPull() {
    sim.pull = true; sim.pullT = 0; sim.pullDist = 0; sim.pullT60 = null;
    sim.speed = 0.2; sim.gear = 1; sim.neutral = false; sim.brake = 0;
    toast("Full throttle until the quarter mile");
  },
  stopPull() { sim.pull = false; sim.throttle = 0.12; },
  logPredict() {
    const spec = compute(active());
    const r = predictPass(passOpts(spec));
    state.runs.unshift({ id: uid(), when: Date.now(), name: active().name, whp: Math.round(spec.whp), t60: r.t60, et: r.et, trap: r.trap, played: false });
    state.runs = state.runs.slice(0, 12);
    save();
    toast("Model pass saved");
    render();
  },
  toggleMod(el) {
    const v = active();
    const id = el.value;
    let mods = v.mods.slice();
    if (el.checked) {
      if (id === "blower") mods = mods.filter((m) => m !== "turbokit");
      if (id === "turbokit") mods = mods.filter((m) => m !== "blower");
      if (!mods.includes(id)) mods.push(id);
    } else mods = mods.filter((m) => m !== id);
    v.mods = mods;
    save();
    render();
  },
  clearMods() { active().mods = []; save(); render(); },
  copyTune() {
    const text = document.getElementById("tune-text").textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast("Copied"), () => fallbackCopy(text));
    } else fallbackCopy(text);
  },
  downloadTune() { download("tune-sheet.csv", tuneCsv(buildTune(active())), "text/csv"); },
  setGoal(el) { active().goal = el.value; save(); render(); },
  setFuel(el) { active().fuel = el.value; save(); render(); },
  dream(el) {
    const f = el.closest("form");
    state.dream = planBuild(active(), num(f.budget.value, 5000), f.goal.value);
    state.dreamGoal = f.goal.value;
    state.dreamBudget = num(f.budget.value, 5000);
    render();
  },
  applyDream() {
    if (!state.dream) return;
    active().mods = state.dream.ids.slice();
    active().goal = state.dreamGoal || active().goal;
    save();
    toast("Parts are on this vehicle");
    go("mods");
  },
  calcSpeed() { paintSpeedCalc(); },
  calcTire() { paintTireCalc(); },
  calcInj() { paintInj(); },
  calcCr() { paintCr(); },
  calcTrap() { paintTrap(); },
  calcBoost() { paintBoostCalc(); },
  lookupCode(el) {
    const typed = document.getElementById("code-q");
    const fromEl = el && el.dataset ? el.dataset.code : "";
    state.codeQuery = (fromEl || (typed ? typed.value : "")).trim().toUpperCase();
    render();
  },
  async readCodes() {
    if (!obd.connected) { toast("Connect an adapter first"); return; }
    try {
      const raw = await elm("03");
      obd.codes = parseDtcs(raw);
      toast(obd.codes.length ? obd.codes.length + " codes" : "No codes stored");
      render();
    } catch (e) { toast("Could not read codes"); }
  },
  async clearCodes() {
    if (!obd.connected) { toast("Connect an adapter first"); return; }
    if (!confirm("Clear stored codes? This resets readiness and an emissions test fails until the monitors run again.")) return;
    try {
      await elm("04");
      obd.codes = [];
      toast("Clear sent. Cycle the key and rescan.");
      render();
    } catch (e) { toast("Clear failed"); }
  },
  async scanNow() {
    await scanReadVehicle();
    toast(scanState().error || "Scan finished");
    render();
  },
  async scanClear() {
    await scanClearVehicle();
    toast(scanState().error || "Clear finished");
    render();
  },
  async scanO2() {
    await scanGatedService(0x05, "Mode 05");
    toast(scanState().error || scanState().note || "Mode 05");
    render();
  },
  async scanRoutine() {
    await scanGatedService(0x08, "Mode 08");
    toast(scanState().error || scanState().note || "Mode 08");
    render();
  },
  async scanLive() {
    try {
      await scanToggleLive();
      if (!scanState().error) toast(scanLiveRunning() ? "Live data" : "Live stopped");
    } catch (e) {
      scanState().error = e.message || "Live data failed";
      toast(scanState().error);
    }
    render();
  },
  async scanSaePack() {
    try {
      const dtcRes = await fetch("../packs/catalog/sae.j1979/dtc.json");
      const modRes = await fetch("../packs/catalog/sae.j1979/module.json");
      if (!dtcRes.ok || !modRes.ok) throw new Error("SAE pack did not load");
      const id = scanLoadPack({ id: "sae.j1979", dtcs: await dtcRes.json(), modules: await modRes.json() });
      scanState().packName = id;
      if (scanState().report) scanDecorate(scanState().report);
      toast("Loaded " + id);
    } catch (e) {
      scanState().error = e.message || "Pack failed";
      toast(scanState().error);
    }
    render();
  },
  async scanSamplePack() {
    try {
      const id = await scanLoadSamplePack();
      toast("Loaded " + id);
    } catch (e) {
      scanState().error = e.message || "Pack failed";
      toast(scanState().error);
    }
    render();
  },
  async scanPackFile(el) {
    const file = el.files && el.files[0];
    if (!file) return;
    try {
      const id = scanLoadPack(JSON.parse(await file.text()));
      scanState().packName = id;
      if (scanState().report) scanDecorate(scanState().report);
      toast("Loaded " + id);
    } catch (e) {
      scanState().error = e.message || "Pack failed";
      toast(scanState().error);
    }
    render();
  },
  scanJson() {
    if (!scanState().report) { toast("Read the vehicle first"); return; }
    scanSyncForm();
    scanDownload();
  },
  scanPrint() { window.print(); },
  toggleRec() {
    state.recording = !state.recording;
    if (state.recording) { state.buffer = []; state._acc = 0; toast("Logging"); }
    else toast("Log paused");
    render();
  },
  saveLog() {
    if (!state.buffer.length) { toast("Nothing recorded"); return; }
    state.logs.unshift({ id: uid(), when: Date.now(), name: active().name, samples: state.buffer.slice() });
    state.logs = state.logs.slice(0, 8);
    save();
    toast("Session kept");
    render();
  },
  exportLog() {
    const rows = state.buffer.length ? state.buffer : ((state.logs[0] && state.logs[0].samples) || []);
    if (!rows.length) { toast("No samples"); return; }
    const head = "t,rpm,speed,boost,afr,coolant,load,throttle,timing";
    const body = rows.map((s) => [s.t, s.rpm, s.speed, s.boost, s.afr, s.coolant, s.load, s.throttle, s.timing].map((n) => Number(n).toFixed(2)).join(","));
    download("datalog.csv", head + "\n" + body.join("\n"), "text/csv");
  },
  loadLog(el) {
    const log = state.logs.find((l) => l.id === el.dataset.id);
    if (!log) return;
    state.buffer = log.samples.slice();
    state.recording = false;
    render();
  },
  deleteLog(el) {
    state.logs = state.logs.filter((l) => l.id !== el.dataset.id);
    save();
    render();
  },
  channel(el) {
    const id = el.value;
    if (el.checked) { if (!state.channels.includes(id)) state.channels.push(id); }
    else state.channels = state.channels.filter((c) => c !== id);
    save();
    paintLogChart();
  },
  addPost(el) {
    const f = el.closest("form");
    const title = f.title.value.trim();
    if (!title) { toast("Name the build"); return; }
    state.posts.unshift({ id: uid(), title, vehicle: f.vehicle.value.trim(), whp: num(f.whp.value, 0), note: f.note.value.trim() });
    save();
    toast("Saved in this browser");
    render();
  },
  deletePost(el) {
    state.posts = state.posts.filter((p) => p.id !== el.dataset.id);
    save();
    render();
  },
  addShop(el) {
    const f = el.closest("form");
    if (!f.shop.value.trim()) return;
    state.shops.push({ id: uid(), name: f.shop.value.trim(), city: f.city.value.trim(), note: f.shopnote.value.trim() });
    save();
    render();
  },
  deleteShop(el) {
    state.shops = state.shops.filter((s) => s.id !== el.dataset.id);
    save();
    render();
  },
  saveKeys(el) {
    const f = el.closest("form");
    state.keys = { count: num(f.count.value, 0), note: f.keynote.value.trim() };
    save();
    toast("Key notes saved");
  }
};

function syncAutoBox() {
  const box = document.getElementById("auto-shift");
  if (box) box.checked = sim.auto;
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
  toast("Copied");
}
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function viewGarage(v, spec) {
  const pass = predictPass(passOpts(spec));
  const due = v.miles - v.oilAt;
  const oil = due >= state.oilInterval;
  const engines = Object.keys(DATA.engines).map((id) => `<option value="${id}" ${id === v.engine ? "selected" : ""}>${esc(DATA.engines[id].name)}</option>`).join("");
  const boxes = Object.keys(DATA.boxes).map((id) => `<option value="${id}" ${id === v.box ? "selected" : ""}>${esc(DATA.boxes[id].name)}</option>`).join("");
  const fuels = ["87", "91", "93", "E85"].map((f) => `<option ${f === v.fuel ? "selected" : ""}>${f}</option>`).join("");
  const goals = ["daily", "street", "track", "tow"].map((g) => `<option value="${g}" ${g === v.goal ? "selected" : ""}>${g}</option>`).join("");
  const cars = state.vehicles.map((c) => `<option value="${c.id}" ${c.id === v.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  const groups = (DATA.platformGroups || ["Muscle", "Tuner", "Euro", "Truck"]).map((g) =>
    `<button type="button" class="chip ${state.platformGroup === g ? "on" : ""}" data-act="filterPlatforms" data-group="${esc(g)}">${esc(g)}</button>`
  ).join("");
  const q = (state.platformQuery || "").trim().toLowerCase();
  const group = state.platformGroup || "All";
  const filtered = DATA.presets.filter((p) => {
    if (group !== "All" && p.group !== group) return false;
    if (!q) return true;
    const hay = [p.name, p.group, DATA.engines[p.engine].name, String(p.year), p.driven, p.trans].join(" ").toLowerCase();
    return hay.includes(q);
  });
  const presets = filtered.map((p) => `<button type="button" class="preset" data-act="addPreset" data-name="${esc(p.name)}"><b>${esc(p.name)}</b><br><span class="muted">${esc(DATA.engines[p.engine].name)} · ${p.weight} lb</span></button>`).join("")
    || `<p class="muted">No platforms match that search.</p>`;
  const vehiclePlatforms = platformsForVehicle(v);
  return `<h1>Garage</h1><p class="sub">Cars and trucks across muscle, tuner, Euro, and diesel platforms. One vehicle drives the power estimate, the pass model, the tune sheet, and the log.</p>
  ${renderFitmentPicker()}
  <div class="grid g4">
    <div class="card stat"><span>Wheel horsepower</span><b>${Math.round(spec.whp)}</b><span>from ${Math.round(spec.crank)} crank</span></div>
    <div class="card stat"><span>Model 0-60</span><b>${pass.t60 || "—"}s</b><span>quarter ${pass.et || "—"}s @ ${pass.trap}</span></div>
    <div class="card stat"><span>Wheel torque</span><b>${Math.round(spec.wtq)}</b><span>lb-ft, estimated</span></div>
    <div class="card stat"><span>Oil</span><b class="${oil ? "bad" : "good"}">${oil ? "Due" : "Ok"}</b><span>${Math.max(0, state.oilInterval - due).toLocaleString()} mi to ${state.oilInterval.toLocaleString()}</span></div>
  </div>
  ${spec.warnings.map((w) => `<p class="note">${esc(w)}</p>`).join("")}
  <div class="grid g2" style="margin-top:12px">
    <form class="card">
      <h2>This vehicle</h2>
      <div class="field">Switch<select data-act="setActive" data-evt="change">${cars}</select></div>
      ${v.fitment ? `<p class="muted">${esc(v.fitment.year)} ${esc(v.fitment.make)} ${esc(v.fitment.model)} · ${esc(v.fitment.engine)}</p>` : ""}
      ${v.simFromPrevious ? `<p class="note">Power and chassis numbers below are still from the previous vehicle. Edit them if you have measured figures. Stock hp and torque appear only when the platform table lists them.</p>` : ""}
      ${v.fitment ? `<div style="margin:8px 0 12px"><h2>Matching platform</h2>${renderPlatformCards(vehiclePlatforms)}</div>` : ""}
      <div class="grid g2">
        <label class="field">Name<input name="name" value="${esc(v.name)}"></label>
        <label class="field">Engine<select name="engine">${engines}</select></label>
        <label class="field">Trans<select name="trans"><option ${v.trans === "auto" ? "selected" : ""}>auto</option><option ${v.trans === "manual" ? "selected" : ""}>manual</option></select></label>
        <label class="field">Drive<select name="driven"><option ${v.driven === "rwd" ? "selected" : ""}>rwd</option><option ${v.driven === "awd" ? "selected" : ""}>awd</option><option ${v.driven === "fwd" ? "selected" : ""}>fwd</option></select></label>
        <label class="field">Fuel<select name="fuel">${engineOf(v).fuelKind === "diesel" ? "<option>diesel</option>" : fuels}</select></label>
        <label class="field">Goal<select name="goal">${goals}</select></label>
        <label class="field">Weight, lb<input name="weight" type="number" value="${v.weight}"></label>
        <label class="field">Traction, g<input name="traction" type="number" step="0.01" value="${v.traction}"></label>
        <label class="field">CdA, ft²<input name="cda" type="number" step="0.1" value="${v.cda}"></label>
        <label class="field">Final drive<input name="final" type="number" step="0.01" value="${v.final}"></label>
        <label class="field">Tire width<input name="tireW" type="number" value="${v.tireW}"></label>
        <label class="field">Aspect<input name="tireA" type="number" value="${v.tireA}"></label>
        <label class="field">Wheel<input name="tireR" type="number" value="${v.tireR}"></label>
        <label class="field">Odometer<input name="miles" type="number" value="${v.miles}"></label>
        <label class="field">Last oil, mi<input name="oilAt" type="number" value="${v.oilAt}"></label>
        <label class="field">Gearbox<select name="box" data-act="pickBox" data-evt="change">${boxes}</select></label>
      </div>
      <label class="field" style="margin-top:8px">Ratios, 1st to top<input name="gears" value="${esc(v.gears.map((g) => Number(g).toFixed(2)).join(", "))}"></label>
      <div class="row" style="margin-top:12px">
        <button class="primary" type="button" data-act="saveVehicle">Save vehicle</button>
        <button class="danger" type="button" data-act="deleteVehicle">Remove</button>
      </div>
    </form>
    <div>
      <div class="card"><h2>Add a platform</h2>
        <p class="muted" style="margin:0 0 8px">${filtered.length} of ${DATA.presets.length} platforms</p>
        <input name="platformQuery" type="search" placeholder="Search Mustang, M3, STI, Hellcat…" value="${esc(state.platformQuery || "")}" data-act="searchPlatforms" data-evt="input">
        <div class="row" style="margin:8px 0 10px">
          <button type="button" class="chip ${group === "All" ? "on" : ""}" data-act="filterPlatforms" data-group="All">All</button>
          ${groups}
        </div>
        <div class="preset-grid">${presets}</div>
      </div>
      <div class="card" style="margin-top:12px"><h2>Backup</h2>
        <div class="row">
          <button class="ghost" type="button" data-act="exportData">Download JSON</button>
          <label class="ghost" style="padding:10px 14px">Restore<input type="file" accept="application/json" data-act="importData" data-evt="change" hidden></label>
        </div>
      </div>
    </div>
  </div>`;
}

function viewLive(v, spec) {
  const disabled = state.source === "obd" ? "disabled" : "";
  return `<h1>Live</h1><p class="sub">${state.source === "obd" ? "Standard PIDs from the adapter. The AFR needle is the tune-sheet target for this load, not a wideband reading." : "Simulator uses this vehicle's torque, gearing, weight, and tires. Floor it, or connect an ELM327 BLE adapter."}</p>
  <div class="gauges">
    ${gauge("a-rpm", "g-rpm", "rpm", "#ff2d2d")}
    ${gauge("a-spd", "g-spd", "mph", "#7fd0ff")}
    ${gauge("a-boost", "g-boost", "psi", "#ffb020")}
    ${gauge("a-afr", "g-afr", spec.fuel === "diesel" ? "afr" : "afr", "#3ddc97")}
  </div>
  <div class="strip" style="margin-top:12px">
    <div><span class="muted">Gear</span><b id="s-gear">—</b></div>
    <div><span class="muted">G</span><b id="s-g">—</b></div>
    <div><span class="muted">Coolant</span><b id="s-cool">—</b></div>
    <div><span class="muted">IAT</span><b id="s-iat">—</b></div>
    <div><span class="muted">Load</span><b id="s-load">—</b></div>
    <div><span class="muted">Throttle</span><b id="s-thr">—</b></div>
    <div><span class="muted">Timing</span><b id="s-tim">—</b></div>
    <div><span class="muted">STFT</span><b id="s-stft">—</b></div>
  </div>
  <div class="card" style="margin-top:12px">
    <label class="field">Throttle<input id="thr" type="range" min="0" max="100" value="${Math.round(sim.throttle * 100)}" data-act="throttle" data-evt="input" ${disabled}></label>
    <label class="field">Brake<input id="brk" type="range" min="0" max="100" value="${Math.round(sim.brake * 100)}" data-act="brake" data-evt="input" ${disabled}></label>
    <div class="row" style="margin-top:8px">
      <button class="ghost" type="button" data-act="gearDown">− gear</button>
      <button class="ghost" type="button" data-act="gearUp">+ gear</button>
      <button class="ghost" type="button" data-act="neutral">Neutral</button>
      <label class="row"><input id="auto-shift" type="checkbox" ${sim.auto ? "checked" : ""} data-act="toggleAuto" data-evt="change"> Auto shift</label>
    </div>
  </div>
  ${spec.warnings.map((w) => `<p class="note">${esc(w)}</p>`).join("")}`;
}

function viewPerf(v, spec) {
  const pass = predictPass(passOpts(spec));
  const rows = state.runs.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.t60 ?? "—"}</td><td>${r.et ?? "—"}</td><td>${r.trap}</td><td>${r.whp}</td><td>${r.played ? "driven" : "model"}</td></tr>`).join("");
  const brake60 = spec.weight > 0 ? (60 / 21.9 / 0.9).toFixed(2) : "—";
  return `<h1>Performance</h1><p class="sub">The model is a full-throttle integration: torque curve, gear, tire, weight, traction, and drag. It is not a dyno sheet.</p>
  <div class="grid g3">
    <div class="card stat"><span>0-60</span><b>${pass.t60 || "—"}s</b></div>
    <div class="card stat"><span>Quarter mile</span><b>${pass.et || "—"}s</b><span>trap ${pass.trap} mph</span></div>
    <div class="card stat"><span>60-0 at 0.9 g</span><b>${brake60}s</b><span>${Math.round(spec.whp)} whp · ${Math.round(spec.weight)} lb</span></div>
  </div>
  <div class="card" style="margin-top:12px">
    <div class="row">
      <button class="primary" type="button" data-act="startPull" ${state.source === "obd" ? "disabled" : ""}>Drive the pass</button>
      <button class="ghost" type="button" data-act="stopPull">Abort</button>
      <button class="ghost" type="button" data-act="logPredict">Save this model</button>
    </div>
    <p id="pull-read" class="muted">${sim.pull ? "Rolling" : "Drive the pass uses the live simulator in real time. Save this model stores the numbers above."}</p>
  </div>
  <div class="card" style="margin-top:12px"><h2>Saved passes</h2>
    ${rows ? `<table><thead><tr><th>Vehicle</th><th>0-60</th><th>ET</th><th>Trap</th><th>whp</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="muted">None yet.</p>`}
  </div>`;
}

function viewCurves() {
  return `<h1>Curves</h1><p class="sub">Stock torque shape scaled by the parts on this vehicle. Peak numbers are crankshaft.</p>
  <div class="card"><canvas class="chart" id="curve"></canvas><p id="curve-read" class="muted">Move across the chart.</p></div>`;
}

function drawCurves() {
  const v = active();
  const spec = compute(v);
  const stockT = [], stockH = [], modT = [], modH = [];
  for (let rpm = 1200; rpm <= spec.engine.redline; rpm += 80) {
    const t0 = crankTorqueLbFt(spec.engine, rpm, 1);
    const t1 = crankTorqueLbFt(spec.engine, rpm, spec.scale);
    stockT.push([rpm, t0]); stockH.push([rpm, t0 * rpm / 5252]);
    modT.push([rpm, t1]); modH.push([rpm, t1 * rpm / 5252]);
  }
  drawChart(document.getElementById("curve"), [
    { name: "Stock hp", color: "#6d7582", pts: stockH },
    { name: "Stock tq", color: "#3d4450", pts: stockT },
    { name: "Build hp", color: "#ff2d2d", pts: modH },
    { name: "Build tq", color: "#ffb020", pts: modT }
  ], "rpm");
}

function viewMods(v, spec) {
  const e = spec.engine;
  const groups = {};
  DATA.mods.forEach((m) => {
    if (!visibleMod(m, e, v.mods)) return;
    (groups[m.cat] || (groups[m.cat] = [])).push(m);
  });
  const html = Object.keys(groups).map((cat) => `<h2>${esc(cat)}</h2>` + groups[cat].map((m) => {
    const on = v.mods.includes(m.id);
    return `<label class="mod"><input type="checkbox" value="${m.id}" ${on ? "checked" : ""} data-act="toggleMod" data-evt="change"><span><b>${esc(m.name)}</b><small>${esc(m.note)}</small>${on ? renderPartList(m.id, v) : ""}</span><span class="price">${money(m.cost)}</span></label>`;
  }).join("")).join("");
  const cost = v.mods.reduce((s, id) => s + ((modById(id) || {}).cost || 0), 0);
  return `<h1>Mods</h1><p class="sub">Gains stack with diminishing returns. Forced-induction kits multiply the stock curve instead of adding a flat number.</p>
  <div class="row" style="margin:0 0 12px">${catalogLink(v)}</div>
  <div class="grid g3">
    <div class="card stat"><span>Crank</span><b>${Math.round(spec.crank)} hp</b><span>${Math.round(spec.tq)} lb-ft</span></div>
    <div class="card stat"><span>Wheels</span><b class="good">${Math.round(spec.whp)} whp</b><span>${Math.round(spec.loss * 100)}% driveline loss</span></div>
    <div class="card stat"><span>Parts</span><b>${money(cost)}</b><span>${v.mods.length} selected</span></div>
  </div>
  ${spec.warnings.map((w) => `<p class="note">${esc(w)}</p>`).join("")}
  <div class="row" style="margin:12px 0"><button class="ghost" type="button" data-act="clearMods">Clear parts</button></div>
  <div class="mods">${html}</div>`;
}

function viewTune(v) {
  const t = buildTune(v);
  const spec = t.spec;
  const head = `<tr><th>Load</th>${t.rpms.map((r) => `<th>${r}</th>`).join("")}</tr>`;
  const timingRows = t.loads.map((load, i) => `<tr><td>${load}%</td>${t.timing[i].map((n) => `<td>${n}</td>`).join("")}</tr>`).join("");
  let lambdaBlock = "";
  if (t.lambda) {
    const rows = t.loads.map((load, i) => `<tr><td>${load}%</td><td>${t.lambda[i].toFixed(2)}</td><td>${(t.lambda[i] * 14.7).toFixed(2)}</td><td>${spec.fuel === "E85" ? (t.lambda[i] * 9.76).toFixed(2) : "—"}</td></tr>`).join("");
    lambdaBlock = `<h2>Target lambda</h2><table><thead><tr><th>Load</th><th>λ</th><th>Gas AFR</th><th>E85 AFR</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  const boost = t.boost ? `<h2>Boost by gear, psi</h2><table><tbody>${t.boost.map((r) => `<tr><td>Gear ${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">Naturally aspirated. No boost schedule.</p>`;
  const fuels = spec.engine.fuelKind === "diesel"
    ? `<option>diesel</option>`
    : ["87", "91", "93", "E85"].map((f) => `<option ${f === v.fuel ? "selected" : ""}>${f}</option>`).join("");
  const goals = ["daily", "street", "track", "tow"].map((g) => `<option value="${g}" ${g === v.goal ? "selected" : ""}>${g}</option>`).join("");
  const dieselNote = spec.engine.fuelKind === "diesel"
    ? "Diesel timing here is a conservative street shape. Keep EGT under about 1250°F pre-turbo on a long grade, and leave the DPF, SCR, and EGR installed."
    : "Type these into a licensed editor as a starting point. Confirm with a wideband and knock retard. This app does not write the ECU.";
  return `<h1>Tune sheet</h1><p class="sub">${esc(v.name)} · ${esc(spec.engine.name)} · ${Math.round(spec.whp)} whp estimated</p>
  <div class="row noprint" style="margin-bottom:12px">
    <label class="field">Fuel<select data-act="setFuel" data-evt="change">${fuels}</select></label>
    <label class="field">Goal<select data-act="setGoal" data-evt="change">${goals}</select></label>
    <button class="primary" type="button" data-act="copyTune">Copy</button>
    <button class="ghost" type="button" data-act="downloadTune">CSV</button>
    <button class="ghost" type="button" onclick="window.print()">Print</button>
  </div>
  <div class="card" id="tune-text">
    <p class="note">${dieselNote}</p>
    <p>Plugs: ${esc(t.plugs)}. Log knock retard, short-term fuel trim, IAT, and wideband on the same pull.</p>
    ${lambdaBlock}
    <h2>Timing, degrees</h2>
    <table><thead>${head}</thead><tbody>${timingRows}</tbody></table>
    ${boost}
  </div>`;
}

function planBuild(v, budget, goal) {
  const e = engineOf(v);
  const ids = [];
  let left = budget;
  function can(m) {
    if (!m || ids.includes(m.id) || m.cost > left) return false;
    if (m.fuelKind && m.fuelKind !== e.fuelKind) return false;
    if (m.families && !m.families.includes(e.family)) return false;
    if (m.goals && !m.goals.includes(goal)) return false;
    if (m.onlyAsp === "na" && e.aspiration !== "na") return false;
    const boosted = e.aspiration === "fi" || ids.includes("blower") || ids.includes("turbokit");
    if (m.onlyAsp === "fi" && !boosted) return false;
    if ((m.id === "blower" || m.id === "turbokit") && (ids.includes("blower") || ids.includes("turbokit"))) return false;
    if (m.id === "cam" && (ids.includes("blower") || ids.includes("turbokit"))) return false;
    return true;
  }
  function take(id) {
    if (id === "cam") take("springs");
    const m = modById(id);
    if (!can(m)) return false;
    ids.push(id);
    left -= m.cost;
    return true;
  }
  take(e.fuelKind === "diesel" ? "tune-diesel" : "tune");
  if (goal === "tow") { take("trans-cooler"); take("oil-cooler"); }
  if (goal === "track") { take("tires"); take("brakes"); }
  if ((goal === "street" || goal === "track") && e.aspiration === "na" && e.fuelKind === "gas") {
    if (goal === "track" && budget >= 12000) take("turbokit");
    else if (budget >= 9000) take("blower");
  }
  if (e.aspiration === "fi" && goal !== "tow" && goal !== "daily") take("boost-up");
  if (e.aspiration === "fi" || ids.includes("blower") || ids.includes("turbokit")) take("intercooler");
  if (ids.includes("turbokit") || ids.includes("blower")) {
    take("fuel-system");
    take("plugs");
    if (goal === "track") take("forged");
  }
  if (e.fuelKind === "diesel") { take("lift-pump"); take("diesel-intake"); }
  if (goal === "street" || goal === "track") take("flexfuel");
  const rest = DATA.mods.filter((m) => can(m) && !m.mult).sort((a, b) => {
    const va = (a.add || 0) + (a.fiAdd && e.aspiration === "fi" ? a.fiAdd : 0) + (a.traction || 0);
    const vb = (b.add || 0) + (b.fiAdd && e.aspiration === "fi" ? b.fiAdd : 0) + (b.traction || 0);
    return vb - va;
  });
  rest.forEach((m) => take(m.id));
  return { ids, left, spent: budget - left };
}

function viewDream(v) {
  const budget = state.dreamBudget || 8000;
  const goal = state.dreamGoal || v.goal || "street";
  const goals = ["daily", "street", "track", "tow"].map((g) => `<option value="${g}" ${g === goal ? "selected" : ""}>${g}</option>`).join("");
  let result = "";
  if (state.dream) {
    const ghost = Object.assign({}, v, { mods: state.dream.ids, goal });
    const spec = compute(ghost);
    const pass = predictPass(passOpts(spec));
    const groups = {};
    state.dream.ids.forEach((id) => {
      const m = modById(id);
      (groups[m.cat] || (groups[m.cat] = [])).push(m);
    });
    const lists = Object.keys(groups).map((cat) => `<h2>${esc(cat)}</h2><div class="list">${groups[cat].map((m) => `<div class="mod shop" style="grid-template-columns:1fr auto"><span><b>${esc(m.name)}</b><small>${esc(m.note)}</small>${renderPartList(m.id, v)}</span><span class="price">${money(m.cost)}</span></div>`).join("")}</div>`).join("");
    result = `<div class="grid g3" style="margin-top:12px">
      <div class="card stat"><span>Estimated wheels</span><b class="good">${Math.round(spec.whp)} whp</b></div>
      <div class="card stat"><span>Parts</span><b>${money(state.dream.spent)}</b><span>${money(state.dream.left)} left of ${money(budget)}</span></div>
      <div class="card stat"><span>Model 0-60</span><b>${pass.t60 || "—"}s</b></div>
    </div>
    ${spec.warnings.map((w) => `<p class="note">${esc(w)}</p>`).join("")}
    <button class="primary" type="button" data-act="applyDream" style="margin:12px 0">Put these parts on ${esc(v.name)}</button>
    <div class="card" style="margin:12px 0"><h2>Full parts list</h2><p class="muted" style="margin:0 0 8px">Brand options for ${esc(v.name)}. Opens Summit / vendor search with the engine in the query.</p>${lists}</div>`;
  }
  return `<h1>Dreamers</h1><p class="sub">Spends the budget on parts that fit ${esc(engineOf(v).name)}, then builds a full shopping list with manufacturers and street prices. Emissions equipment stays on the list.</p>
  <div class="row" style="margin:0 0 12px">${catalogLink(v)}</div>
  <form class="card noprint"><div class="grid g2">
    <label class="field">Budget, USD<input name="budget" type="number" min="0" step="100" value="${budget}"></label>
    <label class="field">Use<select name="goal">${goals}</select></label>
  </div>
  <button class="primary" type="button" data-act="dream" style="margin-top:12px">Generate full parts list</button></form>
  ${result}`;
}

function viewMath(v, spec) {
  return `<h1>Calculators</h1><p class="sub">Filled from ${esc(v.name)}. Change a box and it recalculates.</p>
  <div class="grid g2">
    <form class="card" id="f-speed"><h2>Rpm and speed</h2>
      <label class="field">Speed, mph<input name="mph" type="number" value="70" data-act="calcSpeed" data-evt="input"></label>
      <div id="speed-out"></div>
    </form>
    <form class="card" id="f-tire"><h2>Tire and speedometer</h2>
      <div class="grid g3">
        <label class="field">New width<input name="w" type="number" value="${v.tireW}" data-act="calcTire" data-evt="input"></label>
        <label class="field">Aspect<input name="a" type="number" value="${v.tireA}" data-act="calcTire" data-evt="input"></label>
        <label class="field">Wheel<input name="r" type="number" value="${v.tireR}" data-act="calcTire" data-evt="input"></label>
      </div>
      <p class="muted">Compared with the ${v.tireW}/${v.tireA}R${v.tireR} on the vehicle.</p>
      <div id="tire-out"></div>
    </form>
    <form class="card" id="f-inj"><h2>Injectors</h2>
      <div class="grid g2">
        <label class="field">Crank hp<input name="hp" type="number" value="${Math.round(spec.crank)}" data-act="calcInj" data-evt="input"></label>
        <label class="field">BSFC<input name="bsfc" type="number" step="0.01" value="${spec.engine.bsfc}" data-act="calcInj" data-evt="input"></label>
        <label class="field">Cylinders<input name="cyl" type="number" value="${spec.engine.cyl}" data-act="calcInj" data-evt="input"></label>
        <label class="field">Duty cycle<input name="duty" type="number" step="0.01" value="0.8" data-act="calcInj" data-evt="input"></label>
      </div>
      <div id="inj-out"></div>
    </form>
    <form class="card" id="f-cr"><h2>Compression</h2>
      <div class="grid g2">
        <label class="field">Chamber cc<input name="chamber" type="number" value="70" data-act="calcCr" data-evt="input"></label>
        <label class="field">Gasket cc<input name="gasket" type="number" value="8" data-act="calcCr" data-evt="input"></label>
        <label class="field">Deck cc<input name="deck" type="number" value="0" data-act="calcCr" data-evt="input"></label>
        <label class="field">Dome cc (dish is negative)<input name="dome" type="number" value="0" data-act="calcCr" data-evt="input"></label>
      </div>
      <div id="cr-out"></div>
    </form>
    <form class="card" id="f-trap"><h2>Trap speed to power</h2>
      <div class="grid g2">
        <label class="field">Weight, lb<input name="weight" type="number" value="${Math.round(spec.weight)}" data-act="calcTrap" data-evt="input"></label>
        <label class="field">Trap, mph<input name="trap" type="number" value="100" data-act="calcTrap" data-evt="input"></label>
      </div>
      <div id="trap-out"></div>
    </form>
    <form class="card" id="f-boost"><h2>Boost and density</h2>
      <div class="grid g3">
        <label class="field">Boost, psi<input name="psi" type="number" step="0.1" value="${Math.max(0, spec.boost).toFixed(1)}" data-act="calcBoost" data-evt="input"></label>
        <label class="field">IAT °F<input name="iat" type="number" value="130" data-act="calcBoost" data-evt="input"></label>
        <label class="field">NA IAT °F<input name="na" type="number" value="90" data-act="calcBoost" data-evt="input"></label>
      </div>
      <div id="boost-out"></div>
    </form>
  </div>`;
}

function formNum(id, name) {
  const f = document.getElementById(id);
  return num(f.elements[name].value, 0);
}
function paintSpeedCalc() {
  const out = document.getElementById("speed-out");
  if (!out) return;
  const spec = compute(active());
  const mph = formNum("f-speed", "mph");
  const rows = spec.gears.map((g, i) => {
    const rpm = rpmAtSpeed(mph, g, spec.final, spec.diam);
    const top = speedAtRpm(spec.engine.redline, g, spec.final, spec.diam);
    return `<tr><td>${i + 1}</td><td>${g.toFixed(2)}</td><td>${Math.round(rpm)}</td><td>${top.toFixed(1)}</td></tr>`;
  }).join("");
  out.innerHTML = `<p>Tire diameter ${spec.diam.toFixed(1)} in · final ${spec.final.toFixed(2)}</p><table><thead><tr><th>Gear</th><th>Ratio</th><th>Rpm at ${mph} mph</th><th>Mph at redline</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function paintTireCalc() {
  const out = document.getElementById("tire-out");
  if (!out) return;
  const v = active();
  const neu = tireDiameterIn(formNum("f-tire", "w"), formNum("f-tire", "a"), formNum("f-tire", "r"));
  const old = tireDiameterIn(v.tireW, v.tireA, v.tireR);
  const pct = (neu / old - 1) * 100;
  const indicated = 70;
  const actual = indicated * neu / old;
  out.innerHTML = `<p>New diameter <b>${neu.toFixed(2)} in</b> · was ${old.toFixed(2)} in</p><p>At an indicated ${indicated} mph you are actually doing <b>${actual.toFixed(1)} mph</b> (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%).</p>`;
}
function paintInj() {
  const out = document.getElementById("inj-out");
  if (!out) return;
  const hp = formNum("f-inj", "hp");
  const bsfc = formNum("f-inj", "bsfc") || 0.5;
  const cyl = formNum("f-inj", "cyl") || 8;
  const duty = formNum("f-inj", "duty") || 0.8;
  const lb = injectorLbHr(hp, bsfc, cyl, duty);
  out.innerHTML = `<p>Each injector needs about <b>${lb.toFixed(0)} lb/hr</b> (${lbHrToCcMin(lb).toFixed(0)} cc/min) at ${Math.round(duty * 100)}% duty.</p><p class="muted">E85 wants a higher BSFC, around 0.75, because it carries less energy per pound.</p>`;
}
function paintCr() {
  const out = document.getElementById("cr-out");
  if (!out) return;
  const e = engineOf(active());
  const cr = compressionRatio(e.disp * 1000, e.cyl, formNum("f-cr", "chamber"), formNum("f-cr", "gasket"), formNum("f-cr", "deck"), formNum("f-cr", "dome"));
  out.innerHTML = cr ? `<p><b>${cr.toFixed(2)} : 1</b> on the ${e.disp} L ${e.cyl}-cylinder.</p>` : `<p>Clearance volume has to stay positive.</p>`;
}
function paintTrap() {
  const out = document.getElementById("trap-out");
  if (!out) return;
  const hp = trapHp(formNum("f-trap", "weight"), formNum("f-trap", "trap"));
  out.innerHTML = `<p>About <b>${Math.round(hp)} wheel hp</b> from the trap-speed rule of thumb. Weight includes the driver.</p>`;
}
function paintBoostCalc() {
  const out = document.getElementById("boost-out");
  if (!out) return;
  const ratio = densityRatio(formNum("f-boost", "psi"), formNum("f-boost", "iat"), formNum("f-boost", "na"));
  const e = engineOf(active());
  out.innerHTML = `<p>Density ratio <b>${ratio.toFixed(2)}</b>. A ${e.hp} hp engine would be near <b>${Math.round(e.hp * ratio * 0.92)} crank hp</b> if the compressor and fuel can keep up. The 0.92 is a guess at heat and pumping loss.</p>`;
}

function dtcRecord(code) {
  return DATA.dtcs.find((d) => d[0] === code);
}
function viewScan() {
  return scanRender();
}

function viewDiag() {
  const q = (state.codeQuery || "").trim().toUpperCase();
  const list = DATA.dtcs.filter((d) => !q || d[0].includes(q) || d[1].toUpperCase().includes(q));
  const known = q ? dtcRecord(q) : null;
  let detail = "";
  if (q && known) {
    detail = `<div class="card"><span class="sev ${known[2] === "high" ? "bad" : known[2] === "med" ? "warn" : "muted"}">${known[2]}</span><h1 style="font-size:22px">${known[0]}</h1><p>${esc(known[1])}</p><p>${esc(known[3])}</p><ul>${known[4].map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>`;
  } else if (q) {
    detail = `<div class="card"><h1 style="font-size:22px">${esc(q)}</h1><p>No write-up for that code. Confirm the chassis-specific definition before you buy parts.</p></div>`;
  }
  const stored = (obd.codes || []).map((c) => `<button type="button" class="ghost" data-act="lookupCode" data-code="${esc(c)}">${esc(c)}</button>`).join(" ");
  const rows = list.slice(0, 12).map((d) => `<button type="button" class="code" data-act="lookupCode" data-code="${d[0]}"><b>${d[0]}</b> · ${esc(d[1])}</button>`).join("");
  return `<h1>Diagnostics</h1><p class="sub">A plain-language index of common powertrain codes, plus Mode 03 / Mode 04 when an adapter is connected.</p>
  <div class="card noprint"><div class="row">
    <label class="field" style="flex:1">Code or symptom<input id="code-q" value="${esc(q)}"></label>
    <button type="button" class="primary" data-act="lookupCode">Look up</button>
  </div>
  <div class="row" style="margin-top:8px">
    <button class="ghost" type="button" data-act="readCodes">Read codes</button>
    <button class="danger" type="button" data-act="clearCodes">Clear codes</button>
    ${stored}
  </div></div>
  <div style="margin-top:12px">${detail}</div>
  <div class="list" style="margin-top:12px">${rows}</div>`;
}

function viewLog() {
  const chans = [["rpm", "Rpm"], ["speed", "Mph"], ["boost", "Boost"], ["afr", "AFR"], ["coolant", "Coolant"], ["load", "Load"], ["throttle", "Throttle"], ["timing", "Timing"]];
  const boxes = chans.map(([id, label]) => `<label class="row"><input type="checkbox" value="${id}" ${state.channels.includes(id) ? "checked" : ""} data-act="channel" data-evt="change">${label}</label>`).join("");
  const sessions = state.logs.map((l) => `<div class="row"><button type="button" class="ghost" data-act="loadLog" data-id="${l.id}">${esc(l.name)} · ${l.samples.length} samples</button><button type="button" class="danger" data-act="deleteLog" data-id="${l.id}">Delete</button></div>`).join("");
  return `<h1>Data log</h1><p class="sub">${state.recording ? "Recording the live source at 10 Hz." : "Record a pull, then export CSV."} <span id="sample-count">${state.buffer.length}</span> samples in the buffer.</p>
  <div class="row noprint">
    <button class="primary" type="button" data-act="toggleRec">${state.recording ? "Stop" : "Record"}</button>
    <button class="ghost" type="button" data-act="saveLog">Keep session</button>
    <button class="ghost" type="button" data-act="exportLog">Export CSV</button>
  </div>
  <div class="card" style="margin-top:12px"><canvas class="chart" id="logchart"></canvas><div class="row" style="margin-top:8px">${boxes}</div></div>
  <div class="list" style="margin-top:12px">${sessions || `<p class="muted">No saved sessions.</p>`}</div>`;
}

const LOG_COLORS = { rpm: "#ff2d2d", speed: "#7fd0ff", boost: "#ffb020", afr: "#3ddc97", coolant: "#d2d6de", load: "#c084fc", throttle: "#fb7185", timing: "#fbbf24" };

function paintLogChart() {
  const canvas = document.getElementById("logchart");
  if (!canvas) return;
  const rows = state.buffer;
  if (!rows.length) {
    const g = canvas.getContext("2d");
    const w = canvas.clientWidth || 600;
    canvas.width = w;
    canvas.height = 280;
    g.fillStyle = "#0c0e12";
    g.fillRect(0, 0, w, 280);
    g.fillStyle = "#9aa3af";
    g.font = "14px Segoe UI";
    g.fillText("Record a pass to see it here.", 16, 32);
    return;
  }
  const series = state.channels.map((id) => ({
    name: id,
    color: LOG_COLORS[id] || "#fff",
    pts: rows.map((s) => [s.t, num(s[id], 0)])
  }));
  drawChart(canvas, series, "s");
}

function drawChart(canvas, series, xName) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 640;
  const h = canvas.clientHeight || 280;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#0c0e12";
  g.fillRect(0, 0, w, h);
  const pad = { l: 48, r: 12, t: 16, b: 26 };
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  series.forEach((s) => s.pts.forEach(([x, y]) => {
    xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
    ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
  }));
  if (!Number.isFinite(xmin)) return;
  if (xmax === xmin) xmax += 1;
  if (ymax === ymin) { ymin -= 1; ymax += 1; }
  const X = (x) => pad.l + ((x - xmin) / (xmax - xmin)) * (w - pad.l - pad.r);
  const Y = (y) => pad.t + (1 - (y - ymin) / (ymax - ymin)) * (h - pad.t - pad.b);
  g.strokeStyle = "#2a2f38";
  g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ((h - pad.t - pad.b) * i) / 4;
    g.beginPath(); g.moveTo(pad.l, y); g.lineTo(w - pad.r, y); g.stroke();
  }
  g.fillStyle = "#9aa3af";
  g.font = "11px Segoe UI";
  g.fillText(Math.round(ymax).toString(), 4, pad.t + 8);
  g.fillText(Math.round(ymin).toString(), 4, h - pad.b);
  g.fillText(xName + " " + Math.round(xmin) + "–" + Math.round(xmax), pad.l, h - 6);
  series.forEach((s) => {
    g.beginPath();
    s.pts.forEach((p, i) => { const x = X(p[0]), y = Y(p[1]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
    g.strokeStyle = s.color;
    g.lineWidth = 2;
    g.stroke();
  });
  let lx = pad.l;
  g.font = "12px Segoe UI";
  series.forEach((s) => {
    g.fillStyle = s.color;
    g.fillRect(lx, 6, 10, 10);
    g.fillText(s.name, lx + 14, 16);
    lx += g.measureText(s.name).width + 28;
  });
  canvas.onmousemove = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const px = ev.clientX - rect.left;
    const x = xmin + ((px - pad.l) / (w - pad.l - pad.r)) * (xmax - xmin);
    const bits = series.map((s) => {
      let best = s.pts[0];
      s.pts.forEach((p) => { if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; });
      return s.name + " " + Math.round(best[1]);
    });
    const read = document.getElementById("curve-read");
    if (read) read.textContent = Math.round(x) + " rpm · " + bits.join(" · ");
  };
}

function viewBuilds(v, spec) {
  const posts = state.posts.map((p) => `<article class="post"><b>${esc(p.title)}</b>${p.example ? ` <span class="muted">example</span>` : ""}<br><span class="muted">${esc(p.vehicle)} · ${Math.round(p.whp)} whp</span><p>${esc(p.note)}</p><button type="button" class="danger" data-act="deletePost" data-id="${p.id}">Remove</button></article>`).join("");
  return `<h1>Build book</h1><p class="sub">Stored on this device. Nothing is posted anywhere.</p>
  <form class="card"><div class="grid g2">
    <label class="field">Title<input name="title" placeholder="Street Hemi"></label>
    <label class="field">Vehicle<input name="vehicle" value="${esc(v.name)}"></label>
    <label class="field">Wheel hp<input name="whp" type="number" value="${Math.round(spec.whp)}"></label>
  </div>
  <label class="field" style="margin-top:8px">Notes<textarea name="note" placeholder="Fuel, boost, what the log showed"></textarea></label>
  <button class="primary" type="button" data-act="addPost" style="margin-top:8px">Save build</button></form>
  <div class="list" style="margin-top:12px">${posts}</div>`;
}

function famLine(v) {
  const fam = americanFamily(v);
  if (!fam) return "Read: confirm the controller before promising a stock file.";
  return "Family: " + fam.family + "\nRead: " + fam.read + "\n" + readNote(fam);
}

function viewCompacts(v) {
  return renderCompactPage(v);
}

function viewUnlocks(v) {
  const u = unlockFor(v);
  const fam = americanFamily(v);
  const steps = u.steps.map((s) => `<li>${esc(s)}</li>`).join("");
  const read = fam ? `<p><b>Read.</b> ${esc(readNote(fam))}</p>` : `<p><b>Read.</b> Confirm the controller before promising a stock file. On most American families the read is virtual.</p>`;
  return `<h1>Unlocks</h1>
  <p class="sub">For ${esc(v.name)}. We write the calibration for the tool the customer already owns. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk. The browser desk does not flash. <a href="../UNLOCKING.md">Customer unlock notes</a>.</p>
  <div class="card"><h2>${esc(u.title)}</h2>
  <p>${esc(u.summary)}</p>
  <p><b>Tool.</b> ${u.tools.map((t) => `<a href="${t.url}" target="_blank" rel="noopener">${esc(t.name)}</a>`).join(" or ")}</p>
  ${read}
  <ol>${steps}</ol>
  <button class="primary" type="button" data-act="emailUnlock">Email this unlock</button></div>
  ${renderToolMatrix()}
  ${renderAmerican()}
  <p class="muted">We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk. An incorrect unlock or an incorrect file can damage a controller or an engine. The license stays on their tool account. If their tool refuses the write and asks for a security unlock, the customer handles that in their own tool. Black Flag Tuning does not perform security unlocks. Keys and immobilizers stay a locksmith job.</p>`;
}

function viewGuide(v) {
  const shops = state.shops.map((s) => `<div class="post"><b>${esc(s.name)}</b><br><span class="muted">${esc(s.city)}</span><p>${esc(s.note)}</p><button type="button" class="danger" data-act="deleteShop" data-id="${s.id}">Remove</button></div>`).join("");
  return `<h1>Shop and rules</h1>
  <div class="card"><h2>How a calibration actually gets on the vehicle</h2>
  <ol>
    <li>They already own the tool: <a href="https://www.hptuners.com/" target="_blank" rel="noopener">HP Tuners</a>, <a href="https://www.efilive.com/" target="_blank" rel="noopener">EFI Live</a>, <a href="https://www.mhdtuning.com/" target="_blank" rel="noopener">MHD</a>, <a href="https://www.cobbtuning.com/" target="_blank" rel="noopener">COBB</a>, <a href="https://www.ezlynk.com/" target="_blank" rel="noopener">EZ Lynk</a>, or the tool that controller takes.</li>
    <li>The customer unlocks the VIN in that tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk. If the controller gives a full read, they save the stock file twice. On a virtual-read family they match the calibration, or they supply the original.</li>
    <li>We write the tune for that software. The tune sheet in this app is the conversation, not the file that gets flashed.</li>
    <li>Log knock, fuel trims, IAT, and a wideband on the same pull.</li>
    <li>Change one thing, log again, and keep the stock file.</li>
  </ol>
  <p>This app does not flash the controller and never programs an immobilizer. The scan page reads generic OBD and does not write a calibration. Sport compacts are a separate line. American trucks stay on Unlocks.</p></div>
  <div class="card" style="margin-top:12px"><h2>Legal</h2>
  <p>In the US, right-to-repair and Magnuson-Moss mean unlocking your own ECU is clean. The gray area is only in redistributing vendor definitions and in warranty denial. In the EU, the 2019 motor vehicle block exemption covers access to repair info. Nobody is getting prosecuted for flashing their own car or truck.</p></div>
  <div class="card" style="margin-top:12px"><h2>Picking a shop</h2>
  <ul>
    <li>Ask what they log before they add timing.</li>
    <li>Ask whether the vehicle leaves with the emissions equipment it arrived with.</li>
    <li>A shop that will not show you a log is guessing.</li>
  </ul>
  <form><div class="grid g2">
    <label class="field">Shop<input name="shop"></label>
    <label class="field">City<input name="city"></label>
  </div>
  <label class="field">Notes<textarea name="shopnote"></textarea></label>
  <button class="primary" type="button" data-act="addShop">Save shop</button></form>
  <div class="list" style="margin-top:12px">${shops || `<p class="muted">No shops saved.</p>`}</div></div>
  <div class="card" style="margin-top:12px"><h2>Keys you already own</h2>
  <p>Adding or erasing a key is done with the procedure in the owner's manual, or by a locksmith or dealer with the right tool. This is only a note so you remember how many fobs are in the drawer.</p>
  <form class="grid g2">
    <label class="field">Fobs on hand<input name="count" type="number" value="${state.keys.count}"></label>
    <label class="field">Note<input name="keynote" value="${esc(state.keys.note)}"></label>
    <button class="ghost" type="button" data-act="saveKeys">Save</button>
  </form></div>
  <div class="card" style="margin-top:12px"><h2>What the numbers are</h2>
  <p>Power stacks published-style percentages with diminishing returns, then a driveline loss. The pass model integrates that torque through your gears, tires, weight, traction, and drag. Treat it as a planning tool. A hub dyno and a timeslip win every argument.</p></div>`;
}

async function connectAdapter() {
  if (!navigator.bluetooth) {
    toast("No Web Bluetooth here. The simulator still runs. Chrome on a computer can talk to an ELM327 BLE adapter.");
    return;
  }
  try {
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ["fff0", "ffe0", "18f0"]
    });
    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    let notify = null;
    let write = null;
    for (const service of services) {
      const chars = await service.getCharacteristics();
      for (const c of chars) {
        if ((c.properties.notify || c.properties.indicate) && !notify) notify = c;
        if ((c.properties.write || c.properties.writeWithoutResponse) && !write) write = c;
      }
    }
    if (!write) throw new Error("No write characteristic");
    obd.writer = write;
    obd.buf = "";
    obd.waiters = [];
    if (notify) {
      await notify.startNotifications();
      notify.addEventListener("characteristicvaluechanged", onElm);
    }
    device.addEventListener("gattserverdisconnected", () => {
      obd.connected = false;
      state.source = "sim";
      toast("Adapter disconnected");
      render();
    });
    obd.connected = true;
    state.source = "obd";
    await elm("ATZ", 4000);
    await elm("ATE0");
    await elm("ATL0");
    await elm("ATS0");
    await elm("ATH0");
    await elm("ATSP0");
    toast("Adapter ready");
    render();
    poll();
  } catch (e) {
    if (e && e.name === "NotFoundError") return;
    obd.connected = false;
    state.source = "sim";
    toast(e.message || "Could not connect");
  }
}

function onElm(event) {
  obd.buf += new TextDecoder().decode(event.target.value);
  if (obd.buf.indexOf(">") >= 0) {
    const raw = obd.buf;
    obd.buf = "";
    const waiter = obd.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(raw);
    }
  }
}

function elm(cmd, timeout) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const i = obd.waiters.findIndex((w) => w.cmd === cmd);
      if (i >= 0) obd.waiters.splice(i, 1);
      reject(new Error("timeout"));
    }, timeout || 2000);
    obd.waiters.push({ cmd, resolve, reject, timer });
    const data = new TextEncoder().encode(cmd + "\r");
    const c = obd.writer;
    const op = c.properties.writeWithoutResponse ? c.writeValueWithoutResponse(data) : c.writeValue(data);
    op.catch((err) => { clearTimeout(timer); reject(err); });
  });
}

async function poll() {
  if (!obd.connected) return;
  for (const pid of obd.pids) {
    if (!obd.connected) return;
    try { parsePid(await elm(pid)); } catch (e) { /* skip a missed frame */ }
  }
  if (obd.connected) setTimeout(poll, 30);
}

function parsePid(raw) {
  const clean = raw.replace(/[\s>]/g, "").toUpperCase();
  const i = clean.indexOf("41");
  if (i < 0) return;
  const mode = clean.slice(i, i + 4);
  const data = clean.slice(i + 4);
  const A = parseInt(data.slice(0, 2), 16);
  const B = parseInt(data.slice(2, 4), 16);
  if (!Number.isFinite(A)) return;
  const s = obd.sample;
  if (mode === "410C" && Number.isFinite(B)) s.rpm = ((A * 256) + B) / 4;
  if (mode === "410D") s.speed = A;
  if (mode === "4105") s.coolant = A - 40;
  if (mode === "410F") s.iat = A - 40;
  if (mode === "410B") {
    s.map = A;
    s.boost = (A - obd.baro) * 0.145038;
  }
  if (mode === "4111") s.throttle = A * 100 / 255;
  if (mode === "4104") s.load = A * 100 / 255;
  if (mode === "4106") s.stft = (A - 128) * 100 / 128;
  if (mode === "410E") s.timing = A / 2 - 64;
  if (s.boost != null && s.load != null) {
    const spec = compute(active());
    const lam = lambdaFor(s.load, spec, active().goal) || 1;
    s.afr = lam * (STOICH[spec.fuel] || 14.7);
  }
}

function parseDtcs(raw) {
  const clean = raw.replace(/[\s>]/g, "").toUpperCase();
  const i = clean.indexOf("43");
  if (i < 0) return [];
  const hex = clean.slice(i + 2);
  const codes = [];
  for (let p = 0; p + 3 < hex.length; p += 4) {
    const b1 = parseInt(hex.slice(p, p + 2), 16);
    const b2 = parseInt(hex.slice(p + 2, p + 4), 16);
    if (!b1 && !b2) continue;
    codes.push(decodeDtc(b1, b2));
  }
  return codes;
}
function decodeDtc(b1, b2) {
  const families = ["P", "P", "P", "P", "C", "C", "C", "C", "B", "B", "B", "B", "U", "U", "U", "U"];
  const hi = (b1 >> 4) & 0xf;
  const d3 = (b1 & 0xf).toString(16).toUpperCase();
  const d4 = ((b2 >> 4) & 0xf).toString(16).toUpperCase();
  const d5 = (b2 & 0xf).toString(16).toUpperCase();
  return families[hi] + (hi & 3) + d3 + d4 + d5;
}

document.getElementById("nav").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button");
  if (btn && btn.dataset.view) go(btn.dataset.view);
});
document.getElementById("connect").addEventListener("click", connectAdapter);

load();
state.source = "sim";
if (viewFromHash()) state.view = viewFromHash();
window.addEventListener("hashchange", () => {
  const view = viewFromHash();
  if (view && view !== state.view) go(view);
});
render();
requestAnimationFrame(tick);

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
