const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const pack = require("./pack");

let failed = 0;
function eq(actual, expected, name) {
  const ok = actual === expected;
  if (!ok) {
    failed += 1;
    console.error("FAIL", name, JSON.stringify(actual), "!==", JSON.stringify(expected));
  } else console.log("ok", name);
}
function throws(fn, pattern, name) {
  try {
    fn();
    failed += 1;
    console.error("FAIL", name, "did not throw");
  } catch (error) {
    const ok = pattern.test(error.message);
    if (!ok) {
      failed += 1;
      console.error("FAIL", name, error.message);
    } else console.log("ok", name);
  }
}

eq(pack.satisfies("1.2.3", "1.2.3"), true, "exact");
eq(pack.satisfies("1.4.0", "^1.2.3"), true, "caret minor");
eq(pack.satisfies("2.0.0", "^1.2.3"), false, "caret major");
eq(pack.satisfies("0.1.9", "^0.1.2"), true, "caret zero minor");
eq(pack.satisfies("0.2.0", "^0.1.2"), false, "caret zero bound");
eq(pack.satisfies("0.0.3", "^0.0.3"), true, "caret zero patch");
eq(pack.satisfies("0.0.4", "^0.0.3"), false, "caret zero patch bound");
eq(pack.satisfies("1.2.9", "~1.2.3"), true, "tilde");
eq(pack.satisfies("1.3.0", "~1.2.3"), false, "tilde bound");
eq(pack.satisfies("1.2.3", ">=1.2.0"), true, "gte");
eq(pack.satisfies("1.1.9", ">=1.2.0"), false, "gte miss");
eq(pack.applyPid({ pid: "0C", bytes: 2, scale: [1, 4], offset: 0 }, [0x1c, 0x20]), 1800, "rpm scale");

const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const pem = privateKey.export({ type: "pkcs8", format: "pem" });
const pub = publicKey.export({ type: "spki", format: "pem" });
const root = fs.mkdtempSync(path.join(os.tmpdir(), "packs-"));
fs.mkdirSync(path.join(root, "keys"), { recursive: true });
fs.writeFileSync(path.join(root, "keys", "ring.json"), JSON.stringify([{ keyId: "test", pub }], null, 2));

function writePack(id, version, extra) {
  const dir = path.join(root, "src", id + "-" + version);
  fs.mkdirSync(dir, { recursive: true });
  const dtcs = extra && extra.dtcs ? extra.dtcs : [{ code: "P0300", desc: "Random or multiple misfire", severity: "stop", src: "SAE J2012" }];
  fs.writeFileSync(path.join(dir, "dtc.json"), JSON.stringify(dtcs, null, 2) + "\n");
  const manifest = Object.assign({
    packFormat: 2,
    id: id,
    type: "dtc",
    version: version,
    minApp: extra && extra.minApp ? extra.minApp : "1.0.0",
    makes: ["generic"],
    license: "test",
    source: { kind: "sae", ref: "SAE J2012", retrieved: "2026-12-18" },
    files: [{ path: "dtc.json", sha256: "0".repeat(64) }],
    keyId: "test"
  }, extra && extra.manifest || {});
  if (extra && extra.requires) manifest.requires = extra.requires;
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  if (!(extra && extra.skipSeal)) pack.seal(dir, pem, "test");
  if (extra && extra.tamper) {
    fs.writeFileSync(path.join(dir, "dtc.json"), fs.readFileSync(path.join(dir, "dtc.json"), "utf8") + " ");
  }
  return dir;
}

const good = writePack("sae.sample", "1.0.0");
const manifest = JSON.parse(fs.readFileSync(path.join(good, "manifest.json"), "utf8"));
pack.verifyPack(good, manifest, JSON.parse(fs.readFileSync(path.join(root, "keys", "ring.json"), "utf8")));
console.log("ok verify");

const installed = pack.installPack(good, { root: root, appVersion: "1.0.0" });
eq(installed.version, "1.0.0", "install pointer");
eq(fs.existsSync(path.join(root, "installed", "sae.sample", "1.0.0", "dtc.json")), true, "files copied");

const tampered = writePack("sae.bad", "1.0.0", { tamper: true });
throws(() => pack.installPack(tampered, { root: root, appVersion: "1.0.0" }), /hash mismatch/, "tamper rejected");
eq(fs.existsSync(path.join(root, "installed", "sae.bad", "current.json")), false, "tamper wrote nothing");

throws(() => pack.installPack(writePack("sae.oldapp", "1.0.0", { minApp: "9.0.0" }), { root: root, appVersion: "1.0.0" }), /minApp/, "minApp");

throws(() => {
  const dir = writePack("sae.nosrc", "1.0.0", { dtcs: [{ code: "P0300", desc: "x", severity: "stop" }], skipSeal: true });
  const body = JSON.parse(fs.readFileSync(path.join(dir, "dtc.json"), "utf8"));
  pack.validate(pack.readSchema("dtc.schema.json"), body, "dtc.json");
}, /missing src/, "src required");

const routineDir = path.join(root, "src", "routine");
fs.mkdirSync(routineDir, { recursive: true });
fs.writeFileSync(path.join(routineDir, "routine.json"), JSON.stringify([
  { id: "login", name: "nope", module: "7E0", payload: "2701", expect: "6701", confirm: true, src: "none" }
], null, 2) + "\n");
fs.writeFileSync(path.join(routineDir, "manifest.json"), JSON.stringify({
  packFormat: 2, id: "shop.routine", type: "routine", version: "1.0.0", minApp: "1.0.0",
  makes: ["generic"], license: "test", source: { kind: "derived", ref: "test", retrieved: "2026-12-18" },
  files: [{ path: "routine.json", sha256: "0".repeat(64) }], keyId: "test"
}, null, 2) + "\n");
pack.seal(routineDir, pem, "test");
throws(() => pack.installPack(routineDir, { root: root, appVersion: "1.0.0" }), /login or a download/, "security payload refused");

fs.writeFileSync(path.join(routineDir, "routine.json"), JSON.stringify([
  { id: "evap", name: "EVAP", module: "7E0", payload: "0801", expect: "4801", src: "SAE J1979" }
], null, 2) + "\n");
pack.seal(routineDir, pem, "test");
throws(() => pack.installPack(routineDir, { root: root, appVersion: "1.0.0" }), /gated/, "confirm required");

const sneak = writePack("sae.sneak", "1.0.0");
const sneaky = JSON.parse(fs.readFileSync(path.join(sneak, "manifest.json"), "utf8"));
sneaky.files[0].path = "../keys/ring.json";
fs.writeFileSync(path.join(sneak, "manifest.json"), JSON.stringify(sneaky));
throws(() => pack.installPack(sneak, { root: root, appVersion: "1.0.0" }), /unsafe path|bad signature/, "path escape");

writePack("dep.core", "1.0.0");
writePack("dep.core", "1.2.0");
writePack("dep.extra", "1.0.0", { requires: [{ id: "dep.core", range: "^1.0.0" }] });
const catalog = path.join(root, "src");
const order = pack.resolveOrder(catalog, [{ id: "dep.extra", range: "1.0.0" }]);
eq(order.map((entry) => entry.manifest.id + "@" + entry.manifest.version).join(","), "dep.core@1.2.0,dep.extra@1.0.0", "deps then best match");

writePack("dep.core", "2.0.0");
writePack("dep.high", "1.0.0", { requires: [{ id: "dep.core", range: "^2.0.0" }] });
throws(() => pack.resolveOrder(catalog, [
  { id: "dep.core", range: "^1.0.0" },
  { id: "dep.high", range: "1.0.0" }
]), /conflict/, "range conflict");

const next = writePack("sae.sample", "1.1.0");
pack.installPack(next, { root: root, appVersion: "1.0.0" });
eq(pack.readCurrent(root, "sae.sample").version, "1.1.0", "upgraded");
eq(pack.rollback("sae.sample", { root: root }).version, "1.0.0", "rollback");
eq(fs.existsSync(path.join(root, "installed", "sae.sample", "1.1.0", "dtc.json")), true, "new version kept");
eq(pack.rollback("sae.sample", { root: root }).version, "1.1.0", "rollback is reversible");

const revokedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "packs-rev-"));
fs.mkdirSync(path.join(revokedRoot, "keys"), { recursive: true });
fs.writeFileSync(path.join(revokedRoot, "keys", "ring.json"), JSON.stringify([{ keyId: "test", pub, revokedAt: "2026-01-01" }], null, 2));
throws(() => pack.installPack(good, { root: revokedRoot, appVersion: "1.0.0" }), /revoked/, "revoked key");

const stranger = fs.mkdtempSync(path.join(os.tmpdir(), "packs-str-"));
fs.mkdirSync(path.join(stranger, "keys"), { recursive: true });
fs.writeFileSync(path.join(stranger, "keys", "ring.json"), JSON.stringify([{ keyId: "other", pub }], null, 2));
throws(() => pack.installPack(good, { root: stranger, appVersion: "1.0.0" }), /untrusted/, "untrusted key");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("ALL PASSED");
