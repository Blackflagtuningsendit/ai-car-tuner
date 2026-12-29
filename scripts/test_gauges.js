import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = { console, module: { exports: {} }, exports: {} };
context.globalThis = context;
vm.createContext(context);
for (const file of ["gauges/pids.js", "gauges/sim.js", "gauges/elm.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context);
}

const P = context.BFTPids;
const { createSim } = context.BFTSim;
const { support } = context.BFTElm;

assert.equal(P.decodePid("010C", [0x1a, 0xf8]), 1726);
assert.equal(P.decodePid("010D", [0x3c]), 60);
assert.equal(P.decodePid("0105", [0x7b]), 83);
assert.equal(Math.round(P.decodePid("0104", [0x80])), 50);
assert.equal(P.decodePid("010E", [0x80]), 0);
assert.equal(P.decodePid("0144", [0x80, 0x00]), 1);
assert.equal(P.decodePid("0142", [0x36, 0xb0]), 14);
assert.equal(P.decodePid("015C", [0x82]), 90);

const rpm = P.decodeSample("010C", "41 0C 1A F8\r>", {});
assert.equal(rpm.value, 1726);

assert.equal(P.parseAtrv("12.6V\r>"), 12.6);
assert.equal(P.boostFromMap(180, 100), 80);
assert.equal(P.evalFormula("(A*256+B)/4", { A: 0x1a, B: 0xf8 }), 1726);
assert.equal(P.evalFormula("A-40", { A: 90 }), 50);
assert.throws(() => P.evalFormula("eval(1)", { A: 1 }), /only use/);
assert.throws(() => P.evalFormula("A/0", { A: 1 }), /zero/);
assert.equal(P.normalizePid("1", "c"), "010C");
assert.equal(Math.round(P.toDisplay("speed", 100, "imperial")), 62);
assert.equal(Math.round(P.toDisplay("temp", 100, "imperial")), 212);
assert.equal(P.displayUnit("speed", "imperial"), "mph");
assert.ok(P.parseSupported("41 00 BE 1F A8 13", "00").includes("0C"));
assert.equal(P.displayUnit("temp", "metric"), "°C");

const sim = createSim();
sim.setMode("idle");
for (let i = 0; i < 40; i += 1) sim.step(0.05);
const idle = sim.snapshot();
assert.ok(idle.rpm > 650 && idle.rpm < 1100);
assert.ok(idle.speed < 5);
sim.setMode("wot");
for (let i = 0; i < 50; i += 1) sim.step(0.05);
const wot = sim.snapshot();
assert.ok(wot.rpm > idle.rpm);
assert.ok(wot.throttle > 70);
assert.ok(wot.map > idle.map);

const caps = support();
assert.equal(typeof caps.bluetooth, "boolean");
assert.equal(typeof caps.serial, "boolean");

console.log("gauge tests passed");
