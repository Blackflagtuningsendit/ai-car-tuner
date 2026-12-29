/* Guided repair notes built on the public diagnostic code index.
   These are common starting points, not a chassis-specific service manual.
   Emissions equipment stays on the car. */
(function (root) {
  "use strict";

  var GUIDES = {
    P0300: guide("high", "Intermediate", ["OBD scanner", "Spark plug socket", "Coil puller", "Fuel pressure gauge"],
      ["Read freeze frame and misfire counters.", "Check plugs, coils, and injector pulse on the worst cylinders.", "Look for a vacuum leak or low fuel pressure that hits every hole.", "Repair the cause, then clear codes only after the repair."],
      ["Ignition Coil", "Fuel Injectors", "Fuel Pump"]),
    P0301: cylGuide(1), P0302: cylGuide(2), P0303: cylGuide(3), P0304: cylGuide(4),
    P0305: cylGuide(5), P0306: cylGuide(6), P0307: cylGuide(7), P0308: cylGuide(8),
    P0171: guide("med", "Intermediate", ["Scan tool with fuel trims", "Smoke machine or carb cleaner", "MAF cleaner"],
      ["Watch short- and long-term fuel trims at idle and cruise.", "Inspect intake boots, PCV, and the air box after the MAF.", "Clean the MAF with MAF-safe cleaner only.", "Confirm fuel pressure before replacing a pump."],
      ["Air Metering (MAF)", "Mass Air Meter", "Fuel Pump", "Cold Air Intake"]),
    P0174: guide("med", "Intermediate", ["Scan tool with fuel trims", "Smoke machine", "MAF cleaner"],
      ["Repeat the P0171 checks on bank 2.", "A shared intake leak can set both banks.", "Do not replace oxygen sensors until unmetered air is ruled out."],
      ["Air Metering (MAF)", "Mass Air Meter", "Fuel Pump"]),
    P0172: guide("med", "Intermediate", ["Scan tool", "Fuel pressure gauge", "Injector leak-down kit"],
      ["Check for a stuck-open purge valve or a leaking injector.", "Confirm rail pressure is not above spec.", "A biased upstream O2 can also pull trims rich."],
      ["Fuel Injectors", "Fuel Pump", "Fuel Injection System"]),
    P0420: guide("med", "Intermediate", ["Scan tool with O2 graphs", "Exhaust leak check"],
      ["Fix any misfire or fuel-trim fault first. A hot brick can look tired after a miss.", "Inspect for exhaust leaks ahead of the downstream sensor.", "The catalyst stays on the car. This is a repair, not a delete."],
      ["Exhaust", "Oxygen sensor related exhaust parts"]),
    P0430: guide("med", "Intermediate", ["Scan tool with O2 graphs", "Exhaust leak check"],
      ["Same path as P0420 on bank 2.", "Keep the catalyst in place."],
      ["Exhaust"]),
    P0128: guide("low", "Beginner", ["Scan tool", "Coolant thermometer or IR gun"],
      ["Confirm the engine actually stays cold on a drive.", "A thermostat stuck open is the usual cause.", "Replace a failed coolant temp sensor only after the thermostat checks out."],
      ["Cooling"]),
    P0455: guide("low", "Beginner", ["Scan tool", "Smoke machine if available"],
      ["Tighten or replace the gas cap and seal.", "Inspect the filler neck and EVAP hoses.", "A purge or vent valve that sticks open can also fail a large-leak test."],
      []),
    P0456: guide("low", "Beginner", ["Scan tool"],
      ["Start with the cap and cap seal.", "Then smoke-test the vapor lines."],
      []),
    P0101: guide("med", "Beginner", ["MAF cleaner", "Scan tool"],
      ["Inspect the air box and intake tube for leaks or an over-oiled filter.", "Clean the MAF. Do not touch the sensing wires.", "Confirm the reading against a known-good load value."],
      ["Air Metering (MAF)", "Mass Air Meter", "Cold Air Intake"]),
    P0087: guide("high", "Advanced", ["Fuel pressure gauge", "Scan tool"],
      ["Confirm commanded vs actual rail pressure.", "Check the filter, pump current, and leaking injectors.", "On diesels, check the lift pump before condemning the high-pressure pump."],
      ["Fuel Pump", "Fuel Pump / System", "Fuel Injectors"]),
    P0562: guide("med", "Beginner", ["Multimeter", "Battery load tester"],
      ["Load-test the battery.", "Check belt, alternator output, and grounds.", "Low voltage sets a pile of other codes. Fix charging first."],
      ["Belt System Upgrade"]),
    P0507: guide("low", "Beginner", ["Scan tool", "Throttle-body cleaner"],
      ["Look for a vacuum leak or stuck PCV.", "Clean a dirty throttle body and perform the idle relearn the factory procedure calls for."],
      ["Intake Manifold / Throttle Body", "Throttle Body"]),
    P2463: guide("high", "Intermediate", ["Scan tool"],
      ["Complete a highway drive so a regen can finish if the truck asks for it.", "Do not remove or gut the particulate filter."],
      []),
    P2002: guide("high", "Advanced", ["Scan tool"],
      ["This is a filter or sensor repair. The DPF stays on the truck."],
      []),
    P20EE: guide("med", "Intermediate", ["Scan tool", "DEF tester if available"],
      ["Check DEF level and quality first.", "Then NOx sensors and the doser. The SCR system stays on the truck."],
      []),
    P0420_NOTE: null
  };

  function guide(severity, difficulty, tools, steps, categories) {
    return { severity: severity, difficulty: difficulty, tools: tools, steps: steps, categories: categories };
  }

  function cylGuide(n) {
    return guide("high", "Intermediate", ["OBD scanner", "Spark plug socket", "Coil pack"],
      [
        "Confirm the misfire is on cylinder " + n + " with Mode 06 or misfire counters.",
        "Swap the coil with a known-good cylinder and see if the miss follows.",
        "Inspect the plug and injector on that hole.",
        "If the miss stays after ignition and fuel, check compression."
      ],
      ["Ignition Coil", "Fuel Injectors"]);
  }

  function fallback(code, title, causes) {
    return {
      code: code,
      title: title || "No write-up for that code",
      severity: "med",
      difficulty: "Varies",
      tools: ["Scan tool", "Factory service information"],
      steps: [
        "Confirm the chassis-specific definition before buying parts.",
        "Read freeze frame, related codes, and a wiring diagram.",
        "Repair the cause. Do not clear the code as the first step."
      ],
      causes: causes || ["Confirm the factory definition for this chassis."],
      categories: []
    };
  }

  function lookup(codeRow) {
    if (!codeRow) return fallback("", "Unknown code", []);
    var extra = GUIDES[codeRow[0]] || {};
    return {
      code: codeRow[0],
      title: codeRow[1],
      severity: extra.severity || codeRow[2],
      summary: codeRow[3],
      causes: codeRow[4] || [],
      difficulty: extra.difficulty || (codeRow[2] === "high" ? "Advanced" : codeRow[2] === "low" ? "Beginner" : "Intermediate"),
      tools: extra.tools || ["Scan tool", "Basic hand tools"],
      steps: extra.steps || [
        "Confirm the code and freeze frame.",
        "Inspect the listed causes in order, cheapest first.",
        "Repair, then verify the monitor completes."
      ],
      categories: extra.categories || []
    };
  }

  root.BFTRepair = { lookup: lookup, fallback: fallback };
})(typeof window !== "undefined" ? window : globalThis);
