/* Packs are signed data. Install verifies the schema, the signature, the file
   hashes, and the dependency range, then swaps the current pointer. A failed
   install leaves the previous pointer in place. This file does not send a
   payload to a vehicle. */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const APP_VERSION = "1.0.0";
const ROOT = path.join(__dirname);
const REFUSED_SERVICE = new Set(["10", "11", "27", "28", "2E", "2F", "34", "35", "36", "37"]);
const FILE_SCHEMA = {
  "dtc.json": "dtc.schema.json",
  "pid.json": "pid.schema.json",
  "module.json": "module.schema.json",
  "routine.json": "routine.schema.json"
};

function readSchema(name) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "schema", name), "utf8"));
}

function fail(pathName, message) {
  throw new Error(pathName + ": " + message);
}

function validate(schema, data, pathName) {
  if (schema.const !== undefined && data !== schema.const) fail(pathName, "const");
  if (schema.enum && schema.enum.indexOf(data) < 0) fail(pathName, "enum");
  if (schema.type === "object") {
    if (!data || typeof data !== "object" || Array.isArray(data)) fail(pathName, "object");
    const keys = Object.keys(data);
    (schema.required || []).forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(data, key)) fail(pathName, "missing " + key);
    });
    if (schema.additionalProperties === false) {
      keys.forEach((key) => {
        if (!schema.properties || !Object.prototype.hasOwnProperty.call(schema.properties, key)) {
          fail(pathName, "unknown " + key);
        }
      });
    }
    keys.forEach((key) => {
      if (schema.properties && schema.properties[key]) validate(schema.properties[key], data[key], pathName + "." + key);
    });
    return;
  }
  if (schema.type === "array") {
    if (!Array.isArray(data)) fail(pathName, "array");
    if (schema.minItems !== undefined && data.length < schema.minItems) fail(pathName, "minItems");
    if (schema.maxItems !== undefined && data.length > schema.maxItems) fail(pathName, "maxItems");
    if (schema.items) data.forEach((item, i) => validate(schema.items, item, pathName + "[" + i + "]"));
    return;
  }
  if (schema.type === "string") {
    if (typeof data !== "string") fail(pathName, "string");
    if (schema.maxLength !== undefined && data.length > schema.maxLength) fail(pathName, "maxLength");
    if (schema.pattern && !new RegExp(schema.pattern).test(data)) fail(pathName, "pattern");
    if (schema.format === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(data)) fail(pathName, "date");
    return;
  }
  if (schema.type === "integer") {
    if (!Number.isInteger(data)) fail(pathName, "integer");
    if (schema.minimum !== undefined && data < schema.minimum) fail(pathName, "minimum");
    if (schema.maximum !== undefined && data > schema.maximum) fail(pathName, "maximum");
    return;
  }
  if (schema.type === "number") {
    if (typeof data !== "number" || !Number.isFinite(data)) fail(pathName, "number");
    return;
  }
  if (schema.type === "boolean") {
    if (typeof data !== "boolean") fail(pathName, "boolean");
  }
}

function canonicalValue(value) {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value && typeof value === "object") {
    const out = {};
    Object.keys(value).sort().forEach((key) => { out[key] = canonicalValue(value[key]); });
    return out;
  }
  return value;
}

function canonical(manifest) {
  const rest = Object.assign({}, manifest);
  delete rest.signature;
  return Buffer.from(JSON.stringify(canonicalValue(rest)));
}

function parseVer(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error("bad version " + v);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function cmpVer(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

function satisfiesOne(version, range) {
  if (range === "*" || range === "x") return true;
  const ver = parseVer(version);
  let m = /^(>=|<=|>|<|=)\s*(\d+)\.(\d+)\.(\d+)$/.exec(range);
  if (m) {
    const c = cmpVer(ver, [Number(m[2]), Number(m[3]), Number(m[4])]);
    if (m[1] === "=") return c === 0;
    if (m[1] === ">") return c > 0;
    if (m[1] === ">=") return c >= 0;
    if (m[1] === "<") return c < 0;
    if (m[1] === "<=") return c <= 0;
  }
  m = /^(\d+)\.(\d+)\.(\d+)$/.exec(range);
  if (m) return cmpVer(ver, [Number(m[1]), Number(m[2]), Number(m[3])]) === 0;
  m = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(range);
  if (m) {
    const major = Number(m[1]);
    const minor = Number(m[2]);
    const patch = Number(m[3]);
    if (cmpVer(ver, [major, minor, patch]) < 0) return false;
    if (major > 0) return ver[0] === major;
    if (minor > 0) return ver[0] === 0 && ver[1] === minor;
    return ver[0] === 0 && ver[1] === 0 && ver[2] === patch;
  }
  m = /^~(\d+)\.(\d+)\.(\d+)$/.exec(range);
  if (m) {
    const min = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (cmpVer(ver, min) < 0) return false;
    return ver[0] === min[0] && ver[1] === min[1];
  }
  throw new Error("bad range " + range);
}

function satisfies(version, range) {
  return String(range).trim().split(/\s+/).every((part) => satisfiesOne(version, part));
}

function safePath(rel) {
  if (typeof rel !== "string" || rel.indexOf("\0") >= 0 || path.isAbsolute(rel) || rel.split(/[\\/]/).indexOf("..") >= 0) {
    throw new Error("unsafe path " + rel);
  }
}

function applyPid(def, bytes) {
  if (!bytes || bytes.length < def.bytes) throw new Error("short pid " + def.pid);
  let raw = 0;
  for (let i = 0; i < def.bytes; i++) raw = (raw * 256) + bytes[i];
  const scale = def.scale || [1, 1];
  return (raw * scale[0] / scale[1]) + (def.offset || 0);
}

function loadRing(root) {
  return JSON.parse(fs.readFileSync(path.join(root, "keys", "ring.json"), "utf8"));
}

function verifyPack(dir, manifest, ring) {
  validate(readSchema("manifest.schema.json"), manifest, "manifest");
  const key = ring.find((item) => item.keyId === manifest.keyId);
  if (!key) throw new Error("untrusted key " + manifest.keyId);
  if (key.revokedAt && manifest.source.retrieved && manifest.source.retrieved >= key.revokedAt) {
    throw new Error("key " + key.keyId + " revoked");
  }
  const ok = crypto.verify(null, canonical(manifest), crypto.createPublicKey(key.pub), Buffer.from(manifest.signature, "base64"));
  if (!ok) throw new Error("bad signature");
  manifest.files.forEach((file) => {
    safePath(file.path);
    const buf = fs.readFileSync(path.join(dir, file.path));
    const hash = crypto.createHash("sha256").update(buf).digest("hex");
    if (hash !== file.sha256) throw new Error("hash mismatch " + file.path);
    const schemaName = FILE_SCHEMA[file.path];
    if (!schemaName) throw new Error("unknown pack file " + file.path);
    const body = JSON.parse(buf.toString("utf8"));
    validate(readSchema(schemaName), body, file.path);
    if (file.path === "routine.json") refuseTunePayloads(body);
  });
}

function refuseTunePayloads(routines) {
  routines.forEach((routine) => {
    const service = routine.payload.slice(0, 2).toUpperCase();
    if (REFUSED_SERVICE.has(service)) {
      throw new Error("routine " + routine.id + " is a login or a download, not pack data");
    }
    if (routine.confirm !== true) throw new Error("routine " + routine.id + " stays gated until confirm is true");
  });
}

function readCurrent(root, id) {
  const pointer = path.join(root, "installed", id, "current.json");
  if (!fs.existsSync(pointer)) return null;
  return JSON.parse(fs.readFileSync(pointer, "utf8"));
}

function writePointer(root, id, next) {
  const dir = path.join(root, "installed", id);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, "current.json.tmp");
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
  fs.renameSync(tmp, path.join(dir, "current.json"));
}

function checkApp(manifest, appVersion) {
  if (!satisfies(appVersion, ">=" + manifest.minApp)) throw new Error("app " + appVersion + " is below minApp " + manifest.minApp);
  if (manifest.maxApp && !satisfies(appVersion, "<=" + manifest.maxApp)) throw new Error("app " + appVersion + " is above maxApp " + manifest.maxApp);
}

function checkRequires(manifest, root) {
  (manifest.requires || []).forEach((need) => {
    const current = readCurrent(root, need.id);
    if (!current || !satisfies(current.version, need.range)) {
      throw new Error("unsatisfied " + need.id + " " + need.range);
    }
  });
}

function installPack(dir, opts) {
  const root = (opts && opts.root) || ROOT;
  const appVersion = (opts && opts.appVersion) || APP_VERSION;
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  checkApp(manifest, appVersion);
  verifyPack(dir, manifest, loadRing(root));
  checkRequires(manifest, root);
  const dest = path.join(root, "installed", manifest.id, manifest.version);
  const staging = dest + ".staging";
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(staging, { recursive: true });
  try {
    manifest.files.forEach((file) => {
      const target = path.join(staging, file.path);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(dir, file.path), target);
    });
    fs.copyFileSync(path.join(dir, "manifest.json"), path.join(staging, "manifest.json"));
    fs.rmSync(dest, { recursive: true, force: true });
    fs.renameSync(staging, dest);
    const prev = readCurrent(root, manifest.id);
    const previous = prev && prev.version !== manifest.version ? prev.version : (prev ? prev.previous : null);
    writePointer(root, manifest.id, { id: manifest.id, version: manifest.version, previous: previous || null });
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
  return readCurrent(root, manifest.id);
}

function rollback(id, opts) {
  const root = (opts && opts.root) || ROOT;
  const current = readCurrent(root, id);
  if (!current || !current.previous) throw new Error("nothing to roll back");
  const prevDir = path.join(root, "installed", id, current.previous);
  if (!fs.existsSync(path.join(prevDir, "manifest.json"))) throw new Error("previous version missing");
  writePointer(root, id, { id: id, version: current.previous, previous: current.version });
  return readCurrent(root, id);
}

function catalogManifests(catalog) {
  return fs.readdirSync(catalog).map((name) => {
    const dir = path.join(catalog, name);
    const manifestPath = path.join(dir, "manifest.json");
    if (!fs.existsSync(manifestPath)) return null;
    return { dir, manifest: JSON.parse(fs.readFileSync(manifestPath, "utf8")) };
  }).filter(Boolean);
}

function bestMatch(entries, range) {
  const hits = entries.filter((entry) => satisfies(entry.manifest.version, range));
  hits.sort((a, b) => cmpVer(parseVer(a.manifest.version), parseVer(b.manifest.version)));
  return hits.length ? hits[hits.length - 1] : null;
}

function resolveOrder(catalog, requests) {
  const entries = catalogManifests(catalog);
  const byId = new Map();
  entries.forEach((entry) => {
    if (!byId.has(entry.manifest.id)) byId.set(entry.manifest.id, []);
    byId.get(entry.manifest.id).push(entry);
  });
  const chosen = new Map();
  const visiting = new Set();
  const order = [];
  function visit(id, range) {
    if (chosen.has(id)) {
      if (!satisfies(chosen.get(id).manifest.version, range)) throw new Error("conflict on " + id);
      return;
    }
    if (visiting.has(id)) throw new Error("cycle on " + id);
    const pick = bestMatch(byId.get(id) || [], range);
    if (!pick) throw new Error("unsatisfied " + id + " " + range);
    visiting.add(id);
    (pick.manifest.requires || []).forEach((need) => visit(need.id, need.range));
    visiting.delete(id);
    chosen.set(id, pick);
    order.push(pick);
  }
  requests.forEach((request) => visit(request.id, request.range || "*"));
  return order;
}

function installResolved(catalog, requests, opts) {
  const order = resolveOrder(catalog, requests);
  const installed = [];
  try {
    order.forEach((entry) => {
      installPack(entry.dir, opts);
      installed.push(entry.manifest.id);
    });
  } catch (error) {
    installed.reverse().forEach((id) => {
      try { rollback(id, opts); } catch (e) { /* the first version has no previous pointer */ }
    });
    throw error;
  }
  return order.map((entry) => entry.manifest.id + "@" + entry.manifest.version);
}

function seal(dir, privateKeyPem, keyId) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  delete manifest.signature;
  manifest.keyId = keyId;
  manifest.files = manifest.files.map((file) => {
    safePath(file.path);
    return {
      path: file.path,
      sha256: crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, file.path))).digest("hex")
    };
  });
  manifest.signature = crypto.sign(null, canonical(manifest), crypto.createPrivateKey(privateKeyPem)).toString("base64");
  validate(readSchema("manifest.schema.json"), manifest, "manifest");
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}

function main(argv) {
  const cmd = argv[2];
  if (cmd === "verify") {
    const dir = path.resolve(argv[3]);
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    verifyPack(dir, manifest, loadRing(ROOT));
    console.log("verified " + manifest.id + "@" + manifest.version);
    return;
  }
  if (cmd === "install") {
    const current = installPack(path.resolve(argv[3]), { root: ROOT, appVersion: APP_VERSION });
    console.log("installed " + current.id + "@" + current.version);
    return;
  }
  if (cmd === "rollback") {
    const current = rollback(argv[3], { root: ROOT });
    console.log("rolled back to " + current.version);
    return;
  }
  if (cmd === "seal") {
    const manifest = seal(path.resolve(argv[3]), fs.readFileSync(argv[4], "utf8"), argv[5]);
    console.log("sealed " + manifest.id + "@" + manifest.version);
    return;
  }
  throw new Error("use verify, install, rollback, or seal");
}

if (require.main === module) main(process.argv);

module.exports = {
  APP_VERSION,
  validate,
  readSchema,
  canonical,
  satisfies,
  applyPid,
  verifyPack,
  installPack,
  rollback,
  resolveOrder,
  installResolved,
  seal,
  readCurrent
};
