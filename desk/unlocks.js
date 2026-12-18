/* Licensed unlock path for the active vehicle.
   If the owner already has the tool, we unlock that VIN on it and write the file there.
   The browser desk does not flash, and we do not ship vendor definitions. */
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
    summary: "They have HP Tuners or EFI Live, so we unlock this VIN on their tool and write the file there.",
    steps: [
      "We license this VIN on their HP Tuners or EFI Live tool.",
      "We read the stock file and keep two copies.",
      "We write the Street file or Send It in that same software."
    ]
  },
  bench: {
    id: "bench",
    title: "Bench unlock",
    summary: "They have the tool, and this controller still refuses a plug-in write. We bench-unlock it, then write on that same tool.",
    steps: [
      "We quote the bench unlock from the VIN before the module comes off.",
      "We open it with the licensed service for that box, on their tool.",
      "We read the stock file twice, then write the calibration in that same software."
    ]
  },
  license: {
    id: "license",
    title: "Map license",
    summary: "They have the platform's own tool, so we unlock or license this VIN in it and write the file there.",
    steps: [
      "We use their MHD, COBB, EZ Lynk, Hondata, EcuTek, or the tool named on this card.",
      "We back up the stock map in that software.",
      "We write the custom file where that tool allows it."
    ]
  }
};

const TOOL_MATRIX = [
  {
    job: "Learn the stack, VAG",
    tools: [{ name: "VW_Flash", url: "https://github.com/bri3d/VW_Flash", note: "free" }]
  },
  {
    job: "General bench, broad coverage",
    tools: [
      { name: "PCMFlash", url: "https://en.pcmflash.ru/" },
      { name: "BitBox", url: "https://bitsoftware.com/bitbox" }
    ]
  },
  {
    job: "Truck coverage",
    tools: [
      { name: "Autotuner", url: "https://www.autotuner.com/" },
      { name: "Flex", url: "https://www.magicmotorsport.com/en/" },
      { name: "CMD", url: "https://www.flashtec.ch/" }
    ]
  },
  {
    job: "Checksum correction",
    tools: [{ name: "WinOLS", url: "https://www.evc.de/en/product/ols/", note: "definitions" }],
    tail: "or tool-integrated"
  },
  {
    job: "Map editing after unlock",
    tools: [
      { name: "WinOLS", url: "https://www.evc.de/en/product/ols/" },
      { name: "ECM Titanium", url: "https://www.alientech-tools.com/en/ecm-titanium/" },
      { name: "TunerPro", url: "https://www.tunerpro.net/" }
    ]
  },
  {
    job: "Raw bus work",
    tools: [
      { name: "python-can", url: "https://github.com/hardbyte/python-can" },
      { name: "can-utils", url: "https://github.com/linux-can/can-utils" },
      { name: "SavvyCAN", url: "https://www.savvycan.com/" }
    ]
  }
];

function renderToolMatrix() {
  const rows = TOOL_MATRIX.map((row) => {
    const tools = row.tools.map((t) => {
      const note = t.note ? " (" + t.note + ")" : "";
      return `<a href="${t.url}" target="_blank" rel="noopener">${t.name}</a>${note}`;
    }).join(", ");
    const tail = row.tail ? ", " + row.tail : "";
    return `<tr><td>${row.job}</td><td>${tools}${tail}</td></tr>`;
  }).join("");
  return `<h2>Tool matrix</h2>
  <p class="sub">Honest version. Each name links to that tool. Unlocking and writing with one is at their own risk.</p>
  <div class="matrix-wrap"><table class="matrix">
    <thead><tr><th>Job</th><th>Tool</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

const TOOLS = {
  hpt: { name: "HP Tuners", url: "https://www.hptuners.com/" },
  efi: { name: "EFI Live", url: "https://www.efilive.com/" },
  mhd: { name: "MHD", url: "https://www.mhdtuning.com/" },
  bm3: { name: "Bootmod3", url: "https://www.bootmod3.com/" },
  cobb: { name: "COBB", url: "https://www.cobbtuning.com/" },
  ez: { name: "EZ Lynk", url: "https://www.ezlynk.com/" },
  hondata: { name: "Hondata", url: "https://www.hondata.com/" },
  ecutek: { name: "EcuTek", url: "https://www.ecutek.com/" },
  ktuner: { name: "KTuner", url: "https://www.ktuner.com/" },
  uni: { name: "Unitronic", url: "https://www.getunitronic.com/" },
  uprev: { name: "UpRev", url: "https://www.uprev.com/" }
};

function unlockTools(engine, path) {
  const bmw = { b58: 1, b58supra: 1, b58m: 1, n54: 1, n55: 1, s55: 1, s58: 1, s63: 1, s54: 1, s65: 1, s85: 1 };
  const vag = { ea888: 1, ea888gti: 1, ea888r: 1, ea855: 1, tfsi25: 1, tfsi30: 1, tfsi40: 1, fsi42: 1, fsi52: 1 };
  const honda = { k20: 1, k20c1: 1, k24: 1, f20c: 1, b18c: 1 };
  const subaru = { fa20: 1, fa20na: 1, fa24: 1, ej257: 1 };
  const nissan = { vq35: 1, vq37: 1, vr38: 1, rb26dett: 1, vg30: 1 };
  const eco = { ecoboost23: 1, focusrs: 1, focusst: 1, fiestast: 1 };
  const T = TOOLS;
  if (path === "bench" && engine === "duramax") return [T.efi];
  if (path === "bench") return [T.hpt, T.efi];
  if (bmw[engine]) return [T.mhd, T.bm3];
  if (vag[engine]) return [T.cobb, T.uni];
  if (honda[engine]) return [T.hondata, T.ktuner];
  if (subaru[engine] || eco[engine]) return [T.cobb];
  if (nissan[engine]) return [T.ecutek, T.uprev];
  if (engine === "cummins") return [T.efi, T.ez];
  if (engine === "powerstroke") return [T.ez];
  if (engine === "duramax") return [T.efi];
  if (path === "credits") return [T.hpt, T.efi];
  return [T.hpt, T.efi, T.mhd, T.cobb, T.ez];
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
  const tools = unlockTools(engine, path.id);
  return {
    id: path.id,
    title: path.title,
    summary: path.summary,
    steps: path.steps.slice(),
    tools: tools,
    tool: tools.map((t) => t.name).join(" or ")
  };
}
