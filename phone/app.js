const STORE = "blackflag.phone.v1";
const MAIL = "scott@blackflagtuning.com";
// The Play and App Store builds load from file:. Store billing rules cover the Desk (software in the browser),
// so those builds leave it out. Calibration work, packs, and listings are services used outside the app.
const STORE_BUILD = location.protocol === "file:";
const STORE_HIDDEN = new Set(["desk"]);

const sim = { throttle: 0.18, speed: 0, rpm: 750, boost: -6, afr: 14.7, gear: 1 };
let raf = 0;
let lastTick = 0;
let passCache = { key: "", pass: null };

let state = loadState();

function loadState() {
  const blank = { tab: "home", preset: 0, mods: [], fuel: null, goal: null };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (!saved || typeof saved !== "object") return blank;
    return {
      tab: ["home", "menu", "garage", "gauges", "track", "ask"].includes(saved.tab) ? saved.tab : "home",
      preset: clamp(saved.preset | 0, 0, DATA.presets.length - 1),
      mods: Array.isArray(saved.mods) ? saved.mods.filter((id) => modById(id)) : [],
      fuel: saved.fuel || null,
      goal: saved.goal || null
    };
  } catch (e) {
    return blank;
  }
}

function save() {
  localStorage.setItem(STORE, JSON.stringify(state));
}

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("on"), 1800);
}

function vehicle() {
  const p = DATA.presets[state.preset] || DATA.presets[0];
  const box = DATA.boxes[p.box];
  const engine = DATA.engines[p.engine];
  const fuels = fuelsFor(engine);
  const fuel = fuels.includes(state.fuel) ? state.fuel : p.fuel;
  const goal = GOALS.includes(state.goal) ? state.goal : p.goal;
  return Object.assign({}, p, {
    gears: box.gears.slice(),
    fuel,
    goal,
    mods: state.mods.filter((id) => visibleMod(modById(id), engine, state.mods))
  });
}

function passFor(v, spec) {
  const key = JSON.stringify([v.name, v.mods, v.fuel, v.goal, v.weight, v.final]);
  if (passCache.key === key) return passCache.pass;
  const pass = predictPass({
    engine: spec.engine,
    gears: spec.gears,
    finalDrive: spec.final,
    diam: spec.diam,
    weight: spec.weight,
    loss: spec.loss,
    torqueScale: spec.scale,
    tractionG: spec.traction,
    cda: spec.cda
  });
  passCache = { key, pass };
  return pass;
}

function gearFor(speed, spec) {
  const gears = spec.gears;
  let index = 0;
  for (let i = 0; i < gears.length; i++) {
    index = i;
    const rpm = rpmAtSpeed(Math.max(speed, 0.5), gears[i], spec.final, spec.diam);
    if (rpm <= spec.engine.redline * 0.97) break;
  }
  return { index, ratio: gears[index] };
}

function stepSim(dt) {
  const v = vehicle();
  const spec = compute(v);
  const picked = gearFor(sim.speed, spec);
  sim.gear = picked.index + 1;
  const idle = spec.engine.idle;
  if (sim.throttle < 0.08) {
    sim.rpm = idle + sim.throttle * 500;
    sim.speed = Math.max(0, sim.speed - dt * 22);
  } else {
    let rpm = rpmAtSpeed(Math.max(sim.speed, 0.4), picked.ratio, spec.final, spec.diam);
    if (rpm < idle) rpm = idle;
    const force = wheelForceLb({
      engine: spec.engine,
      rpm,
      speed: sim.speed,
      gear: picked.ratio,
      finalDrive: spec.final,
      diam: spec.diam,
      weight: spec.weight,
      loss: spec.loss,
      torqueScale: spec.scale,
      tractionG: spec.traction,
      cda: spec.cda,
      throttle: sim.throttle,
      brake: 0
    });
    const a = force / (spec.weight / 32.174);
    sim.speed = Math.max(0, Math.min(180, sim.speed + (a / 1.46667) * dt));
    rpm = rpmAtSpeed(Math.max(sim.speed, 0.4), picked.ratio, spec.final, spec.diam);
    sim.rpm = Math.max(idle, rpm);
  }
  const load = sim.throttle;
  if (spec.boost > 1) sim.boost = -7 + (spec.boost + 7) * Math.pow(load, 1.35);
  else sim.boost = -7 + load * 6;
  if (spec.engine.fuelKind === "diesel") {
    sim.afr = null;
  } else {
    const lam = lambdaFor(load * 100, spec, v.goal) || 1;
    sim.afr = lam * (v.fuel === "E85" ? 9.76 : 14.7);
  }
}

function loop(now) {
  const dt = Math.min(0.05, lastTick ? (now - lastTick) / 1000 : 0.016);
  lastTick = now;
  if (state.tab === "gauges") {
    stepSim(dt);
    paintGauges();
  }
  raf = requestAnimationFrame(loop);
}

const phonePeaks = { rpm: 0, boost: -8, afr: 0, load: 0 };

function premiumGauge(id, unit, glow) {
  return BFTPremium.markup(id, { face: "carbon", glow: glow || "#c8102e", needle: "#ff2d2d", unit: unit, redline: 0.84 });
}

function viewHome() {
  return `
    <div class="eyebrow">Remote calibration</div>
    <h1>Send it with a log, not a guess.</h1>
    <p class="lede">Black Flag writes street calibrations for cars and trucks. This phone keeps the menu, a garage estimate, and a simulator in your hand.</p>
    <div class="facts">
      <div><b>Stock file first</b><span>Saved before anything is changed.</span></div>
      <div><b>Wideband and knock</b><span>A revision needs both on the same pull.</span></div>
      <div><b>Emissions stay</b><span>No delete files. Catalysts, DPF, and SCR stay on.</span></div>
    </div>
    <div class="stack">
      <button class="btn" type="button" data-tab="menu">See the menu</button>
      <button class="ghost" type="button" data-tab="garage">Open the garage</button>
      <button class="ghost" type="button" data-tab="track">Track tools</button>
      <a class="ghost" href="https://blackflagtuning.com/diagnostics">Car diagnostic</a>
      <a class="ghost" href="https://blackflagtuning.com/repair.html">Auto repair</a>
      ${STORE_BUILD ? "" : `<a class="ghost" href="https://blackflagtuning.com/desk/">Full desk in the browser</a>`}
    </div>
    <p class="sub" style="margin-top:16px">The phone does not flash an ECU. Keys and immobilizers are not part of this shop.</p>
    <p class="sub"><a href="https://blackflagtuning.com/privacy">Privacy</a></p>
  `;
}

function menuItems(group) {
  return STORE_BUILD ? group.items.filter((item) => !STORE_HIDDEN.has(item.key)) : group.items;
}

function viewMenu() {
  return MENU.map((group) => `
    <h2>${esc(group.title)}</h2>
    <p class="sub">${esc(group.note)}</p>
    <div class="stack">
      ${menuItems(group).map((item) => `
        <article class="card">
          <div class="eyebrow">${esc(item.name)}</div>
          <div class="price">${esc(item.price)}</div>
          ${item.pack ? `<p class="pack">${esc(item.pack)}</p>` : ""}
          <ul>${item.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
          <a class="btn" href="https://blackflagtuning.com/#${esc(group.hash)}" data-pay="${esc(item.key)}">Pay ${esc(item.price)}</a>
        </article>
      `).join("")}
    </div>
  `).join("");
}

function viewGarage() {
  const v = vehicle();
  const spec = compute(v);
  const pass = passFor(v, spec);
  const engine = spec.engine;
  const fuels = fuelsFor(engine);
  const mods = DATA.mods.filter((m) => visibleMod(m, engine, v.mods));
  const parts = partsHref(v.name);
  const t60 = pass.t60 == null ? "—" : pass.t60.toFixed(2) + "s";
  return `
    <div class="chips" role="listbox" aria-label="Vehicles">
      ${DATA.presets.map((p, i) => `<button type="button" class="chip${i === state.preset ? " on" : ""}" data-preset="${i}" aria-pressed="${i === state.preset}">${esc(p.name)}</button>`).join("")}
    </div>
    <p class="sub" style="margin:10px 0">${esc(engine.name)} · ${esc(DATA.boxes[v.box].name)} · ${esc(v.trans)}</p>
    <div class="stats">
      <div class="stat"><b>${Math.round(spec.crank)}</b><span>Crank hp</span></div>
      <div class="stat"><b>${Math.round(spec.whp)}</b><span>Wheel hp</span></div>
      <div class="stat"><b>${Math.round(spec.wtq)}</b><span>Wheel lb-ft</span></div>
      <div class="stat"><b>${t60}</b><span>Est. 0-60</span></div>
    </div>
    <h2>Fuel</h2>
    <div class="chips">
      ${fuels.map((f) => `<button type="button" class="chip${f === v.fuel ? " on" : ""}" data-fuel="${esc(f)}" aria-pressed="${f === v.fuel}">${esc(f)}</button>`).join("")}
    </div>
    <h2>Goal</h2>
    <div class="chips">
      ${GOALS.map((g) => `<button type="button" class="chip${g === v.goal ? " on" : ""}" data-goal="${g}" aria-pressed="${g === v.goal}">${esc(g)}</button>`).join("")}
    </div>
    <h2>Parts on the estimate</h2>
    <div class="stack">
      ${mods.map((m) => {
        const on = v.mods.includes(m.id);
        return `<button type="button" class="mod${on ? " on" : ""}" data-mod="${esc(m.id)}" aria-pressed="${on}">
          <b>${esc(m.name)}</b><span class="cost">${money(m.cost)}</span>
          <small>${esc(m.note)}</small>
        </button>`;
      }).join("")}
    </div>
    ${spec.warnings.map((w) => `<p class="warn">${esc(w)}</p>`).join("")}
    <h2>Discussion sheet</h2>
    <div class="card">
      <p class="sheet" id="sheet">${esc(sheetText(v, spec))}</p>
      <button class="ghost" type="button" id="copy">Copy sheet</button>
      <a class="ghost" href="${esc(parts.href)}">${esc(parts.label)}</a>
    </div>
    <p class="sub" style="margin-top:12px">Estimates for a conversation. A licensed tool writes the file. Catalysts, DPF, and SCR stay on.</p>
  `;
}

function partsHref(name) {
  const rules = [
    [/mustang/i, "Ford", "Mustang"],
    [/challenger/i, "Dodge", "Challenger"],
    [/ram\s*1500/i, "Ram", "Ram 1500"],
    [/ram\s*2500/i, "Ram", "Ram 2500"],
    [/wrx/i, "Subaru", "WRX"],
    [/supra/i, "Toyota", "Supra"],
    [/civic/i, "Honda", "Civic"]
  ];
  for (const rule of rules) {
    if (rule[0].test(name)) {
      return {
        href: "https://blackflagtuning.com/parts/?make=" + encodeURIComponent(rule[1]) + "&model=" + encodeURIComponent(rule[2]),
        label: "Parts for " + rule[1] + " " + rule[2]
      };
    }
  }
  return { href: "https://blackflagtuning.com/parts/", label: "Browse the parts catalog" };
}

function viewGauges() {
  const v = vehicle();
  return `
    <div class="row" style="justify-content:space-between;align-items:center">
      <div>
        <div class="eyebrow">Simulator</div>
        <strong>${esc(v.name)}</strong>
      </div>
      <span class="pill">Not a controller</span>
    </div>
    <div class="speed"><b id="mph">0</b><div><span>mph · gear <span id="gear">1</span></span></div></div>
    <div class="gauges phone-gauges">
      <div class="gauge" id="g-rpm">${premiumGauge("phone-rpm", "rpm", "#ff2d2d")}</div>
      <div class="gauge" id="g-boost">${premiumGauge("phone-boost", "boost psi", "#ffb020")}</div>
      <div class="gauge" id="g-afr">${premiumGauge("phone-afr", "afr", "#3ddc97")}</div>
      <div class="gauge" id="g-load">${premiumGauge("phone-load", "throttle", "#c8102e")}</div>
    </div>
    <label class="slider field">Throttle
      <input id="throttle" type="range" min="0" max="100" value="${Math.round(sim.throttle * 100)}" aria-valuemin="0" aria-valuemax="100">
    </label>
    <p class="sub" style="margin-top:12px">Drag the slider. Numbers move from the garage estimate. An adapter still lives on the desk in the browser. This phone does not write the ECU.</p>
    <p class="sub"><a href="https://blackflagtuning.com/gauges/">Open the custom gauge dash</a></p>
  `;
}

function viewTrack() {
  return `
    <div class="eyebrow">Pay to play</div>
    <h1>Track tools</h1>
    <p class="lede">Demo mode works here. Live GPS and motion unlock with the existing $10 gauges plan.</p>
    <p class="warn">Closed course only. Use these timers on a closed course or track. Obey traffic laws.</p>
    <div class="stack">
      <a class="btn" href="https://blackflagtuning.com/track/timer.html">0–60 timer</a>
      <a class="ghost" href="https://blackflagtuning.com/track/braking.html">Braking test</a>
      <a class="ghost" href="https://blackflagtuning.com/track/gforce.html">G-force meter</a>
      <a class="ghost" href="https://blackflagtuning.com/repair.html">Auto repair</a>
      <a class="ghost" href="https://blackflagtuning.com/track/">Upgrade / unlock</a>
    </div>
  `;
}

function viewAsk() {
  const lines = STORE_BUILD ? LINES.filter((line) => !line.startsWith("Desk ")) : LINES;
  const options = lines.map((line) => `<option${line.startsWith("Street file") ? " selected" : ""}>${esc(line)}</option>`).join("");
  return `
    <h1>Tell us the vehicle</h1>
    <p class="lede">This opens an email to Black Flag. Include the year, engine, fuel, and mods.</p>
    <form id="quote" class="stack" style="margin-top:16px">
      <label class="field">Name<input name="name" autocomplete="name" required></label>
      <label class="field">Email<input name="email" type="email" autocomplete="email" required></label>
      <label class="field">Line<select name="line">${options}</select></label>
      <label class="field">Vehicle and mods<textarea name="vehicle" required placeholder="2020 Mustang GT, intake, cat-back, 93 octane"></textarea></label>
      <button class="btn" type="submit">Email Black Flag</button>
    </form>
    <p class="sub" style="margin-top:14px">Street use has to stay legal where the car or truck is driven. Keys and immobilizers are a locksmith or dealer job.</p>
  `;
}

let stickScroll = false;

function render() {
  const screen = document.getElementById("screen");
  const keep = stickScroll ? screen.scrollTop : 0;
  const followChip = !stickScroll && state.tab === "garage";
  stickScroll = false;
  const views = { home: viewHome, menu: viewMenu, garage: viewGarage, gauges: viewGauges, track: viewTrack, ask: viewAsk };
  screen.innerHTML = (views[state.tab] || viewHome)();
  screen.scrollTop = keep;
  if (followChip) {
    const selected = screen.querySelector("[data-preset].on");
    if (selected && selected.parentElement) {
      selected.parentElement.scrollLeft = Math.max(0, selected.offsetLeft - 16);
    }
  }
  document.querySelectorAll(".tabs button").forEach((b) => {
    const on = b.dataset.tab === state.tab;
    b.setAttribute("aria-current", on ? "page" : "false");
  });
  const title = document.getElementById("context");
  if (state.tab === "garage" || state.tab === "gauges") title.textContent = vehicle().name;
  else if (state.tab === "menu") title.textContent = "Menu";
  else if (state.tab === "track") title.textContent = "Track";
  else if (state.tab === "ask") title.textContent = "Ask";
  else title.textContent = "Tuning";
  if (state.tab === "gauges") paintGauges();
}

function paintGauges() {
  const mph = document.getElementById("mph");
  if (!mph) return;
  const v = vehicle();
  const spec = compute(v);
  mph.textContent = String(Math.round(sim.speed));
  document.getElementById("gear").textContent = String(sim.gear);
  phonePeaks.rpm = Math.max(phonePeaks.rpm, sim.rpm);
  phonePeaks.boost = Math.max(phonePeaks.boost, sim.boost);
  phonePeaks.afr = Math.max(phonePeaks.afr, sim.afr == null ? 0 : sim.afr);
  phonePeaks.load = Math.max(phonePeaks.load, sim.throttle);
  BFTPremium.set("phone-rpm", sim.rpm, 0, spec.engine.redline, phonePeaks.rpm);
  BFTPremium.set("phone-boost", sim.boost, -8, Math.max(15, spec.boost + 2), phonePeaks.boost);
  BFTPremium.set("phone-afr", sim.afr == null ? 14.7 : sim.afr, 10, 16, phonePeaks.afr);
  BFTPremium.set("phone-load", sim.throttle * 100, 0, 100, phonePeaks.load * 100);
}

function setTab(tab) {
  state.tab = tab;
  save();
  render();
}

function onClick(ev) {
  const tab = ev.target.closest("[data-tab]");
  if (tab && tab.dataset.tab) {
    ev.preventDefault();
    setTab(tab.dataset.tab);
    return;
  }
  const preset = ev.target.closest("[data-preset]");
  if (preset) {
    state.preset = clamp(parseInt(preset.dataset.preset, 10), 0, DATA.presets.length - 1);
    state.fuel = null;
    state.goal = null;
    state.mods = [];
    save();
    render();
    return;
  }
  const fuel = ev.target.closest("[data-fuel]");
  if (fuel) {
    state.fuel = fuel.dataset.fuel;
    save();
    stickScroll = true;
    render();
    return;
  }
  const goal = ev.target.closest("[data-goal]");
  if (goal) {
    state.goal = goal.dataset.goal;
    save();
    stickScroll = true;
    render();
    return;
  }
  const mod = ev.target.closest("[data-mod]");
  if (mod) {
    const id = mod.dataset.mod;
    state.mods = state.mods.includes(id) ? state.mods.filter((x) => x !== id) : state.mods.concat(id);
    save();
    stickScroll = true;
    render();
    return;
  }
  if (ev.target.closest("#copy")) {
    const text = document.getElementById("sheet");
    copyText(text ? text.textContent : "");
    return;
  }
  const pay = ev.target.closest("[data-pay]");
  if (pay && /(^|\.)blackflagtuning\.com$/.test(location.hostname)) {
    ev.preventDefault();
    startCheckout(pay.getAttribute("data-pay"), pay);
  }
}

async function startCheckout(key, el) {
  const original = el.textContent;
  el.setAttribute("aria-disabled", "true");
  el.textContent = "Starting checkout…";
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ lookup_key: key })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      location.href = data.url;
      return;
    }
    throw new Error(data.error || "Checkout is not ready yet.");
  } catch (err) {
    const body = [
      "I want to pay for: " + (original || key),
      "",
      "Checkout said: " + (err.message || "unavailable"),
      "",
      "My email: "
    ].join("\n");
    location.href = "mailto:" + MAIL + "?subject=" + encodeURIComponent("Pay — " + (original || key)) + "&body=" + encodeURIComponent(body);
  } finally {
    el.removeAttribute("aria-disabled");
    if (original != null) el.textContent = original;
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Sheet copied");
  } catch (e) {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); toast("Sheet copied"); }
    catch (err) { toast("Copy the sheet by hand"); }
    area.remove();
  }
}

function onInput(ev) {
  if (ev.target.id !== "throttle") return;
  sim.throttle = clamp(Number(ev.target.value) / 100, 0, 1);
}

function onSubmit(ev) {
  if (ev.target.id !== "quote") return;
  ev.preventDefault();
  const f = ev.target;
  const body = [
    "Name: " + f.name.value,
    "Email: " + f.email.value,
    "Line: " + f.line.value,
    "",
    f.vehicle.value
  ].join("\n");
  const href = "mailto:" + MAIL + "?subject=" + encodeURIComponent("Black Flag — " + f.line.value) + "&body=" + encodeURIComponent(body);
  window.location.href = href;
}

function boot() {
  document.getElementById("screen").addEventListener("click", onClick);
  document.getElementById("screen").addEventListener("input", onInput);
  document.getElementById("screen").addEventListener("submit", onSubmit);
  document.querySelector(".tabs").addEventListener("click", onClick);
  render();
  raf = requestAnimationFrame(loop);
  if (location.protocol === "https:" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

boot();
