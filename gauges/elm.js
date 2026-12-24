/* ELM327 transport: Web Bluetooth BLE UART, Web Serial fallback, serialized command queue. */
(function (root) {
  "use strict";

  var NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  var NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
  var NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

  var KNOWN = [
    { service: "0000fff0-0000-1000-8000-00805f9b34fb", notify: ["0000fff1-0000-1000-8000-00805f9b34fb"], write: ["0000fff2-0000-1000-8000-00805f9b34fb", "0000fff1-0000-1000-8000-00805f9b34fb"] },
    { service: "0000ffe0-0000-1000-8000-00805f9b34fb", notify: ["0000ffe1-0000-1000-8000-00805f9b34fb"], write: ["0000ffe1-0000-1000-8000-00805f9b34fb"] },
    { service: "000018f0-0000-1000-8000-00805f9b34fb", notify: ["00002af0-0000-1000-8000-00805f9b34fb"], write: ["00002af1-0000-1000-8000-00805f9b34fb"] },
    { service: NUS, notify: [NUS_TX], write: [NUS_RX] }
  ];

  var OPTIONAL_SERVICES = KNOWN.map(function (k) { return k.service; }).concat([
    "fff0", "ffe0", "18f0", NUS
  ]);

  function support() {
    return {
      bluetooth: typeof navigator !== "undefined" && !!navigator.bluetooth,
      serial: typeof navigator !== "undefined" && !!navigator.serial,
      secure: typeof window !== "undefined" ? window.isSecureContext : false
    };
  }

  function createElm() {
    var state = {
      kind: "",
      connected: false,
      status: "idle",
      adapter: "",
      protocol: "",
      voltage: null,
      error: "",
      lastRaw: ""
    };
    var writer = null;
    var buf = "";
    var waiters = [];
    var queue = Promise.resolve();
    var polling = false;
    var pollGen = 0;
    var device = null;
    var port = null;
    var reader = null;
    var serialBuf = "";
    var onDisconnect = null;
    var listeners = [];

    function emit() {
      listeners.forEach(function (fn) { try { fn(snapshot()); } catch (e) { /* ignore */ } });
    }

    function snapshot() {
      return {
        kind: state.kind,
        connected: state.connected,
        status: state.status,
        adapter: state.adapter,
        protocol: state.protocol,
        voltage: state.voltage,
        error: state.error,
        lastRaw: state.lastRaw
      };
    }

    function setStatus(status, error) {
      state.status = status;
      state.error = error || "";
      emit();
    }

    function onChunk(text) {
      buf += text;
      if (buf.indexOf(">") >= 0) {
        var raw = buf;
        buf = "";
        state.lastRaw = raw;
        var waiter = waiters.shift();
        if (waiter) {
          clearTimeout(waiter.timer);
          waiter.resolve(raw);
        }
      }
    }

    function writeBytes(bytes) {
      if (!writer) return Promise.reject(new Error("Adapter is not connected."));
      return writer(bytes);
    }

    function send(cmd, timeout) {
      var run = function () {
        return new Promise(function (resolve, reject) {
          var timer = setTimeout(function () {
            var i = waiters.findIndex(function (w) { return w.cmd === cmd; });
            if (i >= 0) waiters.splice(i, 1);
            reject(new Error("Adapter timed out on " + cmd));
          }, timeout || 2500);
          waiters.push({ cmd: cmd, resolve: resolve, reject: reject, timer: timer });
          var data = new TextEncoder().encode(cmd + "\r");
          writeBytes(data).catch(function (err) {
            clearTimeout(timer);
            reject(err);
          });
        });
      };
      var next = queue.then(run, run);
      queue = next.catch(function () { /* keep the chain alive */ });
      return next;
    }

    async function initElm() {
      setStatus("initializing");
      await send("ATZ", 4500);
      await send("ATE0");
      await send("ATL0");
      await send("ATS0");
      await send("ATH0");
      await send("ATSP0");
      try {
        var ati = await send("ATI", 2000);
        state.adapter = String(ati).replace(/[\r\n>]/g, " ").replace(/ATI/i, "").trim() || state.adapter;
      } catch (e) { /* ATI is optional */ }
      try {
        var atdp = await send("ATDP", 2000);
        state.protocol = String(atdp).replace(/[\r\n>]/g, " ").replace(/ATDP/i, "").trim();
      } catch (e) { /* protocol name is optional */ }
      try {
        var atrv = await send("ATRV", 2000);
        var m = String(atrv).match(/([0-9]+(?:\.[0-9]+)?)\s*V/i);
        if (m) state.voltage = Number(m[1]);
      } catch (e) { /* voltage is optional */ }
      emit();
    }

    async function pickChars(server) {
      var i;
      for (i = 0; i < KNOWN.length; i += 1) {
        try {
          var svc = await server.getPrimaryService(KNOWN[i].service);
          var chars = await svc.getCharacteristics();
          var notify = null;
          var write = null;
          chars.forEach(function (c) {
            var uuid = c.uuid.toLowerCase();
            if (!notify && (c.properties.notify || c.properties.indicate) && KNOWN[i].notify.indexOf(uuid) >= 0) notify = c;
            if (!write && (c.properties.write || c.properties.writeWithoutResponse) && KNOWN[i].write.indexOf(uuid) >= 0) write = c;
          });
          chars.forEach(function (c) {
            if (!notify && (c.properties.notify || c.properties.indicate)) notify = c;
            if (!write && (c.properties.write || c.properties.writeWithoutResponse)) write = c;
          });
          if (write) return { notify: notify, write: write };
        } catch (e) { /* try the next known UART service */ }
      }
      var services = await server.getPrimaryServices();
      var n = null;
      var w = null;
      for (i = 0; i < services.length; i += 1) {
        var list = await services[i].getCharacteristics();
        list.forEach(function (c) {
          if (!n && (c.properties.notify || c.properties.indicate)) n = c;
          if (!w && (c.properties.write || c.properties.writeWithoutResponse)) w = c;
        });
      }
      if (!w) throw new Error("No ELM327 UART write characteristic found.");
      return { notify: n, write: w };
    }

    async function connectBluetooth() {
      var caps = support();
      if (!caps.bluetooth) throw new Error("This browser does not support Web Bluetooth. Use Chrome, Edge, Android Chrome, or Bluefy.");
      setStatus("connecting");
      try {
        device = await navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: OPTIONAL_SERVICES
        });
      } catch (e) {
        setStatus("idle");
        throw e;
      }
      state.adapter = device.name || "BLE ELM327";
      device.addEventListener("gattserverdisconnected", function () {
        handleDrop("Adapter disconnected");
      });
      try {
        var server = await device.gatt.connect();
        var pair = await pickChars(server);
        writer = function (bytes) {
          var c = pair.write;
          return c.properties.writeWithoutResponse ? c.writeValueWithoutResponse(bytes) : c.writeValue(bytes);
        };
        buf = "";
        waiters = [];
        if (pair.notify) {
          await pair.notify.startNotifications();
          pair.notify.addEventListener("characteristicvaluechanged", function (event) {
            onChunk(new TextDecoder().decode(event.target.value));
          });
        }
        state.kind = "ble";
        state.connected = true;
        await initElm();
        setStatus("live");
        return snapshot();
      } catch (e) {
        await disconnect();
        throw e;
      }
    }

    async function openSerial(baud) {
      await port.open({ baudRate: baud, bufferSize: 255 });
    }

    async function pumpSerial() {
      var decoder = new TextDecoder();
      while (port && port.readable && state.connected) {
        reader = port.readable.getReader();
        try {
          while (true) {
            var result = await reader.read();
            if (result.done) break;
            serialBuf += decoder.decode(result.value, { stream: true });
            onChunk(serialBuf);
            serialBuf = "";
          }
        } catch (e) {
          if (state.connected) handleDrop(e.message || "Serial read failed");
          break;
        } finally {
          try { reader.releaseLock(); } catch (e2) { /* already released */ }
          reader = null;
        }
      }
    }

    async function connectSerial() {
      var caps = support();
      if (!caps.serial) throw new Error("This browser does not support Web Serial. Use desktop Chrome or Edge.");
      setStatus("connecting");
      try {
        port = await navigator.serial.requestPort();
      } catch (e) {
        setStatus("idle");
        throw e;
      }
      var bauds = [38400, 115200, 9600, 57600];
      var opened = false;
      var lastErr = null;
      for (var i = 0; i < bauds.length; i += 1) {
        try {
          await openSerial(bauds[i]);
          opened = true;
          break;
        } catch (e) {
          lastErr = e;
          try { await port.close(); } catch (e2) { /* retry next baud */ }
        }
      }
      if (!opened) {
        setStatus("idle");
        throw lastErr || new Error("Could not open the serial port.");
      }
      var info = port.getInfo ? port.getInfo() : {};
      state.adapter = info.usbVendorId ? ("USB " + info.usbVendorId.toString(16)) : "Serial ELM327";
      var serialWriter = port.writable.getWriter();
      writer = function (bytes) { return serialWriter.write(bytes); };
      state.kind = "serial";
      state.connected = true;
      buf = "";
      waiters = [];
      pumpSerial();
      try {
        await initElm();
      } catch (e) {
        await disconnect();
        throw e;
      }
      setStatus("live");
      port.addEventListener("disconnect", function () { handleDrop("Serial adapter unplugged"); });
      return snapshot();
    }

    function handleDrop(message) {
      polling = false;
      pollGen += 1;
      state.connected = false;
      writer = null;
      setStatus("idle", message || "");
      if (onDisconnect) onDisconnect(message);
    }

    async function disconnect() {
      polling = false;
      pollGen += 1;
      waiters.forEach(function (w) {
        clearTimeout(w.timer);
        w.reject(new Error("Disconnected"));
      });
      waiters = [];
      try {
        if (device && device.gatt && device.gatt.connected) device.gatt.disconnect();
      } catch (e) { /* already down */ }
      try {
        if (reader) await reader.cancel();
      } catch (e) { /* ignore */ }
      try {
        if (port) await port.close();
      } catch (e) { /* ignore */ }
      device = null;
      port = null;
      writer = null;
      state.connected = false;
      state.kind = "";
      setStatus("idle");
    }

    async function startPolling(getCommands, onSample) {
      if (!state.connected) return;
      polling = true;
      var gen = ++pollGen;
      while (polling && state.connected && gen === pollGen) {
        var cmds = typeof getCommands === "function" ? getCommands() : [];
        for (var i = 0; i < cmds.length; i += 1) {
          if (!polling || !state.connected || gen !== pollGen) return;
          var cmd = cmds[i];
          try {
            var raw = await send(cmd, cmd === "ATRV" ? 2000 : 1800);
            if (cmd === "ATRV") {
              var m = String(raw).match(/([0-9]+(?:\.[0-9]+)?)\s*V/i);
              if (m) state.voltage = Number(m[1]);
            }
            onSample(cmd, raw);
          } catch (e) {
            onSample(cmd, "", e);
          }
        }
      }
    }

    function stopPolling() {
      polling = false;
      pollGen += 1;
    }

    return {
      support: support,
      snapshot: snapshot,
      onChange: function (fn) { listeners.push(fn); },
      setDisconnectHandler: function (fn) { onDisconnect = fn; },
      connectBluetooth: connectBluetooth,
      connectSerial: connectSerial,
      disconnect: disconnect,
      send: send,
      startPolling: startPolling,
      stopPolling: stopPolling
    };
  }

  var api = { createElm: createElm, support: support, OPTIONAL_SERVICES: OPTIONAL_SERVICES };
  root.BFTElm = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
