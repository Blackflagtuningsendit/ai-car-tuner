(function () {
  "use strict";

  var STORE = "bf_gps_timer_v1";
  var sensors = BFTSensors.createSensors();
  var armed = false;
  var running = false;
  var t0 = 0;
  var t60at = 0;
  var marks = { t30: null, t60: null, t130: null, launchG: null };
  var demoTimer = 0;
  var lastRun = null;
  var paid = false;

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return n == null ? "—" : n.toFixed(2) + "s"; }

  function loadHist() {
    try { return JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { return []; }
  }
  function saveHist(rows) { localStorage.setItem(STORE, JSON.stringify(rows.slice(0, 20))); }

  function paintHist() {
    var rows = loadHist();
    $("hist").innerHTML = rows.length ? rows.map(function (r) {
      return "<tr><td>" + r.when + "</td><td>" + fmt(r.t30) + "</td><td>" + fmt(r.t60) + "</td><td>" + fmt(r.t130) + "</td><td>" + r.mode + "</td></tr>";
    }).join("") : "<tr><td colspan='5'>No saved runs yet.</td></tr>";
  }

  function paint() {
    $("t30").textContent = fmt(marks.t30);
    $("t60").textContent = fmt(marks.t60);
    $("t130").textContent = fmt(marks.t130);
    $("lg").textContent = marks.launchG == null ? "—" : marks.launchG.toFixed(2) + " g";
  }

  function reset() {
    armed = false;
    running = false;
    t0 = 0;
    t60at = 0;
    marks = { t30: null, t60: null, t130: null, launchG: null };
    lastRun = null;
    clearInterval(demoTimer);
    $("mph").textContent = "0";
    $("status").textContent = "Arm, then launch. Demo starts a simulated pull.";
    paint();
  }

  function onSpeed(mph, longG, now) {
    $("mph").textContent = String(Math.round(mph));
    if (!armed) return;
    if (!running) {
      var launched = mph >= 2 || (longG != null && longG >= 0.28);
      if (!launched) return;
      running = true;
      t0 = now;
      marks.launchG = longG;
      $("status").textContent = "Run in progress.";
    }
    var elapsed = now - t0;
    if (marks.t30 == null && mph >= 30) marks.t30 = elapsed;
    if (marks.t60 == null && mph >= 60) {
      marks.t60 = elapsed;
      t60at = now;
    }
    if (marks.t60 != null && marks.t130 == null && mph >= 130) marks.t130 = now - t60at;
    paint();
    if (marks.t60 != null && (marks.t130 != null || mph >= 125 && elapsed > marks.t60 + 12)) {
      lastRun = { t30: marks.t30, t60: marks.t60, t130: marks.t130, launchG: marks.launchG, mode: $("demo").checked ? "demo" : "gps" };
      armed = false;
      running = false;
      $("status").textContent = "Run complete. Save it if you want it in history.";
    }
  }

  function startDemo() {
    var start = performance.now() / 1000;
    armed = true;
    running = false;
    $("status").textContent = "Demo launch armed.";
    demoTimer = setInterval(function () {
      var elapsed = performance.now() / 1000 - start;
      var sample = BFTSensors.demoLaunch(elapsed);
      onSpeed(sample.mph, sample.longG, performance.now() / 1000);
      if (sample.mph >= 130 || elapsed > 16) clearInterval(demoTimer);
    }, 50);
  }

  async function arm() {
    reset();
    var demo = $("demo").checked;
    if (!demo && !paid) {
      $("lock").innerHTML = BFTGate.lockCard({
        title: "Live 0–60",
        blurb: "Demo stays free. Live GPS and motion unlock with the $10 gauges plan.",
        items: ["GPS speed", "Launch detect from DeviceMotion", "Saved account history"],
        plan: "gauges_pro",
        planLabel: "Unlock live gauges and timers — $10",
        next: "/track/timer.html"
      });
      $("demo").checked = true;
      return;
    }
    $("lock").innerHTML = "";
    if (demo) {
      startDemo();
      return;
    }
    armed = true;
    $("status").textContent = "Armed. Launch when ready. Keep the phone mounted.";
    sensors.startGps();
    sensors.startMotion();
  }

  sensors.onSample(function (sample) {
    if ($("demo").checked) return;
    onSpeed(sample.mph || 0, sample.longG, sample.t || performance.now() / 1000);
  });

  $("arm").onclick = arm;
  $("reset").onclick = reset;
  $("save").onclick = async function () {
    if (!lastRun || lastRun.t60 == null) {
      $("status").textContent = "Finish a run before saving.";
      return;
    }
    var rows = loadHist();
    rows.unshift({
      when: new Date().toLocaleString(),
      t30: lastRun.t30,
      t60: lastRun.t60,
      t130: lastRun.t130,
      mode: lastRun.mode
    });
    saveHist(rows);
    paintHist();
    if (paid) {
      await BFTGate.api("/api/track-runs", { method: "POST", body: JSON.stringify({ kind: "timer", run: lastRun }) });
    }
    $("status").textContent = "Run saved.";
  };

  BFTGate.refresh().then(function (state) {
    paid = !!(state.capabilities && state.capabilities.gauges);
  });
  paint();
  paintHist();
})();
