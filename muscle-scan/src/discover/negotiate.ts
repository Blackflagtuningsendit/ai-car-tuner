import type { Adapter, Profile } from "../adapter/types.js";
import { open, supported, type Link } from "../transport/link.js";
import { cache } from "./cache.js";

export const ORDER: Profile[] = [
  { bus: "can", rate: 500, idBits: 29, name: "GMLAN" },
  { bus: "can", rate: 500, idBits: 11, name: "SAE J2284" },
  { bus: "can", rate: 250, idBits: 29, name: "GMLAN (250)" },
  { bus: "can", rate: 250, idBits: 11, name: "SAE J2284 (250)" },
  { bus: "kwp", init: "fast", name: "ISO 14230" },
  { bus: "kwp", init: "5baud", name: "ISO14230 (5baud)" },
  { bus: "iso9141", init: "5baud", name: "ISO 9141" },
  { bus: "j1850", variant: "vpw", name: "SAE J1850 VPW" },
  { bus: "j1850", variant: "pwm", name: "SAE J1850 PWM" }
];

export async function negotiate(adapter: Adapter, vin?: string): Promise<Link> {
  const attempts: string[] = [];
  if (vin) {
    const cached = await cache.get(vin);
    if (cached) {
      attempts.push("cache");
      try {
        const link = await open(adapter, cached, attempts);
        if (link && await probe(link)) return link;
        if (link) await link.close();
      } catch { /* try the list */ }
    }
  }
  for (const profile of ORDER) {
    if (!supported(adapter.caps(), profile)) {
      attempts.push(profile.name + " skipped");
      continue;
    }
    attempts.push(profile.name);
    const link = await open(adapter, profile, attempts).catch(() => null);
    if (!link) continue;
    const ok = await probe(link).catch(() => false);
    if (ok) {
      if (vin) await cache.set(vin, profile);
      return link;
    }
    await link.close();
  }
  throw new Error("no protocol responded — check ignition, adapter, and pin 16");
}

async function probe(link: Link): Promise<boolean> {
  const response = await link.request(new Uint8Array([0x01, 0x00]), 300).catch(() => null);
  if (!response) return false;
  if (link.capabilities.idBits === 29 && !link.capabilities.nativeIsoTp) return false;
  return response.length >= 6 && response[0] === 0x41;
}
