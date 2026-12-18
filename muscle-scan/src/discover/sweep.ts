import type { Link } from "../transport/link.js";

const PHYS_11 = [0x7E0, 0x7E1, 0x7E2, 0x7E3, 0x7E4, 0x7E5, 0x7E6, 0x7E7];
const PHYS_29 = [0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17].map((n) => 0x18DA0000 + (n << 8) + 0xF1);

export interface FoundModule {
  req: number;
  resp: number;
  id: string | null;
  dtcs: string[];
}

export async function sweep(link: Link): Promise<FoundModule[]> {
  const found: FoundModule[] = [];
  const addrs = link.capabilities.idBits === 29 ? PHYS_29 : PHYS_11;
  for (const req of addrs) {
    const response = await link.request(new Uint8Array([0x3E, 0x00]), 60, req).catch(() => null);
    if (!response || response[0] !== 0x7E) continue;
    const resp = link.responderOf(req);
    const id = await identify(link, req).catch(() => null);
    found.push({ req, resp, id, dtcs: [] });
  }
  return found;
}

async function identify(link: Link, req: number): Promise<string | null> {
  const response = await link.request(new Uint8Array([0x09, 0x0A]), 200, req).catch(() => null);
  if (!response || response[0] !== 0x49 || response[1] !== 0x0A) return null;
  let text = "";
  for (let i = 3; i < response.length; i++) {
    const c = response[i]!;
    if (c >= 32 && c < 127) text += String.fromCharCode(c);
  }
  return text.trim() || null;
}

export { PHYS_11, PHYS_29 };
