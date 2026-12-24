import { newId, requireCapability } from "../_lib/entitlements.js";
import { ensureSchema, json } from "../_lib/shop.js";

const STATUSES = new Set(["stock_backup", "requested", "in_review", "ready", "flashed"]);
const MAX_FILE = 350000;

export async function onRequestGet({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "tune_management");
  if (gate.response) return gate.response;
  const vehicles = await env.DB.prepare(
    "select id, name, vin, ecu, mods, created_at from tune_vehicles where account_id = ? order by created_at desc",
  ).bind(gate.account.id).all();
  const revisions = await env.DB.prepare(
    `select id, vehicle_id, status, title, notes, filename, file_bytes, datalog_id, created_at, updated_at
     from tune_revisions where account_id = ? order by updated_at desc`,
  ).bind(gate.account.id).all();
  return json({ vehicles: vehicles.results || [], revisions: revisions.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "tune_management");
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => ({}));
  const kind = String(body.kind || "revision");
  if (kind === "vehicle") {
    const id = newId();
    const name = String(body.name || "").trim().slice(0, 80);
    if (name.length < 2) return json({ error: "Name the vehicle." }, 400);
    await env.DB.prepare(
      "insert into tune_vehicles (id, account_id, name, vin, ecu, mods, created_at) values (?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      id,
      gate.account.id,
      name,
      String(body.vin || "").slice(0, 32),
      String(body.ecu || "").slice(0, 80),
      String(body.mods || "").slice(0, 2000),
      new Date().toISOString(),
    ).run();
    return json({ id, name });
  }
  const status = STATUSES.has(body.status) ? body.status : "requested";
  const title = String(body.title || "Tune revision").trim().slice(0, 120);
  const fileB64 = String(body.file_b64 || "");
  const fileBytes = fileB64 ? Math.floor(fileB64.length * 0.75) : 0;
  if (fileBytes > MAX_FILE) return json({ error: "That calibration file is too large for the vault." }, 413);
  const id = newId();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `insert into tune_revisions
      (id, account_id, vehicle_id, status, title, notes, filename, file_b64, file_bytes, datalog_id, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    gate.account.id,
    String(body.vehicle_id || "").slice(0, 40) || null,
    status,
    title,
    String(body.notes || "").slice(0, 2000),
    String(body.filename || "").slice(0, 120),
    fileB64 || null,
    fileBytes,
    String(body.datalog_id || "").slice(0, 40) || null,
    now,
    now,
  ).run();
  return json({ id, status, title });
}
