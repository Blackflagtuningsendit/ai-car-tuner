/* GPS speed, DeviceMotion g, and desktop demo traces for the track tools. */
(function (root) {
  "use strict";

  var G = 9.80665;
  var MPS_TO_MPH = 2.23693629;

  function createSensors() {
    var watching = false;
    var geoId = 0;
    var last = { t: 0, mph: 0, ax: 0, ay: 0, az: 0, latG: 0, longG: 0, vertG: 0, source: "idle" };
    var onSample = function () {};

    function emit(sample) {
      last = sample;
      onSample(sample);
    }

    function startGps() {
      if (!navigator.geolocation) return false;
      watching = true;
      geoId = navigator.geolocation.watchPosition(function (pos) {
        var mph = pos.coords.speed != null && pos.coords.speed >= 0 ? pos.coords.speed * MPS_TO_MPH : last.mph;
        emit({
          t: performance.now() / 1000,
          mph: mph,
          ax: last.ax, ay: last.ay, az: last.az,
          latG: last.latG, longG: last.longG, vertG: last.vertG,
          accuracy: pos.coords.accuracy,
          source: "gps"
        });
      }, function () {}, { enableHighAccuracy: true, maximumAge: 200, timeout: 8000 });
      return true;
    }

    function startMotion() {
      function handle(ev) {
        var a = ev.accelerationIncludingGravity || ev.acceleration || {};
        var ax = Number(a.x) || 0;
        var ay = Number(a.y) || 0;
        var az = Number(a.z) || 0;
        emit({
          t: performance.now() / 1000,
          mph: last.mph,
          ax: ax, ay: ay, az: az,
          latG: ax / G,
          longG: ay / G,
          vertG: az / G,
          source: last.source === "gps" ? "gps+motion" : "motion"
        });
      }
      window.addEventListener("devicemotion", handle);
      return function () { window.removeEventListener("devicemotion", handle); };
    }

    function stop() {
      watching = false;
      if (geoId && navigator.geolocation) navigator.geolocation.clearWatch(geoId);
      geoId = 0;
    }

    return {
      startGps: startGps,
      startMotion: startMotion,
      stop: stop,
      last: function () { return last; },
      onSample: function (fn) { onSample = fn; },
      watching: function () { return watching; }
    };
  }

  function demoLaunch(elapsed) {
    // Mild street launch: ~5.4 s to 60 mph, then pull toward 130.
    var mph = 0;
    if (elapsed < 0.35) mph = elapsed * 8;
    else mph = Math.min(132, 18 + (elapsed - 0.35) * 11.2);
    var longG = elapsed < 0.2 ? 0.05 : Math.max(0.12, 0.72 - elapsed * 0.04);
    return { mph: mph, longG: longG, latG: Math.sin(elapsed * 1.4) * 0.04, source: "demo" };
  }

  function demoBrake(elapsed, startMph) {
    var decelG = 0.92;
    var mph = Math.max(0, startMph - elapsed * decelG * 21.94);
    return { mph: mph, longG: mph > 0.4 ? -decelG : 0, latG: 0.02, source: "demo" };
  }

  function demoG(elapsed) {
    return {
      mph: 42 + Math.sin(elapsed / 3) * 8,
      latG: Math.sin(elapsed * 0.9) * 0.85,
      longG: Math.cos(elapsed * 0.7) * 0.55,
      source: "demo"
    };
  }

  root.BFTSensors = {
    createSensors: createSensors,
    demoLaunch: demoLaunch,
    demoBrake: demoBrake,
    demoG: demoG,
    MPS_TO_MPH: MPS_TO_MPH
  };
})(window);
