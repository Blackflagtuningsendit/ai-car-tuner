/* Sport compacts. A separate line from American unlocks.
   v1 reads over the plug and archives the original.
   v2 is a bench quote on the tool they already own.
   This file does not compute a seed, patch a checksum, or drive a harness. */
const COMPACT_TOOLS = {
  cobb: { name: "COBB", url: "https://www.cobbtuning.com/" },
  ecutek: { name: "EcuTek", url: "https://www.ecutek.com/" },
  hondata: { name: "Hondata", url: "https://www.hondata.com/" },
  ktuner: { name: "KTuner", url: "https://www.ktuner.com/" },
  uni: { name: "Unitronic", url: "https://www.getunitronic.com/" },
  uprev: { name: "UpRev", url: "https://www.uprev.com/" },
  hpt: { name: "HP Tuners", url: "https://www.hptuners.com/" },
  diablo: { name: "DiabloSport", url: "https://www.diablosport.com/" },
  mhd: { name: "MHD", url: "https://www.mhdtuning.com/" },
  bm3: { name: "Bootmod3", url: "https://www.bootmod3.com/" }
};

const COMPACT_FAMILIES = [
  {
    id: "ej",
    line: "v1",
    family: "Subaru EJ (02–14 WRX/STI, Legacy GT, FXT)",
    mcu: "Denso 16/32-bit",
    entry: "K-line, then CAN 08+",
    lock: "seed/key, known",
    read: "OBD full read on most, BDM on locked",
    tools: ["cobb", "ecutek"],
    engines: { ej257: 1 }
  },
  {
    id: "fa",
    line: "v2",
    family: "Subaru FA20DIT/FA24 (15+ WRX, 13+ 86/BRZ)",
    mcu: "Denso/Hitachi",
    entry: "bench boot pin",
    lock: "locked bootloader",
    read: "bench only",
    tools: ["cobb", "ecutek"],
    engines: { fa20: 1, fa24: 1, fa20na: 1 }
  },
  {
    id: "evo8",
    line: "v1",
    family: "Mitsubishi 4G63 (Evo VIII/IX)",
    mcu: "Mitsubishi",
    entry: "K-line",
    lock: "seed/key",
    read: "OBD full read",
    tools: ["ecutek"],
    engines: { "4g63": 1 }
  },
  {
    id: "evox",
    line: "v2",
    family: "Mitsubishi 4B11T (Evo X)",
    mcu: "M32R",
    entry: "boot pin, CAN",
    lock: "locked",
    read: "bench only",
    tools: ["ecutek"],
    engines: { "4b11": 1 }
  },
  {
    id: "honk",
    line: "v1",
    family: "Honda K20/K24 (02–15 Si, RSX, S2K)",
    mcu: "Keihin",
    entry: "K-line",
    lock: "seed/key, trivial",
    read: "OBD full read",
    tools: ["hondata", "ktuner"],
    engines: { k20: 1, k24: 1, f20c: 1 },
    warn: "The Honda immobilizer is separate from the ECU. A swap needs key registration or the car will not start. We do not register keys."
  },
  {
    id: "honnew",
    line: "v2",
    family: "Honda L15B7/K20C (16+ Si, CTR, Accord 2.0T)",
    mcu: "Keihin",
    entry: "bench boot",
    lock: "locked",
    read: "bench only",
    tools: ["hondata", "ktuner"],
    engines: { k20c1: 1 },
    warn: "The Honda immobilizer is separate from the ECU. A swap needs key registration or the car will not start. We do not register keys."
  },
  {
    id: "vag",
    line: "v2",
    family: "VW/Audi EA113/EA888 (GTI, GLI, R, A3, TT)",
    mcu: "Bosch ME7.5/ME9/MED17",
    entry: "bench boot mode",
    lock: "boot + SFD on MQB",
    read: "bench only",
    tools: ["cobb", "uni"],
    engines: { ea888: 1, ea888gti: 1, ea888r: 1, ea855: 1, tfsi25: 1, tfsi30: 1, tfsi40: 1, fsi42: 1, fsi52: 1 },
    warn: "MQB needs the tool's online SFD token before the job starts. A used ECU with component protection is a dealer job. We do not turn component protection off, and we do not cache a token."
  },
  {
    id: "focus",
    line: "v2",
    family: "Ford Focus ST/RS, Fiesta ST",
    mcu: "Bosch MED17/MG1",
    entry: "boot pin",
    lock: "locked",
    read: "bench only",
    tools: ["cobb"],
    engines: { focusrs: 1, focusst: 1, fiestast: 1 }
  },
  {
    id: "mzr",
    line: "v2",
    family: "Mazdaspeed 3/6 (MZR 2.3T)",
    mcu: "Bosch/Denso",
    entry: "bench",
    lock: "locked",
    read: "bench only",
    tools: ["cobb", "ecutek"],
    engines: {}
  },
  {
    id: "vq",
    line: "v1",
    family: "Nissan VQ35/VQ37 (350Z/370Z, G35/37)",
    mcu: "Hitachi",
    entry: "CAN",
    lock: "seed/key",
    read: "OBD read",
    tools: ["ecutek", "uprev"],
    engines: { vq35: 1, vq37: 1 },
    warn: "Nissan NATS is separate, and a 370Z also involves the body module. We do not program the immobilizer."
  },
  {
    id: "cobalt",
    line: "v2",
    family: "Cobalt SS LNF, SRT-4",
    mcu: "Bosch E69/NGC",
    entry: "boot",
    lock: "locked",
    read: "bench only",
    tools: ["hpt", "diablo"],
    engines: {}
  }
];

const COMPACT_RELEARNS = [
  { family: "Subaru", items: "Idle relearn, TGV/AVCS check, knock learn reset." },
  { family: "Honda", items: "Idle learn, CKP pattern learn, immobilizer verify. Verification only. We do not register a key." },
  { family: "VW/Audi", items: "Throttle adaptation, DSG basic settings, component-protection verify. The DSG is its own job." },
  { family: "Nissan", items: "Idle air volume learn, NATS verify. We do not program NATS." }
];

function compactEsc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function compactTool(id) {
  return COMPACT_TOOLS[id];
}

function compactFamily(v) {
  const engine = (v && v.engine) || "";
  for (let i = 0; i < COMPACT_FAMILIES.length; i++) {
    if (COMPACT_FAMILIES[i].engines[engine]) return COMPACT_FAMILIES[i];
  }
  return null;
}

function compactReadNote(fam) {
  if (!fam) return "";
  if (fam.line === "v1") {
    return fam.family + " is on the OBD line. They read the original in their tool and archive it. The library is only a recovery copy if that read fails. We write the tune for that tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks.";
  }
  return fam.family + " is bench only. They unlock and read it on their tool. The library is recovery, not the way anyone sources the original. We write the tune for that tool once it will take a file. Black Flag Tuning does not perform unlocks.";
}

function compactSteps(fam) {
  if (fam && fam.line === "v1") {
    return [
      "They already own the tool named on this card.",
      "The customer unlocks the controller in that tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk.",
      "They read the original over the plug and archive two copies before anything is edited.",
      "We write the tune for that software."
    ];
  }
  return [
    "The customer unlocks the controller in their own tool or through that tool's own bench service. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk.",
    "They read it on their bench tool. A partial or missing read falls back to an archived original, or they supply one.",
    "When the tool will take a file, we write the tune for it.",
    "Locked families stay off the OBD line."
  ];
}

function renderCompactMatrix() {
  const rows = COMPACT_FAMILIES.map((row) => {
    return "<tr><td>" + row.family + "</td><td>" + row.mcu + "</td><td>" + row.entry + "</td><td>" + row.lock + "</td><td>" + row.read + "</td><td>" + (row.line === "v1" ? "OBD line" : "Bench line") + "</td></tr>";
  }).join("");
  return `<div class="matrix-wrap"><table class="matrix">
    <thead><tr><th>Family</th><th>MCU</th><th>Entry</th><th>Lock</th><th>Read</th><th>Line</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

function renderCompactPage(v) {
  const fam = compactFamily(v);
  const name = compactEsc(v && v.name);
  let card;
  if (!fam) {
    card = `<div class="card"><h2>Not on this line</h2>
    <p>${name} is not one of these families. American trucks stay on Unlocks. The matrix below is the whole compact line.</p></div>`;
  } else {
    const tools = fam.tools.map((id) => {
      const t = compactTool(id);
      return `<a href="${t.url}" target="_blank" rel="noopener">${compactEsc(t.name)}</a>`;
    }).join(" or ");
    const steps = compactSteps(fam).map((s) => "<li>" + compactEsc(s) + "</li>").join("");
    const warn = fam.warn ? `<p>${compactEsc(fam.warn)}</p>` : "";
    const title = fam.line === "v1" ? "OBD line" : "Bench line";
    card = `<div class="card"><h2>${title}</h2>
    <p><b>${compactEsc(fam.family)}</b></p>
    <p>${compactEsc(compactReadNote(fam))}</p>
    <p><b>Tool.</b> ${tools}</p>
    ${warn}
    <ol>${steps}</ol>
    <button class="primary" type="button" data-act="emailCompact">Email this compact</button></div>`;
  }
  const relearns = COMPACT_RELEARNS.map((r) => "<li><b>" + r.family + ".</b> " + r.items + "</li>").join("");
  return `<h1>Sport compacts</h1>
  <p class="sub">For ${name}. Sport compact tuning is a separate service from American truck tuning. We write the calibration for the tool the customer already owns. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk. This desk does not flash. <a href="../UNLOCKING.md">Customer unlock notes</a>.</p>
  <p>v1 is the open orphans: Subaru EJ, Evo VIII/IX, Honda K20/K24, and Nissan VQ. They read in their tool. No harness from us. v2 is everything locked from about 2013 on. They unlock it themselves on the tool they already own. This desk has no bench rig. It does not ship a seed, a checksum, or a boot-pin sequence, so locked families stay out of v1.</p>
  ${card}
  <h2>Family matrix</h2>
  <p class="sub">Open and bench-readable where the row says OBD. Bench only where it says so. Cobb and EcuTek hold Subaru, Mazda, and Nissan. Hondata and KTuner hold Honda. <a href="https://www.mhdtuning.com/" target="_blank" rel="noopener">MHD</a> and <a href="https://www.bootmod3.com/" target="_blank" rel="noopener">Bootmod3</a> hold the German turbo cars. We do not out-feature them. We write in the tool they already own, and we take the families those tools price out.</p>
  ${renderCompactMatrix()}
  <h2>What inverts</h2>
  <p>Read is the default, not a fallback. Every job that can read, reads first and archives two copies. The library is recovery. It matters when a bench-only family gives a partial read or none.</p>
  <p>Seed, key, checksum, CVN, and the flash counter stay in that tool. Several of these algorithms are public. We still do not ship them here, and we do not keep a server key. Bosch MED17 and some Denso units count each write. Their tool preserves the counter or increments it. If the tool has no handler for a region we changed, the write does not happen.</p>
  <p>An MQB car needs the tool's online SFD token before anyone starts. If that token is not in hand, the job waits. Early K-line reads are slow. Their tool shows the progress. The DSG or TCU is its own job and is never written in the same pass as the engine. The harness, the boot pin, and the bus timing stay in the licensed tool. This desk does not drive them.</p>
  <h2>After the write</h2>
  <p class="sub">A reflash trips these. They get done in their tool, or at the dealer, at their own risk.</p>
  <ul>${relearns}</ul>
  <p class="muted">We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. Disclaimer: The customer performs the unlock at their own risk. An incorrect unlock or an incorrect file can damage a controller or an engine.</p>`;
}

function compactEmailBody(v) {
  const fam = compactFamily(v);
  const lines = [
    "Line: Sport compacts",
    "Vehicle: " + ((v && v.name) || ""),
    "Year: " + ((v && v.year) || ""),
    "Engine: " + ((v && v.engine) || "")
  ];
  if (!fam) {
    lines.push("Family: not on the compact line");
  } else {
    const tools = fam.tools.map((id) => {
      const t = compactTool(id);
      return t.name + " " + t.url;
    }).join(", ");
    lines.push("Product: " + (fam.line === "v1" ? "OBD line" : "Bench line"));
    lines.push("Family: " + fam.family);
    lines.push("Read: " + fam.read);
    lines.push("Tool: " + tools);
    lines.push(compactReadNote(fam));
    if (fam.warn) lines.push(fam.warn);
  }
  lines.push("We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. The unlock notes are for research only, and using them is at the customer's own risk.", "", "VIN:");
  return lines.join("\n");
}
