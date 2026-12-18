import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { loadDir } from "./packs/load.js";
import { detectSim, runScan, simAdapter, type SimKind } from "./session.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../ui");
const packs = join(dirname(fileURLToPath(import.meta.url)), "../packs");

function kindOf(value: string | null): SimKind {
  if (value === "elm" || value === "mini" || value === "stn") return value;
  return "stn";
}

async function handle(url: URL, res: ServerResponse): Promise<void> {
  if (url.pathname === "/api/detect") {
    const body = await detectSim(kindOf(url.searchParams.get("sim")));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
    return;
  }
  if (url.pathname === "/api/scan") {
    const kind = kindOf(url.searchParams.get("sim"));
    if (kind === "mini") {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "known-bad HC-05 mini dongles are rejected at probe" }));
      return;
    }
    const loaded = await loadDir(packs);
    const report = await runScan({ adapter: simAdapter(kind), packs: loaded, make: url.searchParams.get("make") || "gm" });
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(report));
    return;
  }
  const file = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  if (file !== "index.html") {
    res.writeHead(404).end("not found");
    return;
  }
  const html = await readFile(join(root, "index.html"));
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
}

export function startDaemon(port: number): Promise<void> {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    handle(url, res).catch((error: Error) => {
      res.writeHead(500, { "content-type": "text/plain" });
      res.end(error.message);
    });
  });
  const sockets = new WebSocketServer({ server, path: "/ws" });
  sockets.on("connection", (socket) => {
    socket.on("message", (raw) => {
      const text = String(raw);
      let msg: { op?: string; sim?: string };
      try { msg = JSON.parse(text) as { op?: string; sim?: string }; }
      catch { socket.send(JSON.stringify({ error: "bad message" })); return; }
      const sim = kindOf(msg.sim || "stn");
      const job = msg.op === "scan" && sim !== "mini"
        ? loadDir(packs).then((loaded) => runScan({ adapter: simAdapter(sim), packs: loaded }))
        : detectSim(sim);
      job.then((body) => socket.send(JSON.stringify(body))).catch((error: Error) => {
        socket.send(JSON.stringify({ error: error.message }));
      });
    });
  });
  return new Promise((resolve) => {
    server.listen(port, "0.0.0.0", () => resolve());
  });
}
