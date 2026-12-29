const CODES = [
  ["P0300", "Random or multiple misfire", "high", "The ECM saw misfires on more than one cylinder, or it could not pin the cylinder.", ["Worn plugs or coils", "Low fuel pressure", "Vacuum leak", "Low compression"]],
  ["P0301", "Cylinder 1 misfire", "high", "Combustion in cylinder 1 is failing often enough to set a code.", ["Plug, coil, or injector on that cylinder", "Low compression in that hole"]],
  ["P0302", "Cylinder 2 misfire", "high", "Same pattern as a single-cylinder misfire, on cylinder 2.", ["Swap the coil with another cylinder and see if the misfire moves"]],
  ["P0303", "Cylinder 3 misfire", "high", "Single-cylinder misfire on cylinder 3.", ["Coil, plug, injector, or compression"]],
  ["P0304", "Cylinder 4 misfire", "high", "Single-cylinder misfire on cylinder 4.", ["Coil, plug, injector, or compression"]],
  ["P0305", "Cylinder 5 misfire", "high", "Single-cylinder misfire on cylinder 5.", ["Coil, plug, injector, or compression"]],
  ["P0306", "Cylinder 6 misfire", "high", "Single-cylinder misfire on cylinder 6.", ["Coil, plug, injector, or compression"]],
  ["P0307", "Cylinder 7 misfire", "high", "Single-cylinder misfire on cylinder 7.", ["Coil, plug, injector, or compression"]],
  ["P0308", "Cylinder 8 misfire", "high", "Single-cylinder misfire on cylinder 8.", ["Coil, plug, injector, or compression"]],
  ["P0316", "Misfire at start", "med", "Misfires piled up in the first seconds after cranking.", ["Leaking injector", "Weak fuel pressure at key-on", "Fouled plug"]],
  ["P0171", "System too lean, bank 1", "med", "Bank 1 is adding fuel and still reading lean.", ["Unmetered air", "Weak fuel pump", "Dirty MAF", "Exhaust leak ahead of the upstream O2"]],
  ["P0174", "System too lean, bank 2", "med", "Bank 2 fuel trims are pegged positive.", ["Same list as P0171, on the other bank"]],
  ["P0172", "System too rich, bank 1", "med", "Bank 1 trims are pulling fuel.", ["Leaking injector", "Stuck purge valve", "High fuel pressure", "A biased O2 sensor"]],
  ["P0420", "Catalyst efficiency, bank 1", "med", "The downstream O2 is switching too much like the upstream one.", ["Tired catalyst", "Exhaust leak", "A misfire that overheated the brick"]],
  ["P0430", "Catalyst efficiency, bank 2", "med", "Bank 2 catalyst is no longer storing oxygen well.", ["Catalyst, exhaust leak, or a chronic misfire"]],
  ["P0128", "Coolant below thermostat temp", "low", "The engine is not reaching operating temperature in time.", ["Thermostat stuck open", "Wrong thermostat", "Coolant temp sensor"]],
  ["P0455", "EVAP leak, large", "low", "The tank vapor system cannot hold pressure.", ["Gas cap", "Purge or vent valve", "Cracked hose or filler neck"]],
  ["P0456", "EVAP leak, small", "low", "A small vapor leak. Often the cap or a dry seal.", ["Cap and cap seal", "Purge valve", "Smoke-test the system"]],
  ["P0457", "EVAP leak, cap loose", "low", "The ECM thinks the filler cap is off.", ["Tighten the cap until it clicks", "Replace a chewed seal"]],
  ["P0440", "EVAP system fault", "low", "A general evaporative-system fault.", ["Cap, purge solenoid, vent solenoid, hoses"]],
  ["P0446", "EVAP vent control", "low", "The vent valve circuit or position is wrong.", ["Vent solenoid", "Wiring at the canister", "Water in the vent"]],
  ["P0401", "EGR flow insufficient", "med", "Commanded EGR is not showing up as a change in airflow.", ["Carboned EGR passages", "Bad DPFE or EGR valve"]],
  ["P0402", "EGR flow excessive", "med", "EGR is flowing when it should be shut.", ["EGR valve not seating"]],
  ["P0299", "Underboost", "high", "Boost came in below the commanded target.", ["Boost leak", "Wastegate", "Stuck VGT vanes", "Exhaust leak before the turbo"]],
  ["P0234", "Overboost", "high", "Boost went past the limit.", ["Wastegate stuck shut", "Boost control solenoid", "A tune asking for more than the gate can vent"]],
  ["P2263", "Turbo boost performance", "high", "Turbo failed a performance check. Common on diesels.", ["Boots and clamps", "VGT solenoid", "Soaked air filter", "Aftertreatment restriction"]],
  ["P0101", "MAF range or performance", "med", "Mass-air readings do not match the speed-density estimate.", ["Dirty MAF", "Torn intake boot", "A filter oiled onto the sensor"]],
  ["P0106", "MAP range or performance", "med", "Manifold pressure does not match expected load.", ["MAP sensor", "Boost leak", "Plugged vacuum line"]],
  ["P0113", "IAT sensor high", "low", "Intake temp sensor reads open or very hot.", ["Unplugged sensor", "Broken wire"]],
  ["P0118", "Coolant temp sensor high", "med", "ECT reads open or implausibly hot.", ["Sensor", "Wiring", "A real overheat if the gauge agrees"]],
  ["P0122", "Throttle position low", "med", "TPS voltage is below the floor.", ["Throttle body", "5V reference", "Connector"]],
  ["P0121", "Throttle position range", "med", "TPS does not track the pedal the way the ECM expects.", ["Dirty throttle body", "Failed TPS"]],
  ["P0135", "O2 heater, bank 1 sensor 1", "low", "The upstream oxygen-sensor heater circuit is open or slow.", ["Heater fuse", "Sensor", "Wiring"]],
  ["P2187", "Idle too lean, bank 1", "med", "At idle the trims cannot keep up.", ["Vacuum leak", "PCV", "Dirty throttle body"]],
  ["P2096", "Post-catalyst lean, bank 1", "med", "Downstream mixture looks lean.", ["Exhaust leak", "Lean condition the upstream sensor is missing"]],
  ["P0016", "Crank and cam correlation", "high", "Cam and crank signals do not agree.", ["Timing chain stretch", "Reluctor", "Cam or crank sensor"]],
  ["P0335", "Crankshaft position sensor", "high", "No reliable crank signal.", ["Sensor", "Air gap", "Broken tone ring"]],
  ["P0340", "Camshaft position sensor", "high", "No reliable cam signal.", ["Sensor", "Oil in the connector", "Wiring"]],
  ["P0351", "Ignition coil A primary", "med", "The driver for coil A is open or shorted.", ["Coil", "Connector", "Wiring to the ECM"]],
  ["P0507", "Idle higher than commanded", "low", "Idle is hanging up.", ["Vacuum leak", "Dirty throttle body", "Stuck PCV"]],
  ["P0087", "Fuel rail pressure low", "high", "Rail pressure fell below the command.", ["Pump", "Filter", "A leaking injector", "On diesels, a weak lift pump"]],
  ["P0521", "Oil pressure sensor range", "high", "Oil pressure reading is implausible.", ["Confirm with a mechanical gauge before assuming the sensor"]],
  ["P0562", "System voltage low", "med", "Battery or charging voltage sagged.", ["Battery", "Alternator", "Grounds", "A belt"]],
  ["P0700", "Transmission control requests MIL", "med", "The transmission module asked the ECM to turn the light on. There is a trans code behind this.", ["Scan the transmission module, not just the ECM"]],
  ["P0741", "Torque converter clutch stuck off", "med", "The converter is not locking.", ["Fluid level and condition", "TCC solenoid", "Valve body"]],
  ["P2463", "DPF soot accumulation", "high", "The diesel particulate filter is loaded.", ["Complete a highway drive so a regen can finish", "Do not remove the filter"]],
  ["P2002", "DPF efficiency", "high", "The filter is not catching soot the way it should.", ["A cracked filter or a sensor problem. This is a repair, not a tune."]],
  ["P20EE", "SCR NOx efficiency", "med", "The DEF system is not cutting NOx enough.", ["DEF quality", "DEF level", "NOx sensors", "A clogged doser"]],
  ["U0100", "Lost communication with ECM", "high", "A module could not talk to the engine controller.", ["Low voltage", "A shared ground", "CAN wiring"]],
  ["P0606", "ECM processor fault", "high", "The controller failed an internal check.", ["Voltage and grounds first", "Then a controller diagnosis"]]
];

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function matches(row, query) {
  if (!query) return true;
  const hay = (row[0] + " " + row[1] + " " + row[3] + " " + row[4].join(" ")).toUpperCase();
  return hay.includes(query);
}

function render(query) {
  const q = query.trim().toUpperCase();
  const list = CODES.filter((row) => matches(row, q));
  const exact = CODES.find((row) => row[0] === q);
  const detail = document.getElementById("code-detail");
  const box = document.getElementById("code-list");
  if (q && exact) {
    detail.innerHTML = `<article class="card"><p class="eyebrow">${esc(exact[2])}</p><h2>${esc(exact[0])}</h2><p><b>${esc(exact[1])}</b></p><p>${esc(exact[3])}</p><ul>${exact[4].map((item) => `<li>${esc(item)}</li>`).join("")}</ul></article>`;
  } else if (q && !list.length) {
    detail.innerHTML = `<article class="card"><h2>${esc(q)}</h2><p>No write-up for that code. Confirm the chassis-specific definition before you buy parts.</p></article>`;
  } else {
    detail.innerHTML = "";
  }
  box.innerHTML = `<table class="matrix"><thead><tr><th>Code</th><th>What it means</th></tr></thead><tbody>${
    list.map((row) => `<tr><td><a href="diagnostics.html?q=${encodeURIComponent(row[0])}">${esc(row[0])}</a></td><td>${esc(row[1])}</td></tr>`).join("")
  }</tbody></table>`;
}

window.BFT_CODES = CODES;

const input = document.getElementById("code-q");
const form = document.getElementById("code-form");
if (input && form) {
  const params = new URLSearchParams(location.search);
  input.value = params.get("q") || "";
  render(input.value);
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const q = input.value.trim();
    const next = q ? `diagnostics.html?q=${encodeURIComponent(q)}` : "diagnostics.html";
    history.replaceState(null, "", next);
    render(q);
  });
}
