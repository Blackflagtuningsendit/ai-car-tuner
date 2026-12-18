import type { Adapter, Caps, Profile } from "../adapter/types.js";

const ATSP: Record<string, string> = {
  "can:500:29": "ATSP7",
  "can:500:11": "ATSP6",
  "can:250:29": "ATSP9",
  "can:250:11": "ATSP8",
  "kwp:fast": "ATSP5",
  "kwp:5baud": "ATSP4",
  "iso9141:5baud": "ATSP3",
  "j1850:vpw": "ATSP2",
  "j1850:pwm": "ATSP1"
};

export function profileKey(p: Profile): string {
  if (p.bus === "can") return "can:" + p.rate + ":" + p.idBits;
  if (p.bus === "kwp") return "kwp:" + p.init;
  if (p.bus === "iso9141") return "iso9141:" + p.init;
  return "j1850:" + p.variant;
}

export interface LinkCaps extends Caps {
  idBits: number;
}

export interface Link {
  profile: Profile;
  capabilities: LinkCaps;
  attempts: string[];
  request(payload: Uint8Array, timeoutMs: number, req?: number, resp?: number): Promise<Uint8Array | null>;
  responderOf(req: number): number;
  close(): Promise<void>;
}

export function supported(caps: Caps, profile: Profile): boolean {
  if (profile.bus === "can" && profile.idBits === 29 && !caps.can29) return false;
  if (profile.bus === "j1850" && !caps.j1850) return false;
  return true;
}

export async function open(adapter: Adapter, profile: Profile, attempts: string[]): Promise<Link | null> {
  const caps = adapter.caps();
  if (!supported(caps, profile)) return null;
  const cmd = ATSP[profileKey(profile)];
  if (!cmd) return null;
  await adapter.open();
  const text = await adapter.command(cmd, 1500);
  if (/UNABLE|\?/i.test(text) && !/OK/i.test(text)) return null;
  const idBits = profile.bus === "can" ? profile.idBits : 11;
  return {
    profile,
    capabilities: { ...caps, idBits },
    attempts,
    async request(payload, timeoutMs, req) {
      return adapter.request(payload, timeoutMs, req);
    },
    responderOf(req: number) {
      if (idBits === 29) {
        const dest = (req >> 8) & 0xff;
        return 0x18DA0000 | (0xF1 << 8) | dest;
      }
      return (req + 8) & 0x7ff;
    },
    async close() { /* the serial port stays open across protocol attempts */ }
  };
}
