(function () {
  "use strict";

  var STORE = "bf_brake_runs_v1";
  var sensors = BFTSensors.createSensors();
  var armed = false;
  var running = false;
  var t0 = 0;
  var lastT = 0;
  var lastMph = 0;
  var distFt = 0;
  var peakG = 0;
  var demoTimer = 0;
  var lastRun = null;
  var paid = false;

  function $(id) { return document.getElementById(id); }
  function startMph() { return Math.max(20, Number($("start-mph").value) || 60); }

  function loadHist() {
    try { return JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { return []; }
  }
  function saveHist(rows) { localStorage.setItem(STORE, JSON.stringify(rows.slice(0, 20))); }
  function paintHist() {
    var rows = loadHist();
    $("hist").innerHTML = rows.length ? rows.map(function (r) {
      return "<tr><td>" + r.when + "</td><td>" + r.from + "</td><td>" + r.time.toFixed(2) + "s</td><td>" + Math.round(r.feet) + "</td><td>" + r.peakG.toFixed(2) + "</td></tr>";
    }).join("") : "<tr><td colspan='5'>No saved stops yet.</td></tr>";
  }

  function reset() {
    armed = false;
    running = false;
    t0 = 0;
    lastT = 0;
    lastMph = 0;
    distFt = 0;
    peakG = 0;
    lastRun = null;
    clearInterval(demoTimer);
    $("mph").textContent = "0";
    $("etime").textContent = "—";
    $("dist").textContent = "—";
    $("bg").textContent = "—";
    $("status").textContent = "Get to the start speed, arm, then brake hard in a straight line.";
  }

  function onSample(mph, longG, now) {
    $("mph").textContent = String(Math.round(mph));
    if (!armed) return;
    var target = startMph();
    if (!running) {
      var braking = mph <= target - 1 || (longG != null && longG <= -0.28);
      if (mph >= target - 2) $("status").textContent = "At speed. Brake now.";
      if (!braking) return;
      running = true;
      t0 = now;
      lastT = now;
      lastMph = mph;
      $("status").textContent = "Stopping.";
    }
    var dt = Math.max(0, now - lastT);
    distFt += ((lastMph + mph) / 2) * 1.4666667 * dt;
    lastT = now;
    lastMph = mph;
    if (longG != null && -longG > peakG) peakG = -longG;
    var elapsed = now - t0;
    $("etime").textContent = elapsed.toFixed(2) + "s";
    $("dist").textContent = Math.round(distFt) + " ft";
    $("bg").textContent = peakG.toFixed(2) + " g";
    if (mph <= 1.2) {
      lastRun = { from: target, time: elapsed, feet: distFt, peakG: peakG, mode: $("demo").checked ? "demo" : "gps" };
      armed = false;
      running = false;
      $("status").textContent = "Stopped. Save the run if you want it in history.";
    }
  }

  function startDemo() {
    var start = performance.now() / 1000;
    var from = startMph();
    armed = true;
    running = false;
    $("mph").textContent = String(from);
    $("status").textContent = "Demo stop from " + from + " mph.";
    demoTimer = setInterval(function () {
      var elapsed = performance.now() / 1000 - start;
      var sample = BFTSensors.demoBrake(elapsed, from);
      onSample(sample.mph, sample.longG, performance.now() / 1000);
      if (sample.mph <= 0) clearInterval(demoTimer);
    }, 40);
  }

  async function arm() {
    reset();
    if (!$("demo").checked && !paid) {
      $("lock").innerHTML = BFTGate.lockCard({
        title: "Live braking test",
        blurb: "Demo stays free. Live GPS and accelerometer unlock with the $10 gauges plan.",
        items: ["60–0 or custom speed", "Stopping distance and time", "Saved history"],
        plan: "gauges_pro",
        planLabel: "Unlock live gauges and timers — $10",
        next: "/track/braking.html"
      });
      $("demo").checked = true;
      return;
    }
    $("lock").innerHTML = "";
    if ($("demo").checked) {
      startDemo();
      return;
    }
    armed = true;
    $("status").textContent = "Armed. Hold the start speed, then brake.";
    sensors.startGps();
    sensors.startMotion();
  }

  sensors.onSample(function (sample) {
    if ($("demo").checked) return;
    onSample(sample.mph || 0, sample.longG, sample.t || performance.now() / 1000);
  });

  $("arm").onclick = arm;
  $("reset").onclick = reset;
  $("save").onclick = async function () {
    if (!lastRun) {
      $("status").textContent = "Finish a stop before saving.";
      return;
    }
    var rows = loadHist();
    rows.unshift({
      when: new Date().toLocaleString(),
      from: lastRun.from,
      time: lastRun.time,
      feet: lastRun.feet,
      peakG: lastRun.peakG
    });
    saveHist(rows);
    paintHist();
    if (paid) await BFTGate.api("/api/track-runs", { method: "POST", body: JSON.stringify({ kind: "braking", run: lastRun }) });
    $("status").textContent = "Stop saved.";
  };

  BFTGate.refresh().then(function (state) {
    paid = !!(state.capabilities && state.capabilities.gauges);
  });
  paintHist();
})();
