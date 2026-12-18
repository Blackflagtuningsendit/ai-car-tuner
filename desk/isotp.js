/* ISO-TP (ISO 15765-2) framing for a frame transport. The page does not call this. */

function IsoTp(transport, txId, rxId) {
  this.t = transport;
  this.txId = txId;
  this.rxId = rxId;
}

IsoTp.prototype.send = async function (payload) {
  const len = payload.length;
  if (len <= 7) {
    const frame = new Uint8Array(8);
    frame[0] = len;
    frame.set(payload, 1);
    await this.t.send(this.txId, frame);
    return;
  }
  const first = new Uint8Array(8);
  first[0] = 0x10 | (len >> 8);
  first[1] = len & 0xff;
  first.set(payload.subarray(0, 6), 2);
  await this.t.send(this.txId, first);
  let flow = await this._waitFc();
  let off = 6;
  let seq = 1;
  let sinceFc = 0;
  while (off < len) {
    const n = Math.min(7, len - off);
    const cf = new Uint8Array(8);
    cf[0] = 0x20 | (seq & 0x0f);
    cf.set(payload.subarray(off, off + n), 1);
    await this.t.send(this.txId, cf);
    off += n;
    seq = (seq + 1) & 0x0f;
    sinceFc++;
    if (flow.bs && sinceFc >= flow.bs && off < len) {
      flow = await this._waitFc();
      sinceFc = 0;
    }
    if (flow.stmin) await new Promise((resolve) => setTimeout(resolve, flow.stmin));
  }
};

IsoTp.prototype.recv = async function (timeoutMs) {
  const frame = await this.t.read(this.rxId, timeoutMs);
  const pci = frame[0] >> 4;
  if (pci === 0) return frame.slice(1, 1 + (frame[0] & 0x0f));
  if (pci !== 1) throw new Error("unexpected PCI " + pci);
  const len = ((frame[0] & 0x0f) << 8) | frame[1];
  const buf = new Uint8Array(len);
  buf.set(frame.subarray(2, 8), 0);
  let off = 6;
  let seq = 1;
  await this.t.send(this.txId, new Uint8Array([0x30, 0x00, 0x00]));
  while (off < len) {
    const cf = await this.t.read(this.rxId, timeoutMs);
    if ((cf[0] >> 4) !== 2) continue;
    if ((cf[0] & 0x0f) !== seq) throw new Error("ISO-TP sequence error");
    const n = Math.min(7, len - off);
    buf.set(cf.subarray(1, 1 + n), off);
    off += n;
    seq = (seq + 1) & 0x0f;
  }
  return buf;
};

IsoTp.prototype._waitFc = async function () {
  const frame = await this.t.read(this.rxId, 1000);
  if ((frame[0] >> 4) !== 3) throw new Error("expected flow control");
  if ((frame[0] & 0x0f) === 2) throw new Error("flow control overflow");
  return { bs: frame[1], stmin: frame[2] & 0x7f };
};
