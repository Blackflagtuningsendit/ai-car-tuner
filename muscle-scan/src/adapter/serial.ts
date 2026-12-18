import type { BytePort } from "./types.js";

export async function openSerial(path: string, baudRate = 115200): Promise<BytePort> {
  const loaded = await import("serialport") as { SerialPort: new (opts: { path: string; baudRate: number; autoOpen: boolean }) => SerialLike };
  const port = new loaded.SerialPort({ path, baudRate, autoOpen: false });
  await new Promise<void>((resolve, reject) => port.open((err) => (err ? reject(err) : resolve())));
  let buf = "";
  let waiter: ((value: string) => void) | null = null;
  let fail: ((error: Error) => void) | null = null;
  const flush = () => {
    if (!waiter || !buf.includes(">")) return;
    const done = waiter;
    waiter = null;
    fail = null;
    const text = buf;
    buf = "";
    done(text);
  };
  port.on("data", (chunk: Buffer) => {
    buf += chunk.toString("utf8");
    flush();
  });
  return {
    async write(data: string) {
      await new Promise<void>((resolve, reject) => port.write(data, (err) => (err ? reject(err) : resolve())));
    },
    readUntil(timeoutMs: number) {
      return new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
          waiter = null;
          fail = null;
          reject(new Error("adapter timeout"));
        }, timeoutMs);
        waiter = (value) => { clearTimeout(timer); resolve(value); };
        fail = reject;
        flush();
      });
    },
    async close() {
      if (fail) fail(new Error("closed"));
      await new Promise<void>((resolve) => port.close(() => resolve()));
    }
  };
}

interface SerialLike {
  open(cb: (err: Error | null) => void): void;
  write(data: string, cb: (err: Error | null) => void): void;
  on(event: "data", cb: (chunk: Buffer) => void): void;
  close(cb: () => void): void;
}
