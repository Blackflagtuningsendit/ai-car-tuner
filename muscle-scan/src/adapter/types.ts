export type Chip = "stn" | "elm" | "unknown";

export interface Caps {
  chip: Chip;
  firmware: string;
  nativeIsoTp: boolean;
  can29: boolean;
  j1850: boolean;
  monitorAll: boolean;
  maxPayload: number;
}

export interface Adapter {
  open(): Promise<void>;
  close(): Promise<void>;
  caps(): Caps;
  command(cmd: string, timeoutMs?: number): Promise<string>;
  request(payload: Uint8Array, timeoutMs: number, reqId?: number): Promise<Uint8Array | null>;
}

export type Profile =
  | { bus: "can"; rate: 500 | 250; idBits: 11 | 29; name: string }
  | { bus: "kwp"; init: "fast" | "5baud"; name: string }
  | { bus: "iso9141"; init: "5baud"; name: string }
  | { bus: "j1850"; variant: "vpw" | "pwm"; name: string };

export interface BytePort {
  write(data: string): Promise<void>;
  readUntil(timeoutMs: number): Promise<string>;
  close(): Promise<void>;
}
