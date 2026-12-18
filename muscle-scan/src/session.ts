import { detect, modeLabel, RejectedAdapter } from "./adapter/detect.js";
import { ElmAdapter } from "./adapter/elm.js";
import { ScriptedPort } from "./adapter/sim.js";
import { StnAdapter } from "./adapter/stn.js";
import { capsFor, classify } from "./adapter/detect.js";
import type { Adapter } from "./adapter/types.js";
import { cache } from "./discover/cache.js";
import { negotiate } from "./discover/negotiate.js";
import { sweep } from "./discover/sweep.js";
import { parseDtcs, severity } from "./dtc/decode.js";
import { freeze } from "./dtc/freeze.js";
import { chryslerModules } from "./makes/chrysler.js";
import { fordModules } from "./makes/ford.js";
import { gmModules } from "./makes/gm.js";
import type { Pack } from "./packs/types.js";
import { publicReport, type PublicModule, type PublicReport } from "./report/json.js";
import { gate, type GateInput } from "./safety/gate.js";

export type SimKind = "stn" | "elm" | "mini";

export function simAdapter(kind: SimKind, bus: "11" | "29" = "11"): Adapter {
  const port = new ScriptedPort(kind, bus);
  if (kind === "mini") throw new RejectedAdapter(classify("ELM327 v1.5", "?").reason || "rejected");
  const identity = kind === "stn" ? classify("STN2120 v5.6.0", "STN2120") : classify("ELM327 v2.1", "?");
  const caps = capsFor(identity);
  return kind === "stn" ? new StnAdapter(port, caps) : new ElmAdapter(port, caps);
}

function table(make: string): Record<string, string> {
  if (make === "ford") return fordModules;
  if (make === "chrysler") return chryslerModules;
  return gmModules;
}

function describe(code: string, packs: Pack[]): { text: string; src: string; severity: string } {
  for (let i = packs.length - 1; i >= 0; i--) {
    const hit = packs[i]!.dtcs.find((row) => row.code === code);
    if (hit) return { text: hit.desc, src: hit.src, severity: hit.severity };
  }
  return { text: "", src: "", severity: severity(code) };
}

async function asciiVin(link: Awaited<ReturnType<typeof negotiate>>): Promise<string> {
  const raw = await link.request(new Uint8Array([0x09, 0x02]), 800).catch(() => null);
  if (!raw) return "";
  let text = "";
  for (let i = 3; i < raw.length; i++) {
    const c = raw[i]!;
    if (c >= 32 && c < 127) text += String.fromCharCode(c);
  }
  return text.trim();
}

export async function runScan(opts: {
  adapter: Adapter;
  make?: string;
  packs?: Pack[];
  gateInput?: GateInput;
  vinHint?: string;
}): Promise<PublicReport> {
  gate(opts.gateInput ?? { voltage: 12.6, ignition: true, engineRun: false, confirmed: false }, "scan");
  const packs = opts.packs ?? [];
  const link = await negotiate(opts.adapter, opts.vinHint);
  try {
    const vin = await asciiVin(link);
    if (vin) await cache.set(vin, link.profile);
    const names = table(opts.make || "gm");
    const found = await sweep(link);
    const bus = link.profile.bus;
    const modules: PublicModule[] = [];
    for (const mod of found) {
      const stored = parseDtcs(await link.request(new Uint8Array([0x03]), 500, mod.req), bus);
      const pending = parseDtcs(await link.request(new Uint8Array([0x07]), 500, mod.req), bus);
      const permanent = parseDtcs(await link.request(new Uint8Array([0x0A]), 500, mod.req), bus);
      const frame = stored.length ? await freeze(link, mod.req) : null;
      const key = mod.req.toString(16).toUpperCase();
      const codes = [
        ...stored.map((code) => row(code, "stored", packs, frame && frame.code === code ? frame : null)),
        ...pending.map((code) => row(code, "pending", packs, null)),
        ...permanent.map((code) => row(code, "permanent", packs, null))
      ];
      modules.push({
        name: names[key] || mod.id || ("Module " + key),
        address: key,
        id: mod.id,
        codes
      });
    }
    return publicReport({
      adapter: modeLabel(opts.adapter.caps()),
      protocol: link.profile.name,
      vin,
      modules
    });
  } finally {
    await opts.adapter.close();
  }
}

function row(code: string, status: "stored" | "pending" | "permanent", packs: Pack[], frame: { rpm: number | null; load: number | null; coolantF: number | null } | null) {
  const described = describe(code, packs);
  return {
    code,
    status,
    severity: described.severity,
    description: described.text,
    src: described.src,
    freeze: frame
  };
}

export async function detectSim(kind: SimKind): Promise<{ ok: boolean; label: string; chip?: string; firmware?: string }> {
  if (kind === "mini") {
    try {
      await detect(new ScriptedPort("mini"));
      return { ok: false, label: "probe did not reject the mini dongle" };
    } catch (error) {
      return { ok: false, label: error instanceof Error ? error.message : "rejected" };
    }
  }
  const adapter = await detect(new ScriptedPort(kind));
  const caps = adapter.caps();
  await adapter.close();
  return { ok: true, label: modeLabel(caps), chip: caps.chip, firmware: caps.firmware };
}
