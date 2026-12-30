import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = { console, module: { exports: {} } };
context.globalThis = context;
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "desk/fitment.js"), "utf8"), context);

const F = context.BFTFitment;
const index = JSON.parse(fs.readFileSync(path.join(root, "desk/data/ymm/index.json"), "utf8"));
const year2020 = JSON.parse(fs.readFileSync(path.join(root, "desk/data/ymm/2020.json"), "utf8"));
const platforms = JSON.parse(fs.readFileSync(path.join(root, "desk/data/tuning_platforms.json"), "utf8")).platforms;

assert.equal(index.years[0], 2027);
assert.equal(index.years[index.years.length - 1], 1996);
assert.equal(index.years.length, 32);
assert.ok(fs.statSync(path.join(root, "desk/data/ymm/index.json")).size < 2000);
assert.ok(fs.statSync(path.join(root, "desk/data/ymm/2020.json")).size < 50000);

const firstMakes = year2020.makes.slice(0, 6).map((m) => m.cat);
assert.ok(firstMakes.every((cat) => cat === "american_muscle"));
const ford = year2020.makes.find((m) => m.slug === "ford");
assert.ok(ford);
assert.equal(ford.models[0].cat, "american_muscle");
const mustang = ford.models.find((m) => m.slug === "mustang");
assert.ok(mustang.engines.includes("5.0L 8-cyl"));

assert.equal(F.listed(""), "not listed");
assert.equal(F.listed("460"), "460");
assert.equal(platforms.length, 240);
assert.equal(platforms.filter((row) => !row.stock_hp).length, 38);
assert.equal(platforms.filter((row) => !row.ecu_pcm).length, 228);

const mustangMatch = F.matchPlatforms(platforms, {
  year: 2020,
  make: "Ford",
  model: "Mustang",
  engine: "5.0L 8-cyl"
});
assert.ok(mustangMatch.some((row) => row.engine_code.indexOf("Coyote") !== -1));
assert.ok(mustangMatch.every((row) => row.stock_hp));

const gt500 = F.matchPlatforms(platforms, {
  year: 2020,
  make: "Ford",
  model: "Mustang",
  engine: "5.2L 8-cyl Supercharged"
});
assert.ok(gt500.some((row) => /Predator|GT500/i.test(row.engine_code + " " + row.trims)));

const civic = F.matchPlatforms(platforms, {
  year: 2018,
  make: "Honda",
  model: "Civic",
  engine: "1.5L 4-cyl Turbo"
});
assert.ok(civic.some((row) => row.model === "Civic"));

const f150 = F.matchPlatforms(platforms, {
  year: 2018,
  make: "Ford",
  model: "F150",
  engine: "5.0L 8-cyl"
});
assert.ok(f150.some((row) => row.model === "F-150"));

const ram = F.matchPlatforms(platforms, {
  year: 2018,
  make: "Ram",
  model: "1500",
  engine: "5.7L 8-cyl"
});
assert.ok(ram.some((row) => row.model === "1500" && row.make === "Ram"));

const imprezaWrx = F.matchPlatforms(platforms, {
  year: 2005,
  make: "Subaru",
  model: "Impreza/Outback Sport",
  engine: "2.0L 4-cyl Turbo"
});
assert.ok(imprezaWrx.some((row) => /WRX/.test(row.model)));

const blankHp = platforms.find((row) => !row.stock_hp);
assert.ok(blankHp);
assert.equal(F.listed(blankHp.stock_hp), "not listed");
assert.equal(F.listed(blankHp.ecu_pcm), blankHp.ecu_pcm ? blankHp.ecu_pcm : "not listed");

const fusion = F.matchPlatforms(platforms, {
  year: 2020,
  make: "Ford",
  model: "Fusion",
  engine: "2.0L 4-cyl Turbo"
});
assert.equal(fusion.length, 0);

console.log("fitment tests passed");
