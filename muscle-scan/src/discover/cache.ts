import type { Profile } from "../adapter/types.js";

const mem = new Map<string, Profile>();

export const cache = {
  async get(vin: string): Promise<Profile | null> {
    return mem.get(vin) ?? null;
  },
  async set(vin: string, profile: Profile): Promise<void> {
    mem.set(vin, profile);
  },
  clear(): void {
    mem.clear();
  }
};
