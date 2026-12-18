import type { BytePort } from "./types.js";

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join("");
}

export function parseHex(text: string): Uint8Array | null {
  const cleaned = text.replace(/SEARCHING\.{0,3}/gi, " ").replace(/>/g, " ");
  if (/NO DATA|UNABLE TO CONNECT|ERROR|\?/i.test(cleaned) && !/[0-9A-F]{2}/i.test(cleaned.replace(/[?\s]/g, ""))) {
    return null;
  }
  const hex = cleaned.replace(/[^0-9A-F]/gi, "");
  if (hex.length < 2 || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function transact(port: BytePort, cmd: string, timeoutMs = 800): Promise<string> {
  await port.write(cmd.replace(/\r?\n/g, "") + "\r");
  const raw = await port.readUntil(timeoutMs);
  return raw.replace(/>/g, "").trim();
}

const REFUSED = new Set([0x10, 0x11, 0x27, 0x28, 0x2e, 0x2f, 0x34, 0x35, 0x36, 0x37]);

export function assertReadable(payload: Uint8Array): void {
  const service = payload[0];
  if (service === undefined || REFUSED.has(service)) {
    const name = service === undefined ? "empty" : service.toString(16).toUpperCase().padStart(2, "0");
    throw new Error("service " + name + " is not a read");
  }
}
