import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { capabilitiesForPlans, PLAN_AMOUNTS } from "../functions/_lib/entitlements.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = { console, module: { exports: {} } };
context.globalThis = context;
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "gauges/pids.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "repair-data.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "track/sensors.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "gauges/premium.js"), "utf8"), context);

const P = context.BFTPids;
const supported = P.parseSupported("41 00 BE 1F A8 13", "00");
assert.ok(supported.includes("0C"));
assert.ok(supported.includes("0D"));
assert.equal(P.parseSupported("NO DATA", "00").length, 0);

const codes = [
  ["P0300", "Random or multiple misfire", "high", "Misfire", ["Worn plugs or coils"]],
];
const guide = context.BFTRepair.lookup(codes[0]);
assert.equal(guide.code, "P0300");
assert.ok(guide.steps.length >= 3);
assert.ok(guide.tools.length >= 2);
assert.equal(guide.difficulty, "Intermediate");

const launch = context.BFTSensors.demoLaunch(5.4);
assert.ok(launch.mph > 50);
const brake = context.BFTSensors.demoBrake(1.2, 60);
assert.ok(brake.mph < 60);
assert.ok(brake.longG < 0);
const g = context.BFTSensors.demoG(1.2);
assert.ok(Math.abs(g.latG) <= 1);

const markup = context.BFTPremium.markup("t1", { face: "carbon", glow: "#c8102e", needle: "#ff2d2d", unit: "rpm" });
assert.match(markup, /pg-needle/);
assert.match(markup, /pg-peak/);
assert.match(markup, /face-carbon/);

assert.equal(PLAN_AMOUNTS.gauges_pro, 1000);
assert.equal(PLAN_AMOUNTS.obd_diagnostics, 2000);
assert.equal(capabilitiesForPlans(["gauges_pro"]).gauges, true);
assert.equal(capabilitiesForPlans(["obd_diagnostics"]).diagnostics, true);
assert.equal(capabilitiesForPlans([]).gauges, false);

console.log("module tests passed");
