/* American muscle-car drive simulator. Values are SI / SAE units matching Mode 01. */
(function (root) {
  "use strict";

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function noise(amp) { return (Math.random() - 0.5) * 2 * amp; }

  function createSim() {
    var mode = "auto";
    var t = 0;
    var phase = "idle";
    var rpm = 780;
    var speed = 0;
    var throttle = 8;
    var load = 18;
    var map = 32;
    var boost = -69;
    var coolant = 88;
    var iat = 34;
    var oil = 92;
    var timing = 14;
    var maf = 4.2;
    var stft1 = 1.2;
    var ltft1 = 3.4;
    var stft2 = 0.8;
    var ltft2 = 2.9;
    var lambda = 1;
    var voltage = 14.1;
    var baro = 99.4;
    var rail = 380;
    var ambient = 22;
    var gear = 1;

    function cyclePhase(elapsed) {
      var loop = elapsed % 48;
      if (loop < 6) return "idle";
      if (loop < 14) return "launch";
      if (loop < 24) return "cruise";
      if (loop < 36) return "wot";
      if (loop < 42) return "lift";
      return "idle";
    }

    function targets(p) {
      switch (p) {
        case "idle":
          return { rpm: 780, speed: 0, throttle: 7, load: 18, map: 31, timing: 12, gear: 1 };
        case "launch":
          return { rpm: 4200, speed: 48, throttle: 62, load: 72, map: 148, timing: 22, gear: 2 };
        case "cruise":
          return { rpm: 1850, speed: 104, throttle: 18, load: 32, map: 48, timing: 32, gear: 6 };
        case "wot":
          return { rpm: 6400, speed: 168, throttle: 100, load: 96, map: 198, timing: 26, gear: 4 };
        case "lift":
          return { rpm: 2200, speed: 90, throttle: 4, load: 12, map: 22, timing: 8, gear: 5 };
        default: {
          var _never = p;
          return { rpm: 780, speed: 0, throttle: 7, load: 18, map: 31, timing: 12, gear: 1, _never: _never };
        }
      }
    }

    function step(dt) {
      t += dt;
      phase = mode === "auto" ? cyclePhase(t) : mode;
      var tgt = targets(phase);
      var k = 1 - Math.pow(0.08, dt);
      rpm = lerp(rpm, tgt.rpm + noise(phase === "idle" ? 12 : 40), k);
      speed = lerp(speed, tgt.speed + (phase === "idle" ? 0 : noise(0.6)), k * 0.85);
      throttle = lerp(throttle, tgt.throttle + noise(0.4), k);
      load = lerp(load, tgt.load + noise(1.2), k);
      map = lerp(map, tgt.map + noise(1.4), k);
      timing = lerp(timing, tgt.timing + noise(0.4), k);
      gear = tgt.gear;
      coolant = clamp(lerp(coolant, phase === "wot" ? 98 : 90, k * 0.08) + noise(0.04), 70, 112);
      iat = clamp(lerp(iat, phase === "wot" ? 48 : 34, k * 0.12) + noise(0.05), 18, 70);
      oil = clamp(lerp(oil, phase === "wot" ? 112 : 96, k * 0.06) + noise(0.04), 70, 130);
      maf = clamp(map / 101.3 * (rpm / 60) * 0.85 * 5.7 / 2 + noise(0.3), 2, 280);
      var closed = throttle < 20 && rpm < 2500;
      lambda = closed ? 1 + noise(0.008) : (phase === "wot" ? 0.82 + noise(0.01) : 0.98 + noise(0.01));
      stft1 = lerp(stft1, closed ? noise(3) : (phase === "wot" ? -4 + noise(1.5) : noise(2)), k);
      stft2 = lerp(stft2, closed ? noise(3) : (phase === "wot" ? -3.4 + noise(1.5) : noise(2)), k);
      ltft1 = lerp(ltft1, 3.2 + noise(0.2), k * 0.2);
      ltft2 = lerp(ltft2, 2.7 + noise(0.2), k * 0.2);
      voltage = lerp(voltage, rpm > 600 ? 14.15 : 12.5, k * 0.3) + noise(0.02);
      rail = lerp(rail, phase === "wot" ? 520 : 390, k) + noise(2);
      boost = map - baro;
      rpm = clamp(rpm, 600, 7200);
      speed = Math.max(0, speed);
      throttle = clamp(throttle, 0, 100);
      load = clamp(load, 0, 100);
    }

    function snapshot() {
      return {
        rpm: rpm,
        speed: speed,
        map: map,
        boost: boost,
        coolant: coolant,
        iat: iat,
        throttle: throttle,
        timing: timing,
        load: load,
        maf: maf,
        stft1: stft1,
        ltft1: ltft1,
        stft2: stft2,
        ltft2: ltft2,
        lambda: lambda,
        afr: lambda * 14.7,
        voltage: voltage,
        atrv: voltage - 0.05,
        oil: oil,
        baro: baro,
        rail: rail,
        ambient: ambient,
        gear: gear,
        phase: phase
      };
    }

    return {
      setMode: function (next) {
        mode = next || "auto";
        if (mode !== "auto") phase = mode;
      },
      getMode: function () { return mode; },
      getPhase: function () { return phase; },
      step: step,
      snapshot: snapshot
    };
  }

  var api = { createSim: createSim };
  root.BFTSim = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
