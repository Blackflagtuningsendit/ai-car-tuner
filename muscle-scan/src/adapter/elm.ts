import { assertReadable, parseHex, toHex, transact } from "./base.js";
import { encodeFrames, reassemble } from "../transport/isotp.js";
import type { Adapter, BytePort, Caps } from "./types.js";

function hexLines(text: string): Uint8Array[] {
  return text.split(/[\r\n]+/).map((line) => parseHex(line)).filter((row): row is Uint8Array => !!row && row.length > 0);
}

export class ElmAdapter implements Adapter {
  private header = "7DF";
  constructor(private port: BytePort, private readonly info: Caps) {}

  caps(): Caps { return this.info; }

  async open(): Promise<void> {
    await transact(this.port, "ATCAF0", 500);
    await transact(this.port, "ATH1", 500);
  }

  async close(): Promise<void> {
    await this.port.close();
  }

  command(cmd: string, timeoutMs?: number): Promise<string> {
    return transact(this.port, cmd, timeoutMs);
  }

  async request(payload: Uint8Array, timeoutMs: number, reqId?: number): Promise<Uint8Array | null> {
    assertReadable(payload);
    if (reqId !== undefined) {
      const header = reqId.toString(16).toUpperCase();
      if (header !== this.header) {
        await transact(this.port, "ATSH" + header, 400);
        this.header = header;
      }
    }
    const frames = encodeFrames(payload);
    const first = await transact(this.port, toHex(frames[0]!), timeoutMs);
    if (/NO DATA|UNABLE/i.test(first)) return null;
    let gathered = hexLines(first);
    if (gathered[0] && (gathered[0][0]! >> 4) === 1) {
      const rest = await transact(this.port, "300000", timeoutMs);
      gathered = gathered.concat(hexLines(rest));
    }
    if (!gathered.length) return null;
    return reassemble(gathered);
  }
}
