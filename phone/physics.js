/* Pure drivetrain math. No DOM. Estimates, not a dynamometer. */

function tireDiameterIn(widthMm, aspect, wheelIn) {
  return wheelIn + (2 * (widthMm * (aspect / 100))) / 25.4;
}

function rpmAtSpeed(mph, gear, finalDrive, diamIn) {
  if (!gear || !diamIn) return 0;
  return (mph * gear * finalDrive * 336.135) / diamIn;
}

function speedAtRpm(rpm, gear, finalDrive, diamIn) {
  if (!gear || !diamIn) return 0;
  return (rpm * diamIn) / (gear * finalDrive * 336.135);
}

function torqueShape(rpmFraction) {
  const x = Math.max(0, rpmFraction);
  if (x < 0.08) return 0.42 * (x / 0.08);
  if (x < 0.30) return 0.42 + ((x - 0.08) / 0.22) * 0.58;
  if (x < 0.68) return 1;
  const t = Math.min(1, (x - 0.68) / 0.32);
  return 1 - t * 0.4;
}

function crankTorqueLbFt(engine, rpm, torqueScale) {
  const x = rpm / engine.redline;
  return engine.tq * torqueScale * torqueShape(x);
}

/** Longitudinal force at the tire contact patch, pounds. Positive is forward. */
function wheelForceLb(opts) {
  const drive = Math.max(0, Math.min(1, opts.throttle == null ? 1 : opts.throttle));
  const rpm = Math.max(opts.rpm, opts.engine.idle);
  const tqWheel = crankTorqueLbFt(opts.engine, rpm, opts.torqueScale) * (1 - opts.loss) * drive;
  const ratio = opts.gear * opts.finalDrive;
  const radiusFt = opts.diam / 2 / 12;
  let force = ratio > 0 ? (tqWheel * ratio) / radiusFt : 0;
  const traction = (opts.tractionG || 0.62) * opts.weight;
  if (force > traction) force = traction;
  const vFps = Math.max(0, opts.speed) * 1.46667;
  const drag = 0.5 * 0.00237 * (opts.cda || 8) * vFps * vFps;
  const brake = Math.max(0, Math.min(1, opts.brake || 0)) * traction * 1.2;
  return force - drag - brake;
}

function injectorLbHr(crankHp, bsfc, cylinders, duty) {
  const d = Math.min(0.95, Math.max(0.5, duty));
  return (crankHp * bsfc) / (cylinders * d);
}

function lbHrToCcMin(lbHr) {
  return lbHr * 10.5;
}

function trapHp(weightLb, trapMph) {
  return weightLb * Math.pow(trapMph / 234, 3);
}

function compressionRatio(dispCc, cylinders, chamberCc, gasketCc, deckCc, domeCc) {
  const swept = dispCc / cylinders;
  const clearance = chamberCc + gasketCc + deckCc - domeCc;
  if (clearance <= 0) return null;
  return (swept + clearance) / clearance;
}

function densityRatio(boostPsi, iatF, naIatF) {
  const abs = 14.696 + boostPsi;
  const tBoostR = iatF + 459.67;
  const tNaR = naIatF + 459.67;
  return (abs / 14.696) * (tNaR / tBoostR);
}

/**
 * Integrate a full-throttle pass.
 * torqueScale multiplies the stock torque curve (mods + fuel).
 * loss is drivetrain loss as a fraction (0.18 = 18%).
 */
function predictPass(opts) {
  const engine = opts.engine;
  const gears = opts.gears;
  const finalDrive = opts.finalDrive;
  const diam = opts.diam;
  const weight = opts.weight;
  const loss = opts.loss;
  const scale = opts.torqueScale;
  const cda = opts.cda || 8;
  const redline = engine.redline;
  const shiftAt = redline * 0.98;
  let speed = 0.3;
  let gear = 1;
  let dist = 0;
  let t = 0;
  let t60 = null;
  let shifted = [];
  const dt = 0.005;

  while (t < 40 && dist < 1400) {
    let rpm = rpmAtSpeed(Math.max(speed, 0.2), gears[gear - 1], finalDrive, diam);
    if (rpm < engine.idle) rpm = engine.idle;
    if (rpm >= shiftAt && gear < gears.length) {
      shifted.push({ gear, t: round1(t), mph: Math.round(speed) });
      gear += 1;
      rpm = rpmAtSpeed(speed, gears[gear - 1], finalDrive, diam);
    }
    const force = Math.max(0, wheelForceLb({
      engine, rpm, speed, gear: gears[gear - 1], finalDrive, diam, weight,
      loss, torqueScale: scale, tractionG: opts.tractionG || 0.62, cda, throttle: 1, brake: 0
    }));
    const a = force / (weight / 32.174);
    speed += (a / 1.46667) * dt;
    if (speed < 0) speed = 0;
    dist += speed * 1.46667 * dt;
    t += dt;
    if (t60 == null && speed >= 60) t60 = t;
    if (dist >= 1320) break;
  }

  return {
    t60: t60 == null ? null : round2(t60),
    et: dist >= 1320 ? round2(t) : null,
    trap: round1(speed),
    gear,
    shifts: shifted
  };
}

function round1(n) { return Math.round(n * 10) / 10; }
function round2(n) { return Math.round(n * 100) / 100; }

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    tireDiameterIn, rpmAtSpeed, speedAtRpm, torqueShape, crankTorqueLbFt, wheelForceLb,
    injectorLbHr, lbHrToCcMin, trapHp, compressionRatio, densityRatio, predictPass
  };
}
