import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { classify, modeLabel, capsFor } from "./adapter/detect.js";
import { ScriptedPort } from "./adapter/sim.js";
import { detect } from "./adapter/detect.js";
import { assertReadable } from "./adapter/base.js";
import { cache } from "./discover/cache.js";
import { ORDER } from "./discover/negotiate.js";
import { PHYS_29, sweep } from "./discover/sweep.js";
import { decodeDtc, severity } from "./dtc/decode.js";
import { loadDir } from "./packs/load.js";
import { gate } from "./safety/gate.js";
import { negotiate } from "./discover/negotiate.js";
import { runScan, simAdapter } from "./session.js";
import { reassemble, encodeFrames } from "./transport/isotp.js";

test("classify STN, ELM, and the mini dongle", () => {
  assert.equal(classify("STN2120 v5.6.0", "STN2120").kind, "stn");
  assert.equal(classify("ELM327 v2.1", "?").kind, "elm");
  assert.equal(classify("ELM327 v1.5", "?").kind, "reject");
  assert.match(classify("ELM327 v1.5", "HC-05").reason || "", /HC-05/);
  const stn = capsFor(classify("STN2120 v5.6.0", "STN2120"));
  assert.equal(stn.nativeIsoTp, true);
  assert.equal(stn.can29, true);
  assert.match(modeLabel(stn), /Full mode/);
  const elm = capsFor(classify("ELM327 v2.1", "?"));
  assert.equal(elm.nativeIsoTp, false);
  assert.equal(elm.can29, false);
  assert.match(modeLabel(elm), /Degraded mode/);
});

test("detect rejects the mini and accepts STN and ELM", async () => {
  await assert.rejects(() => detect(new ScriptedPort("mini")), /HC-05/);
  const stn = await detect(new ScriptedPort("stn"));
  assert.equal(stn.caps().chip, "stn");
  await stn.close();
  const elm = await detect(new ScriptedPort("elm"));
  assert.equal(elm.caps().chip, "elm");
  assert.match(modeLabel(elm.caps()), /Degraded/);
  await elm.close();
});

test("negotiate order and ELM skip", async () => {
  cache.clear();
  const stn = simAdapter("stn");
  const link = await negotiate(stn);
  assert.deepEqual(link.attempts.slice(0, 2), ["GMLAN", "SAE J2284"]);
  assert.equal(link.profile.name, "SAE J2284");
  await stn.close();
  const elm = simAdapter("elm");
  const degraded = await negotiate(elm);
  assert.equal(degraded.attempts[0], "GMLAN skipped");
  assert.equal(degraded.profile.name, "SAE J2284");
  assert.equal(degraded.capabilities.nativeIsoTp, false);
  await elm.close();
});

test("sweep stays on the eight powertrain ids", async () => {
  assert.equal(PHYS_29.length, 8);
  assert.equal(PHYS_29[0], 0x18DA10F1);
  const stn = simAdapter("stn", "11");
  const link = await negotiate(stn);
  const found = await sweep(link);
  assert.deepEqual(found.map((mod) => mod.id), ["ECM", "TCM"]);
  await stn.close();
  const wide = simAdapter("stn", "29");
  const link29 = await negotiate(wide);
  assert.equal(link29.profile.name, "GMLAN");
  const found29 = await sweep(link29);
  assert.equal(found29.length, 2);
  const port = (wide as unknown as { port: ScriptedPort }).port;
  assert.equal(port.log.filter((line) => line === "3E00").length, 8);
  await wide.close();
});

test("scan report redacts the VIN and cites the pack", async () => {
  cache.clear();
  const packs = await loadDir(new URL("../packs", import.meta.url).pathname);
  assert.equal(packs[0]?.manifest.id, "example.gm");
  const report = await runScan({ adapter: simAdapter("stn"), packs, make: "gm" });
  assert.match(report.adapter, /Full mode/);
  assert.equal(report.vin, "1BF**********0001");
  assert.equal(JSON.stringify(report).includes("1BFSCAN0SIM000001"), false);
  const engine = report.modules.find((mod) => mod.address === "7E0");
  assert.equal(engine?.name, "Engine");
  const misfire = engine?.codes.find((row) => row.code === "P0300" && row.status === "stored");
  assert.equal(misfire?.src, "SAE J2012");
  assert.equal(misfire?.severity, "stop");
  assert.equal(Math.round(misfire?.freeze?.rpm || 0), 1800);
  const elm = await runScan({ adapter: simAdapter("elm"), packs });
  assert.match(elm.adapter, /Degraded mode/);
  assert.equal(elm.vin, "1BF**********0001");
});

test("second scan uses the VIN cache", async () => {
  cache.clear();
  await runScan({ adapter: simAdapter("stn") });
  const again = simAdapter("stn");
  const link = await negotiate(again, "1BFSCAN0SIM000001");
  assert.equal(link.attempts[0], "cache");
  await again.close();
});

test("safety gate and refused services", () => {
  assert.throws(() => gate({ voltage: 11.2, ignition: true, engineRun: false, confirmed: true }, "clear"), /charge before clear/);
  assert.throws(() => gate({ voltage: 12.6, ignition: true, engineRun: false, confirmed: false }, "clear"), /gated/);
  assert.throws(() => assertReadable(new Uint8Array([0x10, 0x03])), /not a read/);
  assert.throws(() => assertReadable(new Uint8Array([0x27, 0x01])), /not a read/);
  assert.equal(decodeDtc(0x03, 0x00), "P0300");
  assert.equal(severity("P0171"), "warn");
});

test("ISO-TP reassembly and a bad pack is skipped", async () => {
  const payload = Uint8Array.from([0x49, 0x02, 0x01, ..."1BFSCAN0SIM000001".split("").map((c) => c.charCodeAt(0))]);
  const frames = encodeFrames(payload);
  assert.equal(frames.length > 1, true);
  assert.deepEqual(reassemble(frames), payload);
  const dir = await mkdtemp(join(tmpdir(), "packs-"));
  await mkdir(join(dir, "bad.pack"));
  await writeFile(join(dir, "bad.pack", "manifest.json"), "{}\n");
  await mkdir(join(dir, "example.bundle"));
  const good = new URL("../packs/example.bundle/", import.meta.url);
  const { readFile, copyFile } = await import("node:fs/promises");
  await copyFile(new URL("manifest.json", good), join(dir, "example.bundle", "manifest.json"));
  await copyFile(new URL("dtc.json", good), join(dir, "example.bundle", "dtc.json"));
  const loaded = await loadDir(dir);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0]?.dtcs[0]?.src, "SAE J2012");
  void readFile;
});

test("protocol list names the buses in order", () => {
  assert.deepEqual(ORDER.map((row) => row.name), [
    "GMLAN", "SAE J2284", "GMLAN (250)", "SAE J2284 (250)",
    "ISO 14230", "ISO14230 (5baud)", "ISO 9141", "SAE J1850 VPW", "SAE J1850 PWM"
  ]);
});
