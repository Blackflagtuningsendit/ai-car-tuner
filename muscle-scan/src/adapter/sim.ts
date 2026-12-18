import type { BytePort } from "./types.js";
import { encodeFrames } from "../transport/isotp.js";

const VIN = "1BFSCAN0SIM000001";

type ChipKind = "stn" | "elm" | "mini";

function payloadOf(cmd: string, elm: boolean): Uint8Array | null {
  const hex = cmd.replace(/[^0-9A-F]/gi, "");
  if (hex.length < 2 || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  if (!elm) return bytes;
  const pci = bytes[0]! >> 4;
  if (pci !== 0) return null;
  const len = bytes[0]! & 0x0f;
  return bytes.slice(1, 1 + len);
}

function busAllows(state: { proto: string; header: string; bus?: string }, which: "11" | "29"): boolean {
  return (state.bus ?? "11") === which;
}

function reply(state: { proto: string; header: string; bus?: string }, payload: Uint8Array, elm: boolean): string {
  const mode = payload[0];
  const pid = payload[1];
  const header = state.header.toUpperCase();
  const physical = header !== "7DF" && header !== "18DB33F1";
  const ok11 = state.proto === "ATSP6" && busAllows(state, "11");
  const ok29 = state.proto === "ATSP7" && busAllows(state, "29");
  if (!ok11 && !ok29) return "NO DATA";
  if (mode === 0x01 && pid === 0x00) return frame(elm, new Uint8Array([0x41, 0x00, 0xbe, 0x3f, 0xa8, 0x13]));
  if (mode === 0x3e) {
    const hit11 = header === "7E0" || header === "7E1";
    const hit29 = header === "18DA10F1" || header === "18DA11F1";
    if ((ok11 && hit11) || (ok29 && hit29)) return frame(elm, new Uint8Array([0x7e, 0x00]));
    return "NO DATA";
  }
  if (mode === 0x09 && pid === 0x02) {
    const body = [0x49, 0x02, 0x01];
    for (let i = 0; i < VIN.length; i++) body.push(VIN.charCodeAt(i));
    return frame(elm, Uint8Array.from(body), true);
  }
  if (mode === 0x09 && pid === 0x0a) {
    const name = header === "7E1" || header === "18DA11F1" ? "TCM" : "ECM";
    if (physical && header !== "7E0" && header !== "7E1" && header !== "18DA10F1" && header !== "18DA11F1") return "NO DATA";
    const body = [0x49, 0x0a, 0x01, ...Array.from(name).map((c) => c.charCodeAt(0))];
    return frame(elm, Uint8Array.from(body));
  }
  if (mode === 0x03) {
    if (header === "7E1" || header === "18DA11F1") return frame(elm, new Uint8Array([0x43, 0x01, 0x07, 0x00]));
    if (!physical || header === "7E0" || header === "18DA10F1") return frame(elm, new Uint8Array([0x43, 0x02, 0x03, 0x00, 0x04, 0x20]));
    return "NO DATA";
  }
  if (mode === 0x07) {
    if (header === "7E1" || header === "18DA11F1") return frame(elm, new Uint8Array([0x47, 0x00]));
    return frame(elm, new Uint8Array([0x47, 0x01, 0x01, 0x71]));
  }
  if (mode === 0x0a) {
    if (header === "7E1" || header === "18DA11F1") return frame(elm, new Uint8Array([0x4a, 0x00]));
    return frame(elm, new Uint8Array([0x4a, 0x01, 0x04, 0x20]));
  }
  if (mode === 0x02 && pid === 0x02) return frame(elm, new Uint8Array([0x42, 0x02, 0x03, 0x00]));
  if (mode === 0x02 && pid === 0x0c) return frame(elm, new Uint8Array([0x42, 0x0c, 0x1c, 0x20]));
  if (mode === 0x02 && pid === 0x04) return frame(elm, new Uint8Array([0x42, 0x04, 0x57]));
  if (mode === 0x02 && pid === 0x05) return frame(elm, new Uint8Array([0x42, 0x05, 0x80]));
  if (mode === 0x01 && pid === 0x0c) return frame(elm, new Uint8Array([0x41, 0x0c, 0x0c, 0x80]));
  return "NO DATA";
}

function frame(elm: boolean, payload: Uint8Array, multi = false): string {
  if (!elm) return Array.from(payload).map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join("");
  const frames = encodeFrames(payload);
  if (!multi || frames.length === 1) return Array.from(frames[0]!).map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join("");
  return "MULTI:" + frames.map((f) => Array.from(f).map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join("")).join("\n");
}

export class ScriptedPort implements BytePort {
  private pending = "";
  private multi: string[] = [];
  readonly log: string[] = [];
  private state: { proto: string; header: string; bus: "11" | "29" } = { proto: "", header: "7DF", bus: "11" };

  constructor(private kind: ChipKind, bus: "11" | "29" = "11") {
    this.state.bus = bus;
  }

  async write(data: string): Promise<void> {
    const cmd = data.replace(/\r/g, "").trim().toUpperCase();
    this.log.push(cmd);
    this.pending = this.answer(cmd);
  }

  async readUntil(): Promise<string> {
    return this.pending + "\r>";
  }

  async close(): Promise<void> {}

  private answer(cmd: string): string {
    if (cmd === "ATZ") return this.kind === "stn" ? "STN2120 v5.6.0" : this.kind === "mini" ? "ELM327 v1.5" : "ELM327 v2.1";
    if (cmd === "ATE0" || cmd === "ATL0" || cmd === "ATH1" || cmd === "ATCAF0" || cmd === "ATCAF1") return "OK";
    if (cmd === "ATI") return this.kind === "stn" ? "STN2120 v5.6.0" : this.kind === "mini" ? "ELM327 v1.5" : "ELM327 v2.1";
    if (cmd === "STI") return this.kind === "stn" ? "STN2120" : "?";
    if (cmd.startsWith("ATSP")) {
      this.state.proto = cmd;
      if (this.kind !== "stn" && (cmd === "ATSP7" || cmd === "ATSP9" || cmd === "ATSP1" || cmd === "ATSP2")) return "OK";
      return "OK";
    }
    if (cmd.startsWith("ATSH")) {
      this.state.header = cmd.slice(4);
      return "OK";
    }
    if (cmd === "300000" && this.multi.length) {
      const rest = this.multi.join("\n");
      this.multi = [];
      return rest;
    }
    const elm = this.kind !== "stn";
    const payload = payloadOf(cmd, elm);
    if (!payload) return "?";
    const text = reply(this.state, payload, elm);
    if (text.startsWith("MULTI:")) {
      const lines = text.slice(6).split("\n");
      this.multi = lines.slice(1);
      return lines[0]!;
    }
    return text;
  }
}
