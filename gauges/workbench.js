/* Paid workbench tabs: diagnostics, cloud logs, tune vault, performance timers. */
(function () {
  "use strict";

  var Obd = window.BFTObd;
  var Perf = window.BFTPerf;
  var dash = window.BFTDash;
  var STORE_RUNS = "bf_perf_runs_v1";
  var STORE_WEIGHT = "bf_perf_weight_v1";

  var caps = { gauges: false, diagnostics: false, datalogging: false, tune_management: false };
  var signedIn = false;
  var tab = "live";
  var timer = Perf.createTimer(Number(localStorage.getItem(STORE_WEIGHT)) || 3800);
  var runs = loadRuns();
  var lastPerf = timer.snapshot();
  var cloudLogs = [];
  var diagReports = [];
  var tuneState = { vehicles: [], revisions: [] };
  var recordRows = [];
  var recording = false;
  var holdDemoPass = false;

  function loadRuns() {
    try { return JSON.parse(localStorage.getItem(STORE_RUNS) || "[]"); } catch (e) { return []; }
  }
  function saveRuns() { localStorage.setItem(STORE_RUNS, JSON.stringify(runs.slice(0, 20))); }

  function toast(msg) {
    if (dash && dash.toast) dash.toast(msg);
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  async function api(path, opts) {
    var res = await fetch(path, Object.assign({ credentials: "same-origin", headers: { "content-type": "application/json" } }, opts || {}));
    var data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    return { res: res, data: data };
  }

  async function refreshEntitlements() {
    var got = await api("/api/entitlements");
    signedIn = !!got.data.signed_in;
    caps = got.data.capabilities || caps;
    paintTabs();
    paintLiveLock();
  }

  async function syncReturn() {
    var params = new URLSearchParams(location.search);
    var sessionId = params.get("session_id");
    var want = params.get("tab");
    if (sessionId) {
      var synced = await api("/api/entitlements/sync", { method: "POST", body: JSON.stringify({ session_id: sessionId }) });
      if (synced.res.ok) {
        caps = synced.data.capabilities || caps;
        toast("Plan unlocked");
      } else if (synced.res.status === 401) {
        location.href = "/account?next=" + encodeURIComponent(location.pathname + location.search);
        return;
      } else {
        toast(synced.data.error || "Could not sync that checkout yet");
      }
    }
    if (want) showTab(want);
  }

  function paintTabs() {
    document.querySelectorAll("[data-tab]").forEach(function (btn) {
      var id = btn.getAttribute("data-tab");
      btn.classList.toggle("on", id === tab);
      var locked = (id === "diagnostics" && !caps.diagnostics) ||
        (id === "datalog" && !caps.datalogging) ||
        (id === "tunes" && !caps.tune_management);
      btn.classList.toggle("locked", locked);
    });
  }

  function paintLiveLock() {
    var box = document.getElementById("live-lock");
    if (!box) return;
    if (caps.gauges) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML = "<b>Live adapter connect is locked.</b> Demo mode stays free. Unlock live Bluetooth / serial gauges and timers for $10, or get them with any $20 OBD module or Desk / Log / Tune plan." +
      unlockButtons("gauges_pro", "Unlock live gauges and timers — $10", "desk", "Desk — $50", "Included with any $20 OBD module or Desk / Log / Tune plan. After checkout you land back here.");
  }

  function unlockButtons(primary, primaryLabel, secondary, secondaryLabel, hint) {
    return '<div class="actions lock-actions">' +
      '<button class="btn" type="button" data-unlock="' + primary + '">' + primaryLabel + "</button>" +
      (secondary ? '<button class="ghost" type="button" data-unlock="' + secondary + '">' + secondaryLabel + "</button>" : "") +
      (signedIn ? "" : '<a class="ghost" href="/account?next=' + encodeURIComponent("/gauges/") + '">Sign in</a>') +
      "</div>" +
      '<p class="hint">' + (hint || "After checkout you land back here and the tab unlocks.") + "</p>";
  }

  async function startCheckout(plan) {
    if (!signedIn) {
      location.href = "/account?next=" + encodeURIComponent("/gauges/?tab=" + tab);
      return;
    }
    var ret = location.origin + "/gauges/?paid=1&tab=" + encodeURIComponent(tab);
    var got = await api("/api/checkout", {
      method: "POST",
      body: JSON.stringify({ lookup_key: plan, return_to: ret, cancel_url: location.origin + "/gauges/?tab=" + tab })
    });
    if (got.res.status === 401) {
      location.href = "/account?next=" + encodeURIComponent("/gauges/");
      return;
    }
    if (got.data.url) {
      location.href = got.data.url;
      return;
    }
    if (got.data.granted) {
      await refreshEntitlements();
      toast("Plan unlocked");
      showTab(tab);
      return;
    }
    toast(got.data.error || "Checkout is not ready yet");
  }

  function lockCard(title, blurb, items, primary, primaryLabel, secondary, secondaryLabel, hint) {
    return '<section class="lock-card card"><p class="eyebrow">Locked</p><h2>' + title + "</h2><p>" + blurb + "</p><ul>" +
      items.map(function (item) { return "<li>" + item + "</li>"; }).join("") +
      "</ul>" + unlockButtons(primary, primaryLabel, secondary, secondaryLabel, hint) + "</section>";
  }

  function showTab(next) {
    tab = next || "live";
    document.getElementById("panel-live").hidden = tab !== "live";
    document.getElementById("panel-diagnostics").hidden = tab !== "diagnostics";
    document.getElementById("panel-datalog").hidden = tab !== "datalog";
    document.getElementById("panel-tunes").hidden = tab !== "tunes";
    paintTabs();
    if (tab === "diagnostics") renderDiagnostics();
    if (tab === "datalog") renderDatalog();
    if (tab === "tunes") renderTunes();
    history.replaceState(null, "", "/gauges/?tab=" + tab);
  }

  async function ensureLive() {
    await refreshEntitlements();
    if (caps.gauges) return true;
    showTab("live");
    paintLiveLock();
    toast("Unlock live gauges for $10, or buy any paid plan");
    document.getElementById("live-lock").scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }

  function liveSample() {
    var live = dash && dash.getLive ? dash.getLive() : {};
    var speedKph = Number(live.speed);
    return {
      speedMph: Number.isFinite(speedKph) ? speedKph * 0.621371 : 0,
      rpm: Number(live.rpm) || 0,
      mafGps: Number(live.maf),
      loadPct: Number(live.load)
    };
  }

  function renderPerf() {
    var el = document.getElementById("perf-readout");
    if (!el) return;
    var m = lastPerf.marks || {};
    el.innerHTML =
      stat("0-60", fmt(m.t60, "s")) +
      stat("0-100", fmt(m.t100, "s")) +
      stat("60 ft", fmt(m.t60ft, "s")) +
      stat("1/8 mile", m.eighthEt != null ? m.eighthEt.toFixed(2) + "s @ " + Math.round(m.eighthTrap) : "—") +
      stat("1/4 mile", m.quarterEt != null ? m.quarterEt.toFixed(2) + "s @ " + Math.round(m.quarterTrap) : "—") +
      stat("Power", Math.round(lastPerf.hp || 0) + " whp") +
      stat("Torque", Math.round(lastPerf.tq || 0) + " lb-ft") +
      stat("Peak", Math.round(lastPerf.peakHp || 0) + " whp / " + Math.round(lastPerf.peakTq || 0) + " lb-ft");
    var hist = document.getElementById("perf-history");
    if (hist) {
      hist.innerHTML = runs.length ? runs.map(function (r) {
        return "<tr><td>" + esc(r.when) + "</td><td>" + fmt(r.t60, "s") + "</td><td>" + fmt(r.quarterEt, "s") + "</td><td>" + (r.quarterTrap != null ? Math.round(r.quarterTrap) : "—") + "</td><td>" + Math.round(r.peakHp || 0) + "</td></tr>";
      }).join("") : "<tr><td colspan='5'>No saved runs yet.</td></tr>";
    }
  }

  function stat(label, value) {
    return '<div class="perf-stat"><span>' + label + "</span><b>" + value + "</b></div>";
  }
  function fmt(n, suffix) {
    return n == null ? "—" : Number(n).toFixed(2) + (suffix || "");
  }

  function startRun() {
    timer.setWeight(Number(document.getElementById("perf-weight").value) || 3800);
    localStorage.setItem(STORE_WEIGHT, String(timer.snapshot().weight));
    holdDemoPass = false;
    timer.start(performance.now() / 1000);
    lastPerf = timer.snapshot();
    renderPerf();
    toast("Timer armed. Launch when ready.");
  }

  function saveRun() {
    var m = lastPerf.marks || {};
    if (m.t60 == null && m.quarterEt == null) {
      toast("Finish a run before saving");
      return;
    }
    runs.unshift({
      when: new Date().toLocaleString(),
      t60: m.t60,
      quarterEt: m.quarterEt,
      quarterTrap: m.quarterTrap,
      peakHp: lastPerf.peakHp
    });
    saveRuns();
    renderPerf();
  }

  async function runDemoScan() {
    return Obd.demoReport();
  }

  async function runLiveScan() {
    if (!dash || !dash.elm || !dash.elm.snapshot().connected) return runDemoScan();
    var elm = dash.elm;
    elm.stopPolling();
    async function ask(cmd) {
      try { return await elm.send(cmd, 2500); } catch (e) { return ""; }
    }
    var stored = Obd.parseDtcs(await ask("03"), 3);
    var pending = Obd.parseDtcs(await ask("07"), 7);
    var permanent = Obd.parseDtcs(await ask("0A"), 10);
    var ready = Obd.decodeReadiness(await ask("0101"));
    var vin = Obd.asciiFromMode09(await ask("0902"));
    var calid = Obd.asciiFromMode09(await ask("0904"));
    var freezeRaw = await ask("020C");
    return {
      source: "adapter",
      vin: vin,
      calid: calid,
      mil: ready ? ready.mil : stored.length > 0,
      stored: stored,
      pending: pending,
      permanent: permanent,
      freeze: { raw: freezeRaw },
      readiness: ready
    };
  }

  function dtcList(title, rows) {
    if (!rows || !rows.length) return "<p><b>" + title + ":</b> none</p>";
    return "<p><b>" + title + "</b></p><ul>" + rows.map(function (r) {
      return "<li><b>" + esc(r.code) + "</b> — " + esc(r.description) + "</li>";
    }).join("") + "</ul>";
  }

  async function renderDiagnostics() {
    var panel = document.getElementById("panel-diagnostics");
    if (!caps.diagnostics) {
      panel.innerHTML = lockCard(
        "OBD-II Diagnostics",
        "Read stored, pending, and permanent codes, MIL and readiness, freeze frame, VIN, and calibration ID. Demo scan works after unlock.",
        ["Mode 03 / 07 / 0A codes with shop descriptions", "Mode 04 clear with confirmation", "Mode 01 PID 01 readiness", "Save scan reports to your account"],
        "obd_diagnostics", "Unlock diagnostics — $20", "desk", "Desk — $50",
        "Also unlocked by Desk $50, Log Review $175, or any Tune / Partner / Pack plan."
      );
      return;
    }
    panel.innerHTML = '<section class="card"><h2>Diagnostics</h2><p class="sub">Demo scan works with no adapter. A live scan uses the connected ELM327.</p>' +
      '<div class="actions"><button class="btn" type="button" id="btn-scan">Run scan</button>' +
      '<label class="check"><input id="clear-ok" type="checkbox"> I understand clearing codes resets readiness</label>' +
      '<button class="ghost" type="button" id="btn-clear">Clear codes</button>' +
      '<button class="ghost" type="button" id="btn-save-scan">Save report</button></div>' +
      '<div id="scan-out"></div><div id="scan-saved"></div></section>';
    document.getElementById("btn-scan").onclick = async function () {
      var report = dash && dash.isDemo() ? await runDemoScan() : await runLiveScan();
      panel.dataset.report = JSON.stringify(report);
      document.getElementById("scan-out").innerHTML = scanHtml(report);
    };
    document.getElementById("btn-clear").onclick = async function () {
      if (!document.getElementById("clear-ok").checked) {
        toast("Confirm the clear first");
        return;
      }
      if (dash && dash.elm && dash.elm.snapshot().connected && !dash.isDemo()) {
        try { await dash.elm.send("04", 3000); toast("Codes cleared"); }
        catch (e) { toast(e.message || "Clear failed"); }
      } else toast("Demo codes cleared");
    };
    document.getElementById("btn-save-scan").onclick = async function () {
      var report = panel.dataset.report ? JSON.parse(panel.dataset.report) : null;
      if (!report) { toast("Run a scan first"); return; }
      var saved = await api("/api/diagnostics", { method: "POST", body: JSON.stringify({ title: "OBD scan", vin: report.vin, report: report }) });
      toast(saved.res.ok ? "Scan saved" : (saved.data.error || "Could not save"));
      loadSavedScans();
    };
    loadSavedScans();
  }

  function scanHtml(report) {
    var ready = report.readiness;
    var monitors = ready && ready.monitors ? ready.monitors.map(function (m) {
      return "<li>" + esc(m.name) + ": " + (m.supported ? (m.complete ? "complete" : "not ready") : "n/a") + "</li>";
    }).join("") : "";
    return "<p>VIN " + esc(report.vin || "—") + " · CAL " + esc(report.calid || "—") + " · MIL " + (report.mil ? "ON" : "off") + "</p>" +
      dtcList("Stored", report.stored) + dtcList("Pending", report.pending) + dtcList("Permanent", report.permanent) +
      (report.freeze ? "<p>Freeze frame: " + esc(JSON.stringify(report.freeze)) + "</p>" : "") +
      (monitors ? "<p><b>Readiness</b></p><ul>" + monitors + "</ul>" : "");
  }

  async function loadSavedScans() {
    var box = document.getElementById("scan-saved");
    if (!box) return;
    var got = await api("/api/diagnostics");
    diagReports = got.data.reports || [];
    box.innerHTML = diagReports.length ? "<h3>Saved scans</h3>" + diagReports.map(function (r) {
      return "<p>" + esc(r.created_at) + " · " + esc(r.vin || r.title) + "</p>";
    }).join("") : "";
  }

  async function renderDatalog() {
    var panel = document.getElementById("panel-datalog");
    if (!caps.datalogging) {
      panel.innerHTML = lockCard(
        "Cloud Datalogging",
        "Save recorded PID logs to your account, chart a pull, and leave tuner-review notes.",
        ["Start/stop capture from the live or demo dash", "Multi-PID chart with min / avg / max", "CSV export and import", "Attach a log to a tune revision"],
        "obd_datalogging", "Unlock cloud logs — $20", "log", "Log review — $175",
        "Also unlocked by Log Review $175 or any Tune / Partner / Pack plan."
      );
      return;
    }
    panel.innerHTML = '<section class="card"><h2>Datalogger</h2>' +
      '<div class="actions"><button class="btn" type="button" id="btn-cloud-rec">Start capture</button>' +
      '<button class="ghost" type="button" id="btn-cloud-save">Save to cloud</button>' +
      '<button class="ghost" type="button" id="btn-cloud-csv">Export CSV</button>' +
      '<label class="ghost" style="padding:.7rem 1.1rem">Import CSV<input id="cloud-csv" type="file" accept=".csv,text/csv" hidden></label></div>' +
      '<canvas id="log-chart" width="900" height="240"></canvas>' +
      '<p id="log-stats" class="sub"></p>' +
      '<label>Filter<input id="log-filter" placeholder="name or vehicle"></label>' +
      '<div id="log-list"></div>' +
      '<label>Tuner review note<textarea id="log-notes" rows="3"></textarea></label>' +
      '<button class="ghost" type="button" id="btn-log-note">Save note</button></section>';
    document.getElementById("btn-cloud-rec").onclick = function () {
      recording = !recording;
      if (recording) recordRows = [];
      this.textContent = recording ? "Stop capture" : "Start capture";
    };
    document.getElementById("btn-cloud-save").onclick = saveCloudLog;
    document.getElementById("btn-cloud-csv").onclick = exportCloudCsv;
    document.getElementById("cloud-csv").onchange = importCloudCsv;
    document.getElementById("log-filter").oninput = loadCloudLogs;
    document.getElementById("btn-log-note").onclick = saveLogNote;
    loadCloudLogs();
    drawChart(recordRows);
  }

  function captureTick() {
    if (!recording) return;
    var live = dash.getLive();
    recordRows.push({
      t: Date.now(),
      rpm: live.rpm,
      speed: live.speed,
      boost: Number.isFinite(live.boost) ? live.boost * 0.1450377 : live.boost,
      afr: live.afr,
      timing: live.timing,
      load: live.load
    });
    if (recordRows.length > 1200) recordRows.shift();
    drawChart(recordRows);
  }

  function drawChart(rows) {
    var canvas = document.getElementById("log-chart");
    if (!canvas || !rows.length) return;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0d0e11";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    var keys = [["rpm", "#ff2d2d", 8000], ["speed", "#7fd0ff", 160], ["afr", "#3ddc97", 18], ["boost", "#ffb020", 22], ["timing", "#ececed", 50]];
    keys.forEach(function (k) {
      ctx.beginPath();
      ctx.strokeStyle = k[1];
      rows.forEach(function (row, i) {
        var x = (i / Math.max(1, rows.length - 1)) * canvas.width;
        var y = canvas.height - ((Number(row[k[0]]) || 0) / k[2]) * (canvas.height - 8) - 4;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.stroke();
    });
    var stats = document.getElementById("log-stats");
    if (stats) {
      stats.textContent = ["rpm", "afr", "boost", "timing"].map(function (key) {
        var vals = rows.map(function (r) { return Number(r[key]); }).filter(Number.isFinite);
        if (!vals.length) return key + " —";
        var min = Math.min.apply(null, vals);
        var max = Math.max.apply(null, vals);
        var avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
        return key + " min " + min.toFixed(1) + " avg " + avg.toFixed(1) + " max " + max.toFixed(1);
      }).join(" · ");
    }
  }

  async function saveCloudLog() {
    if (!recordRows.length) { toast("Capture a log first"); return; }
    var saved = await api("/api/datalogs", {
      method: "POST",
      body: JSON.stringify({ name: "Pull " + new Date().toLocaleString(), payload: recordRows, notes: "" })
    });
    toast(saved.res.ok ? "Log saved" : (saved.data.error || "Could not save log"));
    loadCloudLogs();
  }

  function exportCloudCsv() {
    if (!recordRows.length) return;
    var lines = ["t,rpm,speed,boost,afr,timing,load"].concat(recordRows.map(function (r) {
      return [r.t, r.rpm, r.speed, r.boost, r.afr, r.timing, r.load].join(",");
    }));
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = "black-flag-cloud-log.csv";
    a.click();
  }

  function importCloudCsv(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var lines = String(reader.result).trim().split(/\n/).slice(1);
      recordRows = lines.map(function (line) {
        var p = line.split(",");
        return { t: p[0], rpm: +p[1], speed: +p[2], boost: +p[3], afr: +p[4], timing: +p[5], load: +p[6] };
      });
      drawChart(recordRows);
    };
    reader.readAsText(file);
  }

  async function loadCloudLogs() {
    var q = (document.getElementById("log-filter") || {}).value || "";
    var got = await api("/api/datalogs?q=" + encodeURIComponent(q));
    cloudLogs = got.data.logs || [];
    var box = document.getElementById("log-list");
    if (!box) return;
    box.innerHTML = cloudLogs.map(function (log) {
      return '<p><button class="ghost" type="button" data-log="' + esc(log.id) + '">' + esc(log.name) + "</button> " + esc(log.created_at) + "</p>";
    }).join("") || "<p class='sub'>No cloud logs yet.</p>";
    box.onclick = async function (ev) {
      var btn = ev.target.closest("[data-log]");
      if (!btn) return;
      var one = await api("/api/datalogs/" + btn.getAttribute("data-log"));
      recordRows = Array.isArray(one.data.payload) ? one.data.payload : [];
      document.getElementById("log-notes").value = one.data.notes || "";
      box.dataset.open = one.data.id;
      drawChart(recordRows);
    };
  }

  async function saveLogNote() {
    var id = (document.getElementById("log-list") || {}).dataset.open;
    if (!id) { toast("Open a saved log first"); return; }
    var notes = document.getElementById("log-notes").value;
    var saved = await api("/api/datalogs/" + id, { method: "POST", body: JSON.stringify({ notes: notes }) });
    toast(saved.res.ok ? "Note saved" : (saved.data.error || "Could not save note"));
  }

  async function renderTunes() {
    var panel = document.getElementById("panel-tunes");
    if (!caps.tune_management) {
      panel.innerHTML = lockCard(
        "Tune Manager",
        "Keep the vehicle, stock backup, and revision history in one vault. Black Flag manages files, logs, and revisions. Actual ECU flashing stays on supported flashing hardware.",
        ["Vehicle / VIN / ECU profile and mod list", "Stock backup and revision vault", "Status: stock_backup, requested, in_review, ready, flashed", "Attach a saved datalog to a revision request"],
        "obd_tunes", "Unlock tune manager — $20", "street", "Street file — $495",
        "Also unlocked by any Tune / Partner / Pack plan. Flashing still happens on supported hardware."
      );
      return;
    }
    panel.innerHTML = '<section class="card"><h2>Tune manager</h2>' +
      "<p class=\"sub\">This vault stores files and revision status. Actual ECU flashing is done via supported flashing hardware. Black Flag Tuning manages files, logs, and revisions.</p>" +
      '<div class="pair"><label>Vehicle<input id="veh-name" placeholder="2016 Camaro SS"></label><label>VIN<input id="veh-vin"></label></div>' +
      '<div class="pair"><label>ECU<input id="veh-ecu" placeholder="E92 / GPEC"></label><label>Mods<input id="veh-mods" placeholder="headers, cam, pump"></label></div>' +
      '<button class="btn" type="button" id="btn-veh">Save vehicle</button>' +
      '<div class="pair" style="margin-top:1rem"><label>Revision title<input id="rev-title" value="Stock backup"></label>' +
      '<label>Status<select id="rev-status"><option>stock_backup</option><option>requested</option><option>in_review</option><option>ready</option><option>flashed</option></select></label></div>' +
      '<label>Calibration file<input id="rev-file" type="file"></label>' +
      '<label>Attach datalog id<input id="rev-log" placeholder="optional saved log id"></label>' +
      '<button class="btn" type="button" id="btn-rev">Save revision</button>' +
      '<div id="tune-list"></div></section>';
    document.getElementById("btn-veh").onclick = saveVehicle;
    document.getElementById("btn-rev").onclick = saveRevision;
    loadTunes();
  }

  async function saveVehicle() {
    var saved = await api("/api/tunes", {
      method: "POST",
      body: JSON.stringify({
        kind: "vehicle",
        name: document.getElementById("veh-name").value,
        vin: document.getElementById("veh-vin").value,
        ecu: document.getElementById("veh-ecu").value,
        mods: document.getElementById("veh-mods").value
      })
    });
    toast(saved.res.ok ? "Vehicle saved" : (saved.data.error || "Could not save vehicle"));
    loadTunes();
  }

  function fileToB64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var bytes = new Uint8Array(reader.result);
        var bin = "";
        bytes.forEach(function (b) { bin += String.fromCharCode(b); });
        resolve(btoa(bin));
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  async function saveRevision() {
    var file = document.getElementById("rev-file").files[0];
    var b64 = file ? await fileToB64(file) : "";
    var saved = await api("/api/tunes", {
      method: "POST",
      body: JSON.stringify({
        kind: "revision",
        title: document.getElementById("rev-title").value,
        status: document.getElementById("rev-status").value,
        filename: file ? file.name : "",
        file_b64: b64,
        datalog_id: document.getElementById("rev-log").value,
        vehicle_id: tuneState.vehicles[0] ? tuneState.vehicles[0].id : ""
      })
    });
    toast(saved.res.ok ? "Revision saved" : (saved.data.error || "Could not save revision"));
    loadTunes();
  }

  async function loadTunes() {
    var got = await api("/api/tunes");
    tuneState = { vehicles: got.data.vehicles || [], revisions: got.data.revisions || [] };
    var box = document.getElementById("tune-list");
    if (!box) return;
    box.innerHTML = "<h3>Vehicles</h3>" + (tuneState.vehicles.map(function (v) {
      return "<p>" + esc(v.name) + " · " + esc(v.vin || "no VIN") + " · " + esc(v.ecu || "") + "</p>";
    }).join("") || "<p class='sub'>None yet.</p>") +
      "<h3>Revisions</h3>" + (tuneState.revisions.map(function (r) {
        return "<p><b>" + esc(r.title) + "</b> · " + esc(r.status) +
          (r.filename ? ' · <a href="/api/tunes/' + esc(r.id) + '?download=1">Download</a>' : "") + "</p>";
      }).join("") || "<p class='sub'>None yet.</p>");
  }

  function bind() {
    document.getElementById("work-tabs").addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-tab]");
      if (btn) showTab(btn.getAttribute("data-tab"));
    });
    document.body.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-unlock]");
      if (btn) startCheckout(btn.getAttribute("data-unlock"));
    });
    document.getElementById("btn-perf-start").addEventListener("click", startRun);
    document.getElementById("btn-perf-save").addEventListener("click", saveRun);
    document.getElementById("btn-perf-sim").addEventListener("click", function () {
      lastPerf = Perf.simulatePass(Number(document.getElementById("perf-weight").value) || 3800);
      holdDemoPass = true;
      renderPerf();
      toast("Demo pass complete");
    });
    setInterval(function () {
      if (!holdDemoPass) lastPerf = timer.sample(liveSample(), performance.now() / 1000);
      if (tab === "live") renderPerf();
      captureTick();
    }, 50);
    var params = new URLSearchParams(location.search);
    refreshEntitlements().then(syncReturn).then(function () {
      showTab(params.get("tab") || "live");
      renderPerf();
    });
  }

  window.BFTWorkbench = { ensureLive: ensureLive, refresh: refreshEntitlements, showTab: showTab };
  bind();
})();
