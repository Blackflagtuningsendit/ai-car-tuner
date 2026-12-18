import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AnySchema } from "ajv";
import { ajv, manifestSchema, dtcSchema, pidSchema, moduleSchema, routineSchema } from "./schema.js";
import type { DTC, Manifest, ModuleRow, PID, Pack, Routine } from "./types.js";

async function loadPack(packDir: string): Promise<Pack> {
  const manifest = await loadJson<Manifest>(join(packDir, "manifest.json"), manifestSchema);
  const dtcs = await loadOptional<DTC>(join(packDir, "dtc.json"), dtcSchema);
  const pids = await loadOptional<PID>(join(packDir, "pid.json"), pidSchema);
  const modules = await loadOptional<ModuleRow>(join(packDir, "module.json"), moduleSchema);
  const routines = await loadOptional<Routine>(join(packDir, "routine.json"), routineSchema);
  return { manifest, dtcs, pids, modules, routines };
}

async function loadDir(dir: string): Promise<Pack[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const packs = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => loadPack(join(dir, entry.name)).catch((err: Error) => ({ error: err.message })))
  );
  return packs.filter((pack): pack is Pack => !("error" in pack));
}

async function loadOptional<T>(path: string, schema: AnySchema): Promise<T[]> {
  try {
    return await loadJson<T[]>(path, schema);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return [];
    throw error;
  }
}

async function loadJson<T>(path: string, schema: AnySchema): Promise<T> {
  const buf = await readFile(path);
  const json = JSON.parse(new TextDecoder().decode(buf)) as unknown;
  const ok = ajv.validate(schema, json);
  if (!ok) throw new Error(ajv.errorsText());
  return json as T;
}

export { loadPack, loadDir };
