import type { Link } from "../transport/link.js";
import { decodeDtc } from "./decode.js";

export interface FreezeFrame {
  code: string;
  rpm: number | null;
  load: number | null;
  coolantF: number | null;
}

export async function freeze(link: Link, req: number): Promise<FreezeFrame | null> {
  const head = await link.request(new Uint8Array([0x02, 0x02, 0x00]), 500, req).catch(() => null);
  if (!head || head[0] !== 0x42 || head.length < 4) return null;
  if (head[2] === 0 && head[3] === 0) return null;
  const code = decodeDtc(head[2]!, head[3]!);
  const rpmRaw = await link.request(new Uint8Array([0x02, 0x0C, 0x00]), 500, req).catch(() => null);
  const loadRaw = await link.request(new Uint8Array([0x02, 0x04, 0x00]), 500, req).catch(() => null);
  const ectRaw = await link.request(new Uint8Array([0x02, 0x05, 0x00]), 500, req).catch(() => null);
  const frame: FreezeFrame = { code, rpm: null, load: null, coolantF: null };
  if (rpmRaw && rpmRaw[0] === 0x42 && rpmRaw.length >= 4) frame.rpm = ((rpmRaw[2]! * 256) + rpmRaw[3]!) / 4;
  if (loadRaw && loadRaw[0] === 0x42 && loadRaw.length >= 3) frame.load = loadRaw[2]! * 100 / 255;
  if (ectRaw && ectRaw[0] === 0x42 && ectRaw.length >= 3) frame.coolantF = (ectRaw[2]! - 40) * 9 / 5 + 32;
  return frame;
}
