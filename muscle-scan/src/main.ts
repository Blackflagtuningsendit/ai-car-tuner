#!/usr/bin/env node
import { Command } from "commander";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { detect } from "./adapter/detect.js";
import { openSerial } from "./adapter/serial.js";
import { startDaemon } from "./daemon.js";
import { loadDir } from "./packs/load.js";
import { detectSim, runScan, simAdapter, type SimKind } from "./session.js";

const here = dirname(fileURLToPath(import.meta.url));
const packRoot = join(here, "../packs");

function simKind(value: string): SimKind {
  if (value === "stn" || value === "elm" || value === "mini") return value;
  throw new Error("sim is stn, elm, or mini");
}

const program = new Command();
program.name("muscle-scan").description("Read-only OBD scan for an STN2120 or a degraded ELM327");

program.command("detect")
  .option("--sim <kind>", "stn, elm, or mini", "stn")
  .option("--port <path>", "serial device, for example /dev/ttyUSB0")
  .action(async (opts: { sim: string; port?: string }) => {
    if (opts.port) {
      const adapter = await detect(await openSerial(opts.port));
      console.log(JSON.stringify(adapter.caps(), null, 2));
      await adapter.close();
      return;
    }
    const result = await detectSim(simKind(opts.sim));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  });

program.command("scan")
  .option("--sim <kind>", "stn or elm", "stn")
  .option("--make <name>", "gm, ford, or chrysler", "gm")
  .option("--packs <dir>", "pack directory", packRoot)
  .action(async (opts: { sim: string; make: string; packs: string }) => {
    const kind = simKind(opts.sim);
    if (kind === "mini") throw new Error("known-bad HC-05 mini dongles are rejected at probe");
    const packs = await loadDir(opts.packs);
    const report = await runScan({ adapter: simAdapter(kind), make: opts.make, packs });
    console.log(JSON.stringify(report, null, 2));
  });

program.command("packs")
  .argument("[dir]", "pack directory", packRoot)
  .action(async (dir: string) => {
    const packs = await loadDir(dir);
    console.log(packs.map((pack) => pack.manifest.id + "@" + pack.manifest.version).join("\n") || "(none)");
  });

program.command("serve")
  .option("--port <n>", "listen port", process.env.PORT || "8766")
  .action(async (opts: { port: string }) => {
    const port = Number(opts.port);
    await startDaemon(port);
    console.log("muscle-scan listening on " + port);
  });

program.parseAsync(process.argv).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
