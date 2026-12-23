import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv, type AnySchema } from "ajv";

const schemaDir = join(dirname(fileURLToPath(import.meta.url)), "../../schema");

function readSchema(name: string): AnySchema {
  const schema = JSON.parse(readFileSync(join(schemaDir, name), "utf8")) as AnySchema & { $schema?: string };
  delete schema.$schema;
  return schema;
}

export const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat("date", { type: "string", validate: (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) });

export const manifestSchema = readSchema("manifest.schema.json");
export const dtcSchema = readSchema("dtc.schema.json");
export const pidSchema = readSchema("pid.schema.json");
export const moduleSchema = readSchema("module.schema.json");
export const routineSchema = readSchema("routine.schema.json");
