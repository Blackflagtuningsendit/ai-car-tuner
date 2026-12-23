/* Vehicle math for the phone app. Estimates, not a dynamometer.
   The sheet is a conversation for a licensed tool. Nothing here is flashed. */
const DATA = {
  boxes: {
    "8hp70": { name: "ZF 8HP70", gears: [4.71, 3.14, 2.10, 1.67, 1.29, 1.00, 0.84, 0.67] },
    "8hp51": { name: "ZF 8HP51", gears: [5.25, 3.36, 2.17, 1.72, 1.32, 1.00, 0.82, 0.64] },
    "10r80": { name: "10R80", gears: [4.70, 2.99, 2.15, 1.80, 1.52, 1.28, 1.00, 0.85, 0.69, 0.64] },
    "6l80": { name: "6L80", gears: [4.03, 2.36, 1.53, 1.15, 0.85, 0.67] },
    "68rfe": { name: "68RFE", gears: [3.23, 1.84, 1.41, 1.00, 0.82, 0.63] },
    "t56": { name: "T56 6-speed", gears: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50] },
    "wrx6": { name: "WRX 6-speed", gears: [3.45, 1.95, 1.37, 0.97, 0.76, 0.63] },
    "civic6": { name: "Civic 6-speed", gears: [3.27, 2.13, 1.52, 1.15, 0.92, 0.74] }
  },
  engines: {
    hemi57: { name: "5.7 Hemi", family: "v8", fuelKind: "gas", aspiration: "na", hp: 395, tq: 410, redline: 5800, idle: 650, disp: 5.7, cyl: 8, bsfc: 0.50, boost: 0 },
    hemi64: { name: "6.4 Hemi", family: "v8", fuelKind: "gas", aspiration: "na", hp: 485, tq: 475, redline: 6000, idle: 650, disp: 6.4, cyl: 8, bsfc: 0.50, boost: 0 },
    hellcat: { name: "6.2 Hellcat", family: "v8", fuelKind: "gas", aspiration: "fi", hp: 717, tq: 656, redline: 6200, idle: 800, disp: 6.2, cyl: 8, bsfc: 0.62, boost: 11.6 },
    lt1: { name: "6.2 LT1", family: "v8", fuelKind: "gas", aspiration: "na", hp: 455, tq: 455, redline: 6600, idle: 700, disp: 6.2, cyl: 8, bsfc: 0.48, boost: 0 },
    coyote: { name: "5.0 Coyote", family: "v8", fuelKind: "gas", aspiration: "na", hp: 460, tq: 420, redline: 7500, idle: 750, disp: 5.0, cyl: 8, bsfc: 0.50, boost: 0 },
    ls53: { name: "5.3 LS/LT", family: "v8", fuelKind: "gas", aspiration: "na", hp: 355, tq: 383, redline: 6000, idle: 650, disp: 5.3, cyl: 8, bsfc: 0.50, boost: 0 },
    k24: { name: "K24", family: "na4", fuelKind: "gas", aspiration: "na", hp: 205, tq: 174, redline: 7200, idle: 750, disp: 2.4, cyl: 4, bsfc: 0.50, boost: 0 },
    fa20: { name: "FA20DIT", family: "turbo4", fuelKind: "gas", aspiration: "fi", hp: 268, tq: 258, redline: 6700, idle: 750, disp: 2.0, cyl: 4, bsfc: 0.60, boost: 15 },
    ea888: { name: "2.0 EA888", family: "turbo4", fuelKind: "gas", aspiration: "fi", hp: 228, tq: 258, redline: 6500, idle: 750, disp: 2.0, cyl: 4, bsfc: 0.60, boost: 16 },
    b58: { name: "B58 3.0T", family: "turbo6", fuelKind: "gas", aspiration: "fi", hp: 382, tq: 369, redline: 7000, idle: 700, disp: 3.0, cyl: 6, bsfc: 0.58, boost: 15 },
    n55: { name: "N55 3.0T", family: "turbo6", fuelKind: "gas", aspiration: "fi", hp: 300, tq: 300, redline: 7000, idle: 700, disp: 3.0, cyl: 6, bsfc: 0.60, boost: 12 },
    jz: { name: "2JZ-GE", family: "na6", fuelKind: "gas", aspiration: "na", hp: 220, tq: 210, redline: 6800, idle: 700, disp: 3.0, cyl: 6, bsfc: 0.50, boost: 0 },
    cummins: { name: "6.7 Cummins", family: "diesel", fuelKind: "diesel", aspiration: "fi", hp: 400, tq: 1000, redline: 3200, idle: 650, disp: 6.7, cyl: 6, bsfc: 0.38, boost: 28 },
    duramax: { name: "6.6 Duramax", family: "diesel", fuelKind: "diesel", aspiration: "fi", hp: 445, tq: 910, redline: 3450, idle: 650, disp: 6.6, cyl: 8, bsfc: 0.38, boost: 28 },
    powerstroke: { name: "6.7 Power Stroke", family: "diesel", fuelKind: "diesel", aspiration: "fi", hp: 475, tq: 1050, redline: 3400, idle: 650, disp: 6.7, cyl: 8, bsfc: 0.38, boost: 30 }
  },
  mods: [
    { id: "tune", name: "Pump-gas calibration", cat: "Calibration", cost: 650, add: 0.035, fiAdd: 0.055, fuelKind: "gas", note: "A licensed tool and a log with knock and a wideband." },
    { id: "tune-diesel", name: "Emissions-intact diesel calibration", cat: "Calibration", cost: 800, add: 0.1, fuelKind: "diesel", note: "Keep the DPF, SCR, and EGR working. Watch EGT on long grades." },
    { id: "cai", name: "Cold air intake", cat: "Air", cost: 320, add: 0.015, fuelKind: "gas", note: "A few horsepower, and a cooler filter on a hot restart." },
    { id: "manifold", name: "Aftermarket intake manifold", cat: "Air", cost: 750, add: 0.04, families: ["v8"], onlyAsp: "na", fuelKind: "gas", note: "Helps the top of the tach." },
    { id: "headers", name: "Long-tube headers", cat: "Exhaust", cost: 900, add: 0.05, families: ["v8"], onlyAsp: "na", fuelKind: "gas", note: "Check local catalyst rules." },
    { id: "catback", name: "Cat-back exhaust", cat: "Exhaust", cost: 1100, add: 0.012, fuelKind: "gas", note: "Sound and a little less backpressure. Catalysts stay." },
    { id: "downpipe", name: "High-flow catted downpipe", cat: "Exhaust", cost: 550, add: 0.035, families: ["turbo4", "turbo5", "turbo6", "turbo8", "rotary"], fuelKind: "gas", note: "A freer catalyst, not a race pipe." },
    { id: "heads", name: "Ported cylinder heads", cat: "Heads", cost: 2200, add: 0.07, families: ["v8"], fuelKind: "gas", note: "Flow from midrange up. Budget machine work and a tune." },
    { id: "cam", name: "Street camshaft", cat: "Valvetrain", cost: 980, add: 0.09, families: ["v8"], onlyAsp: "na", fuelKind: "gas", note: "Wants springs, a tune, and gearing that keeps it in the lobe." },
    { id: "springs", name: "Valve springs and retainers", cat: "Valvetrain", cost: 450, add: 0, families: ["v8"], fuelKind: "gas", note: "Insurance when the cam or the redline goes up." },
    { id: "blower", name: "Supercharger kit", cat: "Boost", cost: 6800, mult: 1.42, boost: 7, onlyAsp: "na", fuelKind: "gas", note: "About a 40 percent torque bump once fueling and cooling are honest." },
    { id: "turbokit", name: "Turbo kit", cat: "Boost", cost: 8400, mult: 1.6, boost: 10, onlyAsp: "na", fuelKind: "gas", note: "More plumbing, heat, and fuel demand than a street blower." },
    { id: "boost-up", name: "Boost upgrade", cat: "Boost", cost: 1400, mult: 1.1, boost: 2.5, onlyAsp: "fi", fuelKind: "gas", note: "IAT and knock decide if the extra boost is safe." },
    { id: "intercooler", name: "Upgraded intercooler", cat: "Boost", cost: 750, add: 0.03, onlyAsp: "fi", note: "Holds power on the second and third pull." },
    { id: "flexfuel", name: "Flex-fuel sensor and injectors", cat: "Fuel", cost: 1200, add: 0.04, fuelSystem: true, fuelKind: "gas", note: "E85 needs about 30 percent more fuel volume." },
    { id: "fuel-system", name: "Pump and return fuel system", cat: "Fuel", cost: 700, add: 0, fuelSystem: true, fuelKind: "gas", note: "Keeps the rail from falling over on a pull." },
    { id: "forged", name: "Forged pistons and rods", cat: "Bottom end", cost: 2800, add: 0, forged: true, fuelKind: "gas", note: "What lets a stock bottom end survive real boost." },
    { id: "plugs", name: "One-step colder plugs", cat: "Reliability", cost: 90, add: 0, fuelKind: "gas", note: "Gap them tighter as boost rises." },
    { id: "tires", name: "200-treadwear tires", cat: "Chassis", cost: 1200, add: 0, traction: 0.1, note: "The cheapest tenth in the 0-60." },
    { id: "gears", name: "Steeper axle gears", cat: "Driveline", cost: 1100, add: 0, finalScale: 1.12, note: "Quicker through the gears. Highway rpm goes up." },
    { id: "lift-pump", name: "Lift pump", cat: "Fuel", cost: 500, add: 0, fuelSystem: true, fuelKind: "diesel", note: "Keeps the injection pump fed." },
    { id: "diesel-intake", name: "Intake horn", cat: "Air", cost: 280, add: 0.02, fuelKind: "diesel", note: "A less restrictive path into the turbo. Aftertreatment stays." },
    { id: "diesel-exhaust", name: "Cat-back, aftertreatment intact", cat: "Exhaust", cost: 650, add: 0.015, fuelKind: "diesel", note: "Sound behind the DPF. Not a delete pipe." }
  ],
  presets: [
    { name: "2020 Mustang GT", engine: "coyote", year: 2020, trans: "auto", driven: "rwd", weight: 3700, traction: 0.75, cda: 7.2, tireW: 255, tireA: 40, tireR: 19, final: 3.55, box: "10r80", fuel: "93", goal: "street" },
    { name: "2019 Challenger Hellcat", engine: "hellcat", year: 2019, trans: "auto", driven: "rwd", weight: 4450, traction: 0.85, cda: 8, tireW: 275, tireA: 40, tireR: 20, final: 3.09, box: "8hp70", fuel: "93", goal: "street" },
    { name: "2016 Ram 1500", engine: "hemi57", year: 2016, trans: "auto", driven: "rwd", weight: 5500, traction: 0.55, cda: 12, tireW: 275, tireA: 60, tireR: 20, final: 3.21, box: "8hp70", fuel: "87", goal: "street" },
    { name: "2018 WRX", engine: "fa20", year: 2018, trans: "manual", driven: "awd", weight: 3400, traction: 0.72, cda: 7.5, tireW: 235, tireA: 45, tireR: 17, final: 4.44, box: "wrx6", fuel: "93", goal: "street" },
    { name: "2021 Supra 3.0", engine: "b58", year: 2021, trans: "auto", driven: "rwd", weight: 3400, traction: 0.82, cda: 6.6, tireW: 275, tireA: 35, tireR: 19, final: 3.15, box: "8hp51", fuel: "93", goal: "street" },
    { name: "2015 Civic Si", engine: "k24", year: 2015, trans: "manual", driven: "fwd", weight: 3000, traction: 0.68, cda: 6.4, tireW: 215, tireA: 45, tireR: 17, final: 4.76, box: "civic6", fuel: "93", goal: "daily" },
    { name: "2022 Ram 2500 Cummins", engine: "cummins", year: 2022, trans: "auto", driven: "rwd", weight: 7800, traction: 0.48, cda: 14, tireW: 275, tireA: 70, tireR: 18, final: 3.42, box: "68rfe", fuel: "diesel", goal: "tow" }
  ]
};

const MENU = [
  {
    id: "owners",
    title: "For the vehicle",
    hash: "prices",
    note: "Prices are for the calibration work. Parts, a licensed interface, and a wideband are yours.",
    items: [
      { key: "desk", name: "Desk", price: "$50", points: ["Garage, simulator, and gauges in the browser", "Tune sheet you copy into HP Tuners, EFI Live, or MHD"] },
      { key: "log", name: "Log review", price: "$175", points: ["One pull, marked up", "Written reply, no new file"] },
      { key: "street", name: "Street file", price: "$495", points: ["Pump-gas calibration", "Stock file saved", "Two revisions from your logs"] },
      { key: "sendit", name: "Send It", price: "$795", points: ["E85, flex, or boosted", "Fuel system checked first", "Four revisions"] },
      { key: "revision", name: "Extra revision", price: "$125", points: ["After the revisions in the pack are used"] },
      { key: "shopday", name: "Shop day", price: "$1,150", points: ["Vehicle on site", "Travel quoted before anyone turns a wrench"] }
    ]
  },
  {
    id: "tuners",
    title: "For tuners",
    hash: "tuners",
    note: "Remote Street and Send It files only. Shop days and delete work are not in these seats.",
    items: [
      { key: "pack50", name: "50-file pack", price: "$17,500", pack: "$350 each", points: ["50 remote calibrations", "No expire date while the shop is open"] },
      { key: "pack100", name: "100-file pack", price: "$27,500", pack: "$275 each", points: ["100 remote calibrations", "Street or Send It mix"] },
      { key: "pack250", name: "250-file pack", price: "$49,500", pack: "$198 each", points: ["Best per-file rate", "Shared across one shop name"] },
      { key: "unlimited", name: "Unlimited seat", price: "$7,500", pack: "1 year", points: ["One named tuner", "Emissions-intact Street and Send It"] }
    ]
  },
  {
    id: "partners",
    title: "Partners",
    hash: "partners",
    note: "Yearly listings. We do not list delete shops or anyone who asks for emissions defeat.",
    items: [
      { key: "partner_standard", name: "Standard listing", price: "$295", pack: "per year", points: ["Name, city, phone, one link", "One category"] },
      { key: "partner_premium", name: "Premium listing", price: "$795", pack: "per year", points: ["Logo, blurb, three links", "Featured in the category"] },
      { key: "manufacturer", name: "Manufacturer sponsor", price: "$4,500", pack: "per year", points: ["Name on the home page", "Preferred parts in the desk lists"] }
    ]
  }
];

const LINES = [
  "Desk — $50",
  "Log review — $175",
  "Street file — $495",
  "Send It — $795",
  "Shop day — $1,150",
  "50-file pack — $17,500",
  "100-file pack — $27,500",
  "250-file pack — $49,500",
  "Unlimited seat — $7,500 / year",
  "Partner Standard — $295 / year",
  "Partner Premium — $795 / year",
  "Manufacturer sponsor — $4,500 / year"
];

function modById(id) { return DATA.mods.find((m) => m.id === id); }

function visibleMod(m, engine, ids) {
  if (m.fuelKind && m.fuelKind !== engine.fuelKind) return false;
  if (m.families && !m.families.includes(engine.family)) return false;
  const boosted = engine.aspiration === "fi" || ids.includes("blower") || ids.includes("turbokit");
  if (m.onlyAsp === "na" && engine.aspiration !== "na") return false;
  if (m.onlyAsp === "fi" && !boosted) return false;
  return true;
}

function compute(v) {
  const e = DATA.engines[v.engine];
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
  traction = Math.max(0.3, Math.min(1.05, traction));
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

function num(v, fallback) {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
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

function plugAdvice(spec) {
  const over = spec.crank - spec.engine.hp;
  const colder = over > 180 ? "two steps colder" : over > 60 ? "one step colder" : "stock heat range";
  let gap = "0.044 in";
  if (spec.boost >= 16) gap = "0.022 in";
  else if (spec.boost >= 10) gap = "0.028 in";
  else if (spec.boost >= 5) gap = "0.032 in";
  return colder + ", gap about " + gap;
}

function sheetText(v, spec) {
  const goal = v.goal || "street";
  const lam = lambdaFor(100, spec, goal);
  const lines = [
    "Black Flag discussion sheet",
    v.name + " · " + spec.engine.name,
    "Fuel: " + spec.fuel,
    "Goal: " + goal,
    "Estimate: " + Math.round(spec.crank) + " crank hp, " + Math.round(spec.whp) + " wheel hp",
    "Plugs: " + plugAdvice(spec)
  ];
  if (lam != null) {
    lines.push("Wide-open lambda target: " + lam + " (gasoline AFR scale is lambda × 14.7)");
  }
  if (spec.boost > 1) lines.push("Boost estimate: " + spec.boost.toFixed(1) + " psi");
  lines.push("This is a conversation, not a file. Copy the idea into HP Tuners, EFI Live, or MHD.");
  lines.push("Catalysts, DPF, and SCR stay on.");
  if (spec.warnings.length) lines.push("Watch: " + spec.warnings.join(" "));
  return lines.join("\n");
}

function fuelsFor(engine) {
  if (engine.fuelKind === "diesel") return ["diesel"];
  return ["87", "91", "93", "E85"];
}

const GOALS = ["daily", "street", "track", "tow"];

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DATA, MENU, LINES, compute, visibleMod, lambdaFor, plugAdvice, sheetText, fuelsFor, GOALS };
}
