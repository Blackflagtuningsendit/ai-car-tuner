export interface Manifest {
  packFormat: 2;
  id: string;
  type: "dtc" | "pid" | "module" | "routine" | "bundle";
  version: string;
  minApp: string;
  maxApp?: string;
  makes: string[];
  models?: string[];
  years?: [number, number];
  regions?: string[];
  license: string;
  source: { kind: string; ref: string; retrieved?: string };
  requires?: { id: string; range: string }[];
  files: { path: string; sha256: string }[];
  signature: string;
  keyId?: string;
}

export interface DTC {
  code: string;
  desc: string;
  severity: "info" | "warn" | "stop";
  src: string;
}

export interface PID {
  pid: string;
  name: string;
  bytes: number;
  src: string;
  scale?: [number, number];
  offset?: number;
  unit?: string;
}

export interface ModuleRow {
  req: string;
  name: string;
  proto: string;
  src: string;
  resp?: string;
}

export interface Routine {
  id: string;
  name: string;
  module: string;
  payload: string;
  expect: string;
  src: string;
  confirm?: boolean;
}

export interface Pack {
  manifest: Manifest;
  dtcs: DTC[];
  pids: PID[];
  modules: ModuleRow[];
  routines: Routine[];
}
