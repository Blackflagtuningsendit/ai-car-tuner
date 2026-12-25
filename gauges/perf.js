/* Performance timers and estimated wheel horsepower / torque from speed, RPM, MAF, and load. */
(function (root) {
  "use strict";

  var FT_PER_MILE = 5280;
  var SIXTY_FT = 60;
  var EIGHTH_FT = FT_PER_MILE / 8;
  var QUARTER_FT = FT_PER_MILE / 4;
  var G = 32.174;

  function mphToFps(mph) { return mph * 1.4666667; }

  function createTimer(weightLb) {
    var weight = Number(weightLb) > 0 ? Number(weightLb) : 3800;
    var running = false;
    var t0 = 0;
    var lastT = 0;
    var lastMph = 0;
    var distFt = 0;
    var peakHp = 0;
    var peakTq = 0;
    var marks = emptyMarks();

    function emptyMarks() {
      return {
        t60ft: null,
        t60: null,
        t100: null,
        eighthEt: null,
        eighthTrap: null,
        quarterEt: null,
        quarterTrap: null
      };
    }

    function reset() {
      running = false;
      t0 = 0;
      lastT = 0;
      lastMph = 0;
      distFt = 0;
      peakHp = 0;
      peakTq = 0;
      marks = emptyMarks();
    }

    function setWeight(lb) {
      weight = Number(lb) > 0 ? Number(lb) : weight;
    }

    function estimate(sample, dt) {
      var mph = Number(sample.speedMph) || 0;
      var rpm = Number(sample.rpm) || 0;
      var maf = Number(sample.mafGps);
      var load = Number(sample.loadPct);
      var accel = dt > 0 ? (mphToFps(mph) - mphToFps(lastMph)) / dt : 0;
      var force = (weight / G) * Math.max(0, accel);
      var accelHp = mph > 3 ? (force * mphToFps(mph)) / 550 : 0;
      var mafHp = Number.isFinite(maf) ? maf * 1.12 : 0;
      var loadHp = Number.isFinite(load) ? (load / 100) * Math.max(mafHp, accelHp, 80) : 0;
      var hp = Math.max(accelHp, mafHp * 0.55 + loadHp * 0.2);
      if (hp < 0) hp = 0;
      var tq = rpm > 800 ? (hp * 5252) / rpm : 0;
      if (hp > peakHp) peakHp = hp;
      if (tq > peakTq) peakTq = tq;
      return { hp: hp, tq: tq, peakHp: peakHp, peakTq: peakTq, accelG: accel / G };
    }

    function mark(elapsed, mph) {
      if (marks.t60ft == null && distFt >= SIXTY_FT) marks.t60ft = elapsed;
      if (marks.t60 == null && mph >= 60) marks.t60 = elapsed;
      if (marks.t100 == null && mph >= 100) marks.t100 = elapsed;
      if (marks.eighthEt == null && distFt >= EIGHTH_FT) {
        marks.eighthEt = elapsed;
        marks.eighthTrap = mph;
      }
      if (marks.quarterEt == null && distFt >= QUARTER_FT) {
        marks.quarterEt = elapsed;
        marks.quarterTrap = mph;
        running = false;
      }
    }

    function start(now) {
      reset();
      running = true;
      t0 = now;
      lastT = now;
    }

    function sample(sample, now) {
      var mph = Number(sample.speedMph) || 0;
      if (!running) {
        lastMph = mph;
        lastT = now;
        return snapshot(estimate(sample, 0.016));
      }
      var dt = Math.max(0.001, now - lastT);
      distFt += mphToFps((mph + lastMph) / 2) * dt;
      var elapsed = now - t0;
      mark(elapsed, mph);
      var est = estimate(sample, dt);
      lastMph = mph;
      lastT = now;
      return snapshot(est, elapsed);
    }

    function snapshot(est, elapsed) {
      return {
        running: running,
        weight: weight,
        elapsed: elapsed || 0,
        distFt: distFt,
        marks: Object.assign({}, marks),
        hp: est.hp,
        tq: est.tq,
        peakHp: est.peakHp,
        peakTq: est.peakTq,
        accelG: est.accelG
      };
    }

    return {
      start: start,
      reset: reset,
      sample: sample,
      setWeight: setWeight,
      snapshot: function () { return snapshot({ hp: 0, tq: 0, peakHp: peakHp, peakTq: peakTq, accelG: 0 }); }
    };
  }

  function simulatePass(weightLb) {
    var timer = createTimer(weightLb);
    var t = 0;
    timer.start(0);
    var last = timer.snapshot();
    while (t < 16 && last.marks.quarterEt == null) {
      t += 0.05;
      var mph = Math.min(132, t * 11.2);
      last = timer.sample({ speedMph: mph, rpm: 1800 + mph * 38, mafGps: 40 + mph * 1.4, loadPct: 92 }, t);
    }
    return last;
  }

  var api = { createTimer: createTimer, simulatePass: simulatePass, SIXTY_FT: SIXTY_FT, EIGHTH_FT: EIGHTH_FT, QUARTER_FT: QUARTER_FT };
  root.BFTPerf = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
