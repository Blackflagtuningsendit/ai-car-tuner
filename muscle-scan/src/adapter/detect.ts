import { transact } from "./base.js";
import { ElmAdapter } from "./elm.js";
import { StnAdapter } from "./stn.js";
import type { Adapter, BytePort, Caps } from "./types.js";

export class RejectedAdapter extends Error {}

export interface Identity {
  kind: "stn" | "elm" | "reject";
  firmware: string;
  reason?: string;
}

export function classify(ati: string, sti: string): Identity {
  const blob = (ati + "\n" + sti).trim();
  const firmware = ati.replace(/\s+/g, " ").trim() || blob;
  if (/HC-?05|MINI\s*ELM|ELM327\s+v1\.5\b/i.test(blob)) {
    return {
      kind: "reject",
      firmware,
      reason: "rejected: HC-05 mini ELM327. This probe matches a known-bad dongle."
    };
  }
  if (/STN/i.test(blob)) return { kind: "stn", firmware };
  if (/ELM327/i.test(blob)) return { kind: "elm", firmware };
  return { kind: "reject", firmware, reason: "rejected: adapter did not identify as STN or ELM" };
}

export function capsFor(identity: Identity): Caps {
  if (identity.kind === "stn") {
    return {
      chip: "stn",
      firmware: identity.firmware,
      nativeIsoTp: true,
      can29: true,
      j1850: true,
      monitorAll: true,
      maxPayload: 4095
    };
  }
  return {
    chip: "elm",
    firmware: identity.firmware,
    nativeIsoTp: false,
    can29: false,
    j1850: false,
    monitorAll: false,
    maxPayload: 7
  };
}

export function modeLabel(caps: Caps): string {
  if (caps.chip === "stn" && caps.nativeIsoTp) {
    return "Full mode. STN2120: native ISO-TP, 29-bit GMLAN, and J1850.";
  }
  return "Degraded mode. ELM327 clone: software framing. 29-bit GMLAN and J1850 stay off.";
}

export async function detect(port: BytePort): Promise<Adapter> {
  await transact(port, "ATZ", 2000);
  await transact(port, "ATE0", 600);
  await transact(port, "ATL0", 600);
  const ati = await transact(port, "ATI", 800);
  const sti = await transact(port, "STI", 800).catch(() => "?");
  const identity = classify(ati, sti);
  if (identity.kind === "reject") throw new RejectedAdapter(identity.reason || "rejected");
  if (identity.kind === "stn") return new StnAdapter(port, capsFor(identity));
  return new ElmAdapter(port, capsFor(identity));
}
