/* OBD-II Mode 03/07/0A DTC frames, Mode 01 PID 01 readiness, Mode 09 ASCII. */
(function (root) {
  "use strict";

  var DESCRIPTIONS = {
    P0300: "Random or multiple misfire",
    P0301: "Cylinder 1 misfire",
    P0302: "Cylinder 2 misfire",
    P0303: "Cylinder 3 misfire",
    P0304: "Cylinder 4 misfire",
    P0171: "System too lean, bank 1",
    P0172: "System too rich, bank 1",
    P0174: "System too lean, bank 2",
    P0420: "Catalyst efficiency, bank 1",
    P0430: "Catalyst efficiency, bank 2",
    P0128: "Coolant below thermostat temp",
    P0455: "EVAP leak, large",
    P0456: "EVAP leak, small",
    P0440: "EVAP system fault",
    P0401: "EGR flow insufficient",
    P0299: "Underboost",
    P0234: "Overboost",
    P0101: "MAF range or performance",
    P0118: "Coolant temp sensor high",
    P0135: "O2 heater, bank 1 sensor 1",
    P0335: "Crankshaft position sensor",
    P0507: "Idle higher than commanded",
    P0562: "System voltage low",
    P0700: "Transmission control requests MIL",
    U0100: "Lost communication with ECM",
    C0035: "Left front wheel speed sensor",
    B0001: "Driver frontal stage 1 deployment control"
  };

  function cleanHex(raw) {
    return String(raw || "").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
  }

  function bytesFromHex(hex) {
    var out = [];
    for (var i = 0; i + 1 < hex.length; i += 2) out.push(parseInt(hex.slice(i, i + 2), 16));
    return out;
  }

  function decodeDtc(b0, b1) {
    var letters = ["P", "C", "B", "U"];
    var letter = letters[(b0 >> 6) & 0x03];
    var d1 = (b0 >> 4) & 0x03;
    var rest = ((b0 & 0x0f) << 8) | b1;
    return letter + d1 + rest.toString(16).toUpperCase().padStart(3, "0");
  }

  function describeDtc(code) {
    return DESCRIPTIONS[code] || "No shop write-up for this code. Treat the raw DTC as the finding.";
  }

  function parseDtcs(raw, mode) {
    var hex = cleanHex(raw);
    var sid = (0x40 + mode).toString(16).toUpperCase().padStart(2, "0");
    var i = hex.indexOf(sid);
    if (i < 0) return [];
    var bytes = bytesFromHex(hex.slice(i));
    if (!bytes.length || bytes[0] !== (0x40 + mode)) return [];
    var start = 1;
    if (bytes.length > 2 && (bytes.length - 1) % 2 === 1) start = 2;
    var codes = [];
    for (var p = start; p + 1 < bytes.length; p += 2) {
      if (!bytes[p] && !bytes[p + 1]) continue;
      var code = decodeDtc(bytes[p], bytes[p + 1]);
      codes.push({ code: code, description: describeDtc(code) });
    }
    return codes;
  }

  function monitor(supported, incomplete, name) {
    return { name: name, supported: !!supported, complete: supported ? !incomplete : true };
  }

  function decodeReadiness(raw) {
    var hex = cleanHex(raw);
    var i = hex.indexOf("4101");
    if (i < 0) return null;
    var bytes = bytesFromHex(hex.slice(i));
    if (bytes.length < 6) return null;
    var A = bytes[2];
    var B = bytes[3];
    var C = bytes[4];
    var D = bytes[5];
    var spark = (B & 0x08) === 0;
    var monitors = [
      monitor(B & 0x01, B & 0x10, "Misfire"),
      monitor(B & 0x02, B & 0x20, "Fuel system"),
      monitor(B & 0x04, B & 0x40, "Comprehensive components")
    ];
    if (spark) {
      monitors.push(
        monitor(C & 0x01, D & 0x01, "Catalyst"),
        monitor(C & 0x02, D & 0x02, "Heated catalyst"),
        monitor(C & 0x04, D & 0x04, "EVAP"),
        monitor(C & 0x08, D & 0x08, "Secondary air"),
        monitor(C & 0x10, D & 0x10, "A/C refrigerant"),
        monitor(C & 0x20, D & 0x20, "Oxygen sensor"),
        monitor(C & 0x40, D & 0x40, "Oxygen sensor heater"),
        monitor(C & 0x80, D & 0x80, "EGR")
      );
    } else {
      monitors.push(
        monitor(C & 0x01, D & 0x01, "NMHC catalyst"),
        monitor(C & 0x02, D & 0x02, "NOx aftertreatment"),
        monitor(C & 0x08, D & 0x08, "Boost pressure"),
        monitor(C & 0x20, D & 0x20, "Exhaust gas sensor"),
        monitor(C & 0x40, D & 0x40, "PM filter"),
        monitor(C & 0x80, D & 0x80, "EGR/VVT")
      );
    }
    return {
      mil: (A & 0x80) !== 0,
      count: A & 0x7f,
      spark: spark,
      monitors: monitors
    };
  }

  function asciiFromMode09(raw) {
    var hex = cleanHex(raw);
    var i = hex.indexOf("49");
    if (i < 0) return "";
    var bytes = bytesFromHex(hex.slice(i));
    var chars = [];
    for (var p = 3; p < bytes.length; p += 1) {
      if (bytes[p] >= 32 && bytes[p] < 127) chars.push(String.fromCharCode(bytes[p]));
    }
    return chars.join("").trim();
  }

  function demoReport() {
    return {
      source: "demo",
      vin: "1G1YY22G965109876",
      calid: "BFTDEMO1",
      mil: true,
      stored: [{ code: "P0171", description: describeDtc("P0171") }],
      pending: [{ code: "P0300", description: describeDtc("P0300") }],
      permanent: [{ code: "P0420", description: describeDtc("P0420") }],
      freeze: { dtc: "P0171", rpm: 1840, load: 42, coolant: 91, speed: 48 },
      readiness: decodeReadiness("4101820765E1")
    };
  }

  var api = {
    decodeDtc: decodeDtc,
    describeDtc: describeDtc,
    parseDtcs: parseDtcs,
    decodeReadiness: decodeReadiness,
    asciiFromMode09: asciiFromMode09,
    demoReport: demoReport,
    DESCRIPTIONS: DESCRIPTIONS
  };
  root.BFTObd = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
