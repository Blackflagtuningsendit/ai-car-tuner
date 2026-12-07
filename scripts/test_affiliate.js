const fs = require("fs");
const vm = require("vm");
const path = require("path");

const listeners = [];
const context = {
  URL,
  document: {
    readyState: "loading",
    addEventListener(type, fn) { listeners.push([type, fn]); },
    querySelectorAll() { return []; }
  }
};
context.window = context;
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "..", "parts", "affiliate.js"), "utf8"),
  context
);

const wrap = context.BFT_wrapBuyUrl;
const cfg = context.BFT_AFFILIATE;
const amazon = "https://www.amazon.com/dp/B01MTNI783";
const summit = "https://www.summitracing.com/parts/borla/140805";
const jegs = "https://www.jegs.com/i/JEGS/555/12345";
const truck = "https://realtruck.com/p/example";
const cj = "https://www.cjponyparts.com/example.html";
const maker = "https://www.borla.com/products/example";

function assert(cond, message) {
  if (!cond) {
    console.error("FAIL", message);
    process.exit(1);
  }
}

assert(cfg.amazon.tag === "", "amazon tag starts empty");
assert(cfg.summit.impactBase === "", "summit id starts empty");
assert(cfg.jegs.impactBase === "", "jegs id starts empty");
assert(cfg.realtruck.impactBase === "", "realtruck id starts empty");
assert(cfg.cjponyparts.cjBase === "", "cj id starts empty");
assert(wrap(amazon) === amazon, "empty amazon tag passes through");
assert(wrap(summit) === summit, "empty summit id passes through");
assert(wrap(jegs) === jegs, "empty jegs id passes through");
assert(wrap(truck) === truck, "empty realtruck id passes through");
assert(wrap(cj) === cj, "empty cj id passes through");
assert(wrap(maker) === maker, "manufacturer link is unchanged");

cfg.amazon.tag = "blackflag-20";
cfg.summit.impactBase = "https://summitracing.pxf.io/c/1/2";
cfg.jegs.impactBase = "https://jegs.example/c/3/4";
cfg.realtruck.impactBase = "http://insecure.example/c/5/6";
cfg.cjponyparts.cjBase = "https://www.anrdoezrs.net/click-9-8";

const tagged = new URL(wrap(amazon));
assert(tagged.searchParams.get("tag") === "blackflag-20", "amazon tag is applied");
assert(wrap(summit) === "https://summitracing.pxf.io/c/1/2?u=" + encodeURIComponent(summit), "summit impact link");
assert(wrap(jegs) === "https://jegs.example/c/3/4?u=" + encodeURIComponent(jegs), "jegs impact link");
assert(wrap(truck) === truck, "non-https impact base is ignored");
assert(wrap(cj) === "https://www.anrdoezrs.net/click-9-8?url=" + encodeURIComponent(cj), "cj link");
assert(wrap(maker) === maker, "manufacturer link stays direct when ids are set");
assert(wrap("javascript:alert(1)") === "javascript:alert(1)", "non-http url is not rewritten into a tracker");

const again = new URL(wrap(amazon + "?tag=old-20"));
assert(again.searchParams.get("tag") === "blackflag-20", "amazon tag replaces an existing tag");
assert(listeners.length === 1 && listeners[0][0] === "DOMContentLoaded", "buy links apply after the document loads");

console.log("affiliate config ok");
