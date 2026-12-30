/* If they already have the tool, we write the tune for that tool.
   The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk.
   See UNLOCKING.md. The browser desk does not flash. */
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
    summary: "They have HP Tuners or EFI Live. They license the VIN themselves. We write the tune for that tool.",
    steps: [
      "They license this VIN on their own HP Tuners or EFI Live account. The customer performs the unlock. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk.",
      "They save the stock file. On a virtual-read family they match the calibration, or they supply the original.",
      "We write the Street file or Send It for that same software."
    ]
  },
  bench: {
    id: "bench",
    title: "Bench unlock",
    summary: "They have the tool, and it still refuses a plug-in write. They unlock it themselves. We write the tune for that tool once it will take a file.",
    steps: [
      "The customer performs the bench unlock in their own tool or through that tool's own service. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk.",
      "We do not open the module.",
      "When their tool will take a file, we write the tune for it. A full original exists only on the families that allow a read. Everywhere else they match the calibration, or they supply the original."
    ]
  },
  license: {
    id: "license",
    title: "Map license",
    summary: "They have the platform's own tool and they hold the license. We write the tune for that tool.",
    steps: [
      "They license the VIN in MHD, COBB, EZ Lynk, Hondata, EcuTek, or the tool named on this card. Black Flag Tuning does not license the VIN.",
      "They back up the stock map.",
      "We write the custom file for that software."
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
  <p class="sub">Each name links to that tool. We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: Black Flag Tuning is not responsible for any damage or issues resulting from the unlock, including a dead module, a no-start, a failed inspection, a warranty denial, or engine damage. See <a href="../unlock-yourself.html">Unlock it yourself</a> for the unlock steps (tune steps are not included). More details: <a href="../UNLOCKING.md">UNLOCKING.md</a>.</p>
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

/* American controllers. Virtual read is the rule. This file names the family.
   It does not compute a seed, patch a checksum, or drive a harness. */
const AMERICAN_FAMILIES = [
  { id: "e38", family: "GM E38/E67 (LS2/LS3/LS7)", mcu: "MPC563/564", entry: "BDM Nexus", lock: "seed/key + segment password", read: "bench, works" },
  { id: "e92", family: "GM E92/E90 (Gen V LT)", mcu: "NXP MPC57xx", entry: "boot pin", lock: "password, tamper bit", read: "virtual only" },
  { id: "spanish", family: "Ford Spanish Oak", mcu: "ST/MPC", entry: "FEPS 18V", lock: "password", read: "bench, partial" },
  { id: "copperhead", family: "Ford Copperhead (5.0)", mcu: "TC1766", entry: "FEPS 18V + GPT", lock: "password", read: "bench, partial" },
  { id: "mg1", family: "Ford MG1CS (2018+)", mcu: "TC3xx", entry: "GPT", lock: "server unlock", read: "virtual only" },
  { id: "gpec2", family: "Dodge NGC4/GPEC2/GPEC2A", mcu: "MPC5xxx", entry: "boot pin", lock: "SKIM + password", read: "virtual only" },
  { id: "gpec3", family: "Dodge GPEC3 (2021+)", mcu: "—", entry: "boot pin", lock: "server unlock", read: "virtual only" },
  { id: "cm2350", family: "Cummins CM2350/CM2450", mcu: "TC17xx", entry: "bench harness", lock: "tuning protection + Cummins server", read: "virtual only" },
  { id: "l5p", family: "Duramax L5P/L5D", mcu: "TC17xx", entry: "bench", lock: "Bosch password", read: "virtual only" },
  { id: "ps67", family: "Powerstroke 6.7", mcu: "TC17xx", entry: "bench", lock: "Bosch password", read: "virtual only" }
];

const RELEARNS = [
  { family: "GM", items: "Crank relearn, throttle body relearn, transmission adaptive reset." },
  { family: "Ford", items: "KAM reset, misfire monitor neutral profile correction. PATS is an immobilizer relearn, separate from the flash." },
  { family: "Dodge", items: "Adaptive memory clear. A SKIM relearn stays a locksmith or dealer job." },
  { family: "Cummins, Duramax, Power Stroke", items: "Fuel-system prime, DPF regen request, injector trim verify." }
];

function familyById(id) {
  for (let i = 0; i < AMERICAN_FAMILIES.length; i++) {
    if (AMERICAN_FAMILIES[i].id === id) return AMERICAN_FAMILIES[i];
  }
  return null;
}

function americanFamily(v) {
  const engine = (v && v.engine) || "";
  const year = Number(v && v.year) || 0;
  const e38 = { ls2: 1, ls3: 1, ls7: 1, lsa: 1, ls9: 1 };
  const genv = { lt1: 1, lt4: 1, lt2: 1, lt1c7: 1 };
  const dodge = { hemi57: 1, hemi64: 1, hellcat: 1, trx: 1, trackhawk: 1 };
  if (e38[engine]) return familyById("e38");
  if (genv[engine]) return familyById("e92");
  if (engine === "ls53") {
    if (!year) return null;
    return familyById(year < 2014 ? "e38" : "e92");
  }
  if (engine === "coyote12") return familyById("copperhead");
  if (engine === "coyote18") return familyById("mg1");
  if (engine === "coyote") {
    if (!year) return null;
    return familyById(year >= 2018 ? "mg1" : "copperhead");
  }
  if (dodge[engine]) {
    if (!year) return null;
    return familyById(year >= 2021 ? "gpec3" : "gpec2");
  }
  if (engine === "cummins") return familyById("cm2350");
  if (engine === "powerstroke") return familyById("ps67");
  if (engine === "duramax" && year >= 2017) return familyById("l5p");
  return null;
}

function readNote(fam) {
  if (!fam) return "";
  if (fam.read.indexOf("virtual") === 0) {
    return fam.family + " does not give a full read. They identify the calibration in their tool and match a stock file, or they supply the original. We write the tune for that tool.";
  }
  if (fam.read.indexOf("partial") !== -1) {
    return fam.family + " can give a partial bench read in their tool. Anything the tool cannot read comes from the library or from them. We write the tune for that tool.";
  }
  return fam.family + " can give a full bench read in their tool. They save that original twice. We write the tune for that tool.";
}

function renderFamilyMatrix() {
  const rows = AMERICAN_FAMILIES.map((row) => {
    return "<tr><td>" + row.family + "</td><td>" + row.mcu + "</td><td>" + row.entry + "</td><td>" + row.lock + "</td><td>" + row.read + "</td></tr>";
  }).join("");
  return `<div class="matrix-wrap"><table class="matrix">
    <thead><tr><th>Family</th><th>MCU</th><th>Entry</th><th>Lock</th><th>Read</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

function renderAmerican() {
  const relearns = RELEARNS.map((r) => "<li><b>" + r.family + ".</b> " + r.items + "</li>").join("");
  return `<h2>American families</h2>
  <p class="sub">The hard market. The most locked, the most litigated, and the least bench-readable. GM Gen V, Ford MG1, Dodge GPEC2/3, Cummins CM2350/CM2450, Duramax L5P, and Power Stroke 6.7 are password-protected, with anti-tuning flags. <a href="https://www.hptuners.com/" target="_blank" rel="noopener">HP Tuners</a> holds patents here and enforces them. <a href="https://www.efilive.com/" target="_blank" rel="noopener">EFI Live</a>, <a href="https://www.sctflash.com/" target="_blank" rel="noopener">SCT</a>, <a href="https://www.ezlynk.com/" target="_blank" rel="noopener">EZ Lynk</a>, and <a href="https://www.diablosport.com/" target="_blank" rel="noopener">DiabloSport</a> cover the rest. The write stays in the tool they already own.</p>
  <p>Virtual read is mandatory except on the oldest GM and Ford families. The controller will not hand over a full image. They identify the calibration in their tool and match a stock file, or they supply the original. We write the tune for that tool. Only E38/E67 gives a genuine original off the module. Spanish Oak and Copperhead are a partial bench read. Everything else is identify, then fetch. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks.</p>
  ${renderFamilyMatrix()}
  <h2>Stock library</h2>
  <p>The library is the product. A stock file gets in three ways: an OEM file we obtained legitimately, a file the customer supplies that waits on a hash check and a review, or a crowd submission that needs a verification vote. An unverified file is never written. If there is no match, they supply the original. Where their tool can take a partial read, that partial is the check before a write.</p>
  <h2>What stays in the tool</h2>
  <p>Seed, key, and a vendor server unlock stay inside HP Tuners, EFI Live, SCT, EZ Lynk, or DiabloSport. This desk does not compute a key, store a seed, or stand in for that server. Ford PATS is the immobilizer, not the flash gate. A Dodge flash can set a SKIM fault. We warn, we leave the immobilizer alone, and the relearn is a locksmith or dealer job. Cummins, Duramax, and Power Stroke server unlocks stay with the tool.</p>
  <p>Checksums, the CVN a dealer reads, and the anti-tuning flag are the tool's job. If the tool cannot account for a region we changed, the write does not happen. The transmission controller is its own job: GM T43/T87/T93, Ford 6R/10R, Dodge 8HP, and the Allison behind a Cummins. We never write the engine and the transmission in one pass. The harness sequence stays in the licensed tool. This desk does not drive it.</p>
  <h2>After the write</h2>
  <p class="sub">A reflash trips these. They get done in their tool, or at the dealer, at their own risk.</p>
  <ul>${relearns}</ul>`;
}
