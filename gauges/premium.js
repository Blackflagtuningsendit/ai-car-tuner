/* Premium analog gauges for the phone, desk, and live dash.
   Needles are damped with a slight overshoot and painted on rAF so phones stay smooth. */
(function (root) {
  "use strict";

  var START = -120;
  var SWEEP = 240;
  var faces = {};
  var running = false;
  var last = 0;

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function polar(cx, cy, r, angle) {
    var a = (angle - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }

  function arcPath(cx, cy, r, start, end) {
    var s = polar(cx, cy, r, end);
    var e = polar(cx, cy, r, start);
    var large = end - start <= 180 ? "0" : "1";
    return "M " + s.x.toFixed(2) + " " + s.y.toFixed(2) + " A " + r + " " + r + " 0 " + large + " 0 " + e.x.toFixed(2) + " " + e.y.toFixed(2);
  }

  function ticks(cx, cy, n) {
    var html = "";
    for (var i = 0; i <= n; i += 1) {
      var a = START + SWEEP * (i / n);
      var major = i % 2 === 0;
      var p1 = polar(cx, cy, 46, a);
      var p2 = polar(cx, cy, major ? 37 : 41, a);
      html += '<line x1="' + p1.x.toFixed(1) + '" y1="' + p1.y.toFixed(1) + '" x2="' + p2.x.toFixed(1) + '" y2="' + p2.y.toFixed(1) +
        '" stroke="' + (major ? "#f3f5f7" : "#8b9098") + '" stroke-width="' + (major ? 1.8 : 1.1) + '" stroke-linecap="round"/>';
    }
    return html;
  }

  function markup(id, opts) {
    opts = opts || {};
    var face = opts.face === "metal" ? "metal" : "carbon";
    var glow = opts.glow || "#c8102e";
    var needle = opts.needle || "#ff2d2d";
    var redT = opts.redline == null ? 0.82 : clamp(opts.redline, 0, 1);
    var redStart = START + SWEEP * redT;
    faces[id] = faces[id] || { angle: START, vel: 0, target: START, peak: START };
    return '<div class="pg face-' + face + '" data-pg="' + id + '" style="--pg-glow:' + glow + ';--pg-needle:' + needle + '">' +
      '<svg viewBox="0 0 120 120" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="pg-back-' + id + '" cx="50%" cy="42%" r="62%">' +
            '<stop offset="0%" stop-color="' + glow + '" stop-opacity=".28"/>' +
            '<stop offset="70%" stop-color="#090a0c" stop-opacity=".2"/>' +
            '<stop offset="100%" stop-color="#050506" stop-opacity="1"/>' +
          "</radialGradient>" +
          '<filter id="pg-glow-' + id + '" x="-40%" y="-40%" width="180%" height="180%">' +
            '<feGaussianBlur stdDeviation="1.6" result="b"/>' +
            '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
          "</filter>" +
        "</defs>" +
        '<circle cx="60" cy="60" r="57" fill="#0a0b0d" stroke="#2a2d33" stroke-width="2"/>' +
        '<circle cx="60" cy="60" r="53.5" fill="none" stroke="' + glow + '" stroke-width="1.4" opacity=".85" filter="url(#pg-glow-' + id + ')"/>' +
        '<circle cx="60" cy="60" r="50" fill="url(#pg-back-' + id + ')"/>' +
        '<path d="' + arcPath(60, 60, 44, START, START + SWEEP) + '" fill="none" stroke="#1c1f26" stroke-width="7" stroke-linecap="round"/>' +
        '<path class="pg-red" d="' + arcPath(60, 60, 44, redStart, START + SWEEP) + '" fill="none" stroke="#ff2d2d" stroke-width="7" stroke-linecap="round"/>' +
        ticks(60, 60, opts.ticks || 10) +
        '<g class="pg-peak" transform="rotate(' + START + ' 60 60)"><polygon points="60,12 57.4,18 62.6,18" fill="#ffb020"/></g>' +
        '<g class="pg-needle" transform="rotate(' + START + ' 60 60)">' +
          '<line x1="60" y1="64" x2="60" y2="20" stroke="' + needle + '" stroke-width="3.1" stroke-linecap="round"/>' +
          '<circle cx="60" cy="60" r="4.2" fill="#111318" stroke="' + needle + '" stroke-width="1.6"/>' +
        "</g>" +
      "</svg>" +
      '<div class="pg-read"><b class="pg-val">—</b><span class="pg-unit">' + (opts.unit || "") + "</span></div>" +
    "</div>";
  }

  function mount(el, id, opts) {
    if (!el) return;
    el.innerHTML = markup(id, opts);
    start();
  }

  function set(id, value, min, max, peak) {
    var face = faces[id] || (faces[id] = { angle: START, vel: 0, target: START, peak: START });
    var t = Number.isFinite(value) ? clamp((value - min) / ((max - min) || 1), 0, 1) : 0;
    face.target = START + SWEEP * t;
    if (Number.isFinite(peak)) {
      var pt = clamp((peak - min) / ((max - min) || 1), 0, 1);
      face.peak = Math.max(face.peak, START + SWEEP * pt);
    }
    var node = document.querySelector('[data-pg="' + id + '"] .pg-val');
    if (node && Number.isFinite(value)) node.textContent = format(value);
    start();
  }

  function format(value) {
    if (!Number.isFinite(value)) return "—";
    return Math.abs(value) >= 100 ? String(Math.round(value)) : (Math.round(value * 10) / 10).toFixed(Math.abs(value) >= 20 ? 0 : 1);
  }

  function step(now) {
    var dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
    last = now;
    var ids = Object.keys(faces);
    for (var i = 0; i < ids.length; i += 1) {
      var face = faces[ids[i]];
      var err = face.target - face.angle;
      face.vel += err * 38 * dt;
      face.vel *= Math.pow(0.0008, dt);
      face.angle += face.vel * dt * 60;
      if (Math.abs(err) < 0.04 && Math.abs(face.vel) < 0.04) {
        face.angle = face.target;
        face.vel = 0;
      }
      var rootEl = document.querySelector('[data-pg="' + ids[i] + '"]');
      if (!rootEl) continue;
      var needle = rootEl.querySelector(".pg-needle");
      var peak = rootEl.querySelector(".pg-peak");
      if (needle) needle.setAttribute("transform", "rotate(" + face.angle.toFixed(2) + " 60 60)");
      if (peak) peak.setAttribute("transform", "rotate(" + face.peak.toFixed(2) + " 60 60)");
    }
    if (running) requestAnimationFrame(step);
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    requestAnimationFrame(step);
  }

  root.BFTPremium = { markup: markup, mount: mount, set: set, START: START, SWEEP: SWEEP };
})(typeof window !== "undefined" ? window : globalThis);
