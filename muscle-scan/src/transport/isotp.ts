export function encodeFrames(payload: Uint8Array): Uint8Array[] {
  if (payload.length <= 7) {
    const frame = new Uint8Array(8);
    frame[0] = payload.length;
    frame.set(payload, 1);
    return [frame];
  }
  const frames: Uint8Array[] = [];
  const first = new Uint8Array(8);
  first[0] = 0x10 | (payload.length >> 8);
  first[1] = payload.length & 0xff;
  first.set(payload.subarray(0, 6), 2);
  frames.push(first);
  let off = 6;
  let seq = 1;
  while (off < payload.length) {
    const frame = new Uint8Array(8);
    const n = Math.min(7, payload.length - off);
    frame[0] = 0x20 | (seq & 0x0f);
    frame.set(payload.subarray(off, off + n), 1);
    frames.push(frame);
    off += n;
    seq = (seq + 1) & 0x0f;
  }
  return frames;
}

export function reassemble(frames: Uint8Array[]): Uint8Array {
  if (!frames.length) throw new Error("empty ISO-TP");
  const first = frames[0]!;
  const pci = first[0]! >> 4;
  if (pci === 0) return first.slice(1, 1 + (first[0]! & 0x0f));
  if (pci !== 1) throw new Error("unexpected PCI " + pci);
  const len = ((first[0]! & 0x0f) << 8) | first[1]!;
  const buf = new Uint8Array(len);
  buf.set(first.subarray(2, 8), 0);
  let off = Math.min(6, len);
  let seq = 1;
  for (let i = 1; i < frames.length && off < len; i++) {
    const cf = frames[i]!;
    if ((cf[0]! >> 4) !== 2) continue;
    if ((cf[0]! & 0x0f) !== seq) throw new Error("ISO-TP sequence error");
    const n = Math.min(7, len - off);
    buf.set(cf.subarray(1, 1 + n), off);
    off += n;
    seq = (seq + 1) & 0x0f;
  }
  if (off < len) throw new Error("ISO-TP short");
  return buf;
}
