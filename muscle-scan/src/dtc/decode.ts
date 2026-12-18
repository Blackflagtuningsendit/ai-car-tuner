export function decodeDtc(b0: number, b1: number): string {
  const letters = ["P", "C", "B", "U"];
  const letter = letters[(b0 >> 6) & 0x03];
  const d1 = (b0 >> 4) & 0x03;
  const rest = ((b0 & 0x0f) << 8) | b1;
  return letter + d1 + rest.toString(16).toUpperCase().padStart(3, "0");
}

export function severity(code: string): "stop" | "warn" | "info" {
  if (/^P0(3|4|5|7)/.test(code)) return "stop";
  if (/^P0(1|2)/.test(code)) return "warn";
  if (/^U/.test(code)) return "warn";
  return "info";
}

export function parseDtcs(raw: Uint8Array | null, bus: string): string[] {
  if (!raw || raw.length < 2) return [];
  const positive = raw[0]! - 0x40;
  if (positive !== 0x03 && positive !== 0x07 && positive !== 0x0A) return [];
  let i = bus === "can" ? 2 : 1;
  const out: string[] = [];
  for (; i + 1 < raw.length; i += 2) {
    if (raw[i] === 0 && raw[i + 1] === 0) continue;
    out.push(decodeDtc(raw[i]!, raw[i + 1]!));
  }
  return out;
}
