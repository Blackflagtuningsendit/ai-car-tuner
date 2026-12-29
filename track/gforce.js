(function () {
  "use strict";

  var STORE = "bf_gforce_v1";
  var sensors = BFTSensors.createSensors();
  var running = false;
  var recording = false;
  var demoTimer = 0;
  var samples = [];
  var peaks = { lat: 0, acc: 0, brk: 0 };
  var last = { latG: 0, longG: 0 };
  var paid = false;
  var canvas = document.getElementById("circle");
  var ctx = canvas.getContext("2d");

  function $(id) { return document.getElementById(id); }

  function loadHist() {
    try { return JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) { return []; }
  }
  function saveHist(rows) { localStorage.setItem(STORE, JSON.stringify(rows.slice(0, 20))); }
  function paintHist() {
    var rows = loadHist();
    $("hist").innerHTML = rows.length ? rows.map(function (r) {
      return "<tr><td>" + r.when + "</td><td>" + r.lat.toFixed(2) + "</td><td>" + r.acc.toFixed(2) + "</td><td>" + r.brk.toFixed(2) + "</td><td>" + r.samples + "</td></tr>";
    }).join("") : "<tr><td colspan='5'>No saved sessions yet.</td></tr>";
  }

  function draw() {
    var w = canvas.width;
    var h = canvas.height;
    var cx = w / 2;
    var cy = h / 2;
    var r = 130;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#2c2c32";
    ctx.lineWidth = 1;
    [0.5, 1, 1.5].forEach(function (g) {
      ctx.beginPath();
      ctx.arc(cx, cy, (g / 1.5) * r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    var x = cx + (last.latG / 1.5) * r;
    var y = cy - (last.longG / 1.5) * r;
    ctx.fillStyle = "#c8102e";
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function apply(latG, longG) {
    last = { latG: latG, longG: longG };
    var lat = Math.abs(latG);
    var acc = Math.max(0, longG);
    var brk = Math.max(0, -longG);
    if (lat > peaks.lat) peaks.lat = lat;
    if (acc > peaks.acc) peaks.acc = acc;
    if (brk > peaks.brk) peaks.brk = brk;
    $("lat").textContent = latG.toFixed(2);
    $("acc").textContent = acc.toFixed(2);
    $("brk").textContent = brk.toFixed(2);
    $("plat").textContent = peaks.lat.toFixed(2);
    $("pacc").textContent = peaks.acc.toFixed(2);
    $("pbrk").textContent = peaks.brk.toFixed(2);
    if (recording) samples.push({ t: Date.now(), latG: latG, longG: longG });
    draw();
  }

  function stopAll() {
    running = false;
    recording = false;
    clearInterval(demoTimer);
    sensors.stop();
    $("status").textContent = "Meter stopped.";
  }

  async function start() {
    if (!$("demo").checked && !paid) {
      $("lock").innerHTML = BFTGate.lockCard({
        title: "Live G-force",
        blurb: "Demo stays free. Live DeviceMotion unlocks with the $10 gauges plan.",
        items: ["Friction circle", "Peak lateral, accel, and brake g", "Session recording"],
        plan: "gauges_pro",
        planLabel: "Unlock live gauges and timers — $10",
        next: "/track/gforce.html"
      });
      $("demo").checked = true;
      return;
    }
    $("lock").innerHTML = "";
    peaks = { lat: 0, acc: 0, brk: 0 };
    samples = [];
    running = true;
    if ($("demo").checked) {
      var t0 = performance.now() / 1000;
      $("status").textContent = "Demo friction circle running.";
      demoTimer = setInterval(function () {
        if (!running) return;
        var sample = BFTSensors.demoG(performance.now() / 1000 - t0);
        apply(sample.latG, sample.longG);
      }, 50);
      return;
    }
    $("status").textContent = "Live meter. Mount the phone upright, screen facing you.";
    sensors.startMotion();
    sensors.startGps();
  }

  sensors.onSample(function (sample) {
    if (!running || $("demo").checked) return;
    apply(sample.latG || 0, sample.longG || 0);
  });

  $("start").onclick = start;
  $("stop").onclick = stopAll;
  $("record").onclick = function () {
    if (!running) start();
    recording = true;
    samples = [];
    $("status").textContent = "Recording session.";
  };
  $("save").onclick = async function () {
    var session = { lat: peaks.lat, acc: peaks.acc, brk: peaks.brk, samples: samples.length || 1 };
    if (!peaks.lat && !peaks.acc && !peaks.brk) {
      $("status").textContent = "Run the meter before saving.";
      return;
    }
    var rows = loadHist();
    rows.unshift({
      when: new Date().toLocaleString(),
      lat: session.lat,
      acc: session.acc,
      brk: session.brk,
      samples: session.samples
    });
    saveHist(rows);
    paintHist();
    if (paid) await BFTGate.api("/api/track-runs", { method: "POST", body: JSON.stringify({ kind: "gforce", run: session }) });
    $("status").textContent = "Session saved.";
  };

  BFTGate.refresh().then(function (state) {
    paid = !!(state.capabilities && state.capabilities.gauges);
  });
  draw();
  paintHist();
})();
