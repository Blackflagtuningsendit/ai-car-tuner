/* Licensed unlock path for the active vehicle.
   The desk does not unlock a controller and does not ship vendor definitions. */
const LICENSE_ENGINES = {
  fa20: 1, fa20na: 1, fa24: 1, ej257: 1,
  k20: 1, k20c1: 1, k24: 1, f20c: 1, b18c: 1,
  b58: 1, b58supra: 1, b58m: 1, n54: 1, n55: 1, s55: 1, s58: 1, s63: 1, s54: 1, s65: 1, s85: 1,
  ea888: 1, ea888gti: 1, ea888r: 1, ea855: 1,
  tfsi25: 1, tfsi30: 1, tfsi40: 1, fsi42: 1, fsi52: 1,
  m156: 1, m157: 1, m177: 1, m178: 1, m113k: 1,
  cayman4: 1, ajv8: 1, lambda35: 1,
  "2ur": 1, jz: 1, jzgte: 1,
  vq35: 1, vq37: 1, vr38: 1, rb26dett: 1, vg30: 1,
  "4g63": 1, "4b11": 1, "13b": 1, renesis: 1, skyactiv: 1,
  cummins: 1, powerstroke: 1,
  ecoboost23: 1, focusrs: 1, focusst: 1, fiestast: 1,
  neon04: 1
};

const UNLOCK_PATHS = {
  credits: {
    id: "credits",
    title: "Credits",
    summary: "The licensed editor writes over the plug once this VIN has credits.",
    steps: [
      "Buy the credits from HP Tuners or EFI Live for this VIN.",
      "Read the stock file and keep two copies.",
      "Book a Street file or Send It. We edit that file. We do not resell the vendor definition."
    ]
  },
  bench: {
    id: "bench",
    title: "Bench unlock",
    summary: "This controller will not take a file over the plug until a licensed unlock service opens it.",
    steps: [
      "We quote the unlock from the VIN before the module comes off.",
      "The unlock is done with the licensed service for that box. The method stays with that tool.",
      "If the editor still wants credits after that, you buy them from the vendor.",
      "Read the stock file twice, then book the calibration."
    ]
  },
  license: {
    id: "license",
    title: "Map license",
    summary: "This platform uses a per-vehicle license from its own tool vendor.",
    steps: [
      "Buy that license from the vendor named on this card.",
      "Back up the stock map in their software.",
      "We review the log, or write where that tool allows a custom file. We do not redistribute their definitions."
    ]
  }
};

function unlockTool(engine, path) {
  const bmw = { b58: 1, b58supra: 1, b58m: 1, n54: 1, n55: 1, s55: 1, s58: 1, s63: 1, s54: 1, s65: 1, s85: 1 };
  const vag = { ea888: 1, ea888gti: 1, ea888r: 1, ea855: 1, tfsi25: 1, tfsi30: 1, tfsi40: 1, fsi42: 1, fsi52: 1 };
  const honda = { k20: 1, k20c1: 1, k24: 1, f20c: 1, b18c: 1 };
  const subaru = { fa20: 1, fa20na: 1, fa24: 1, ej257: 1 };
  const nissan = { vq35: 1, vq37: 1, vr38: 1, rb26dett: 1, vg30: 1 };
  const eco = { ecoboost23: 1, focusrs: 1, focusst: 1, fiestast: 1 };
  if (path === "bench" && engine === "duramax") return "EFI Live unlock service, then credits";
  if (path === "bench") return "Licensed PCM unlock, then HP Tuners or EFI Live credits";
  if (bmw[engine]) return "MHD or Bootmod3";
  if (vag[engine]) return "COBB, Unitronic, or the licensed tool for this ECU";
  if (honda[engine]) return "Hondata or KTuner";
  if (subaru[engine]) return "COBB Accessport";
  if (nissan[engine]) return "EcuTek or UpRev";
  if (eco[engine]) return "COBB Accessport";
  if (engine === "cummins") return "EFI Live or EZ Lynk";
  if (engine === "powerstroke") return "EZ Lynk";
  if (engine === "duramax") return "EFI Live";
  if (path === "credits") return "HP Tuners or EFI Live";
  return "The licensed tool for this platform";
}

function unlockFor(v) {
  const engine = (v && v.engine) || "";
  const year = Number(v && v.year) || 0;
  const name = (v && v.name) || "";
  let id = "credits";
  if (engine === "trx" || engine === "trackhawk") id = "bench";
  else if (engine === "duramax" && year >= 2017) id = "bench";
  else if (engine === "ls53" && year >= 2017) id = "bench";
  else if (year >= 2019 && /ram|silverado|sierra/i.test(name) && (engine === "hemi57" || engine === "hemi64" || engine === "ls53")) id = "bench";
  else if (LICENSE_ENGINES[engine]) id = "license";
  const path = UNLOCK_PATHS[id];
  return {
    id: path.id,
    title: path.title,
    summary: path.summary,
    steps: path.steps.slice(),
    tool: unlockTool(engine, path.id)
  };
}
