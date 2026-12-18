import { assertReadable, parseHex, toHex, transact } from "./base.js";
import type { Adapter, BytePort, Caps } from "./types.js";

export class StnAdapter implements Adapter {
  private header = "7DF";
  constructor(private port: BytePort, private readonly info: Caps) {}

  caps(): Caps { return this.info; }

  async open(): Promise<void> {
    await transact(this.port, "ATCAF1", 500);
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
    const text = await transact(this.port, toHex(payload), timeoutMs);
    return parseHex(text);
  }
}
