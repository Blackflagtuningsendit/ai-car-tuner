import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { capabilitiesForPlans, requiredPlan, PLAN_AMOUNTS } from "../functions/_lib/entitlements.js";
import { stripeSignatureHeader, verifyStripeSignature } from "../functions/_lib/stripe-sig.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = { console, module: { exports: {} } };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "gauges/obd.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "gauges/perf.js"), "utf8"), context);
const Obd = context.BFTObd;
const Perf = context.BFTPerf;

assert.equal(PLAN_AMOUNTS.gauges_pro, 1000);
assert.equal(PLAN_AMOUNTS.obd_diagnostics, 2000);
assert.equal(PLAN_AMOUNTS.obd_datalogging, 2000);
assert.equal(PLAN_AMOUNTS.obd_tunes, 2000);

assert.deepEqual(capabilitiesForPlans([]), {
  gauges: false, diagnostics: false, datalogging: false, tune_management: false,
});
assert.deepEqual(capabilitiesForPlans(["gauges_pro"]), {
  gauges: true, diagnostics: false, datalogging: false, tune_management: false,
});
assert.deepEqual(capabilitiesForPlans(["obd_diagnostics"]), {
  gauges: true, diagnostics: true, datalogging: false, tune_management: false,
});
assert.deepEqual(capabilitiesForPlans(["obd_datalogging"]), {
  gauges: true, diagnostics: false, datalogging: true, tune_management: false,
});
assert.deepEqual(capabilitiesForPlans(["obd_tunes"]), {
  gauges: true, diagnostics: false, datalogging: false, tune_management: true,
});
assert.equal(capabilitiesForPlans(["desk"]).gauges, true);
assert.equal(capabilitiesForPlans(["desk"]).diagnostics, true);
assert.equal(capabilitiesForPlans(["desk"]).datalogging, false);
assert.equal(capabilitiesForPlans(["log"]).datalogging, true);
assert.equal(capabilitiesForPlans(["log"]).tune_management, false);
assert.equal(capabilitiesForPlans(["street"]).tune_management, true);
assert.equal(capabilitiesForPlans(["partner_standard"]).diagnostics, true);
assert.equal(requiredPlan("gauges"), "gauges_pro");
assert.equal(requiredPlan("diagnostics"), "obd_diagnostics");
assert.equal(requiredPlan("datalogging"), "obd_datalogging");
assert.equal(requiredPlan("tune_management"), "obd_tunes");

const body = '{"type":"checkout.session.completed"}';
const secret = "whsec_test_secret";
const header = await stripeSignatureHeader(secret, body, 1_700_000_000);
const good = await verifyStripeSignature(body, header, secret, 1_700_000_000 * 1000);
assert.equal(good.ok, true);
const bad = await verifyStripeSignature(body, header, "wrong", 1_700_000_000 * 1000);
assert.equal(bad.ok, false);
const stale = await verifyStripeSignature(body, header, secret, 1_700_000_000 * 1000 + 400_000);
assert.equal(stale.ok, false);

assert.equal(Obd.decodeDtc(0x01, 0x71), "P0171");
assert.equal(Obd.decodeDtc(0x40, 0x35), "C0035");
assert.equal(Obd.decodeDtc(0x80, 0x01), "B0001");
assert.equal(Obd.decodeDtc(0xC1, 0x00), "U0100");
const stored = Obd.parseDtcs("43 02 01 71 03 00", 3);
assert.equal(stored[0].code, "P0171");
assert.equal(stored[1].code, "P0300");
const pending = Obd.parseDtcs("47 01 71", 7);
assert.equal(pending[0].code, "P0171");
const permanent = Obd.parseDtcs("4A 04 20", 10);
assert.equal(permanent[0].code, "P0420");

const ready = Obd.decodeReadiness("41 01 82 07 65 E1");
assert.equal(ready.mil, true);
assert.equal(ready.count, 2);
assert.equal(ready.monitors[0].name, "Misfire");
assert.equal(ready.monitors.find((m) => m.name === "Catalyst").complete, false);

const pass = Perf.simulatePass(3800);
assert.ok(pass.marks.t60 > 3 && pass.marks.t60 < 8);
assert.ok(pass.marks.quarterEt > pass.marks.eighthEt);
assert.ok(pass.marks.quarterTrap > 90);
assert.ok(pass.peakHp > 50);

console.log("paid gauge tests passed");
