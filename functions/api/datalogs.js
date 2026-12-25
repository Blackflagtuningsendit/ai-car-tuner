import { newId, requireCapability } from "../_lib/entitlements.js";
import { ensureSchema, json } from "../_lib/shop.js";

const MAX_PAYLOAD = 400000;

export async function onRequestGet({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "datalogging");
  if (gate.response) return gate.response;
  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
  const { results } = await env.DB.prepare(
    `select id, name, vehicle, notes, payload, created_at from obd_datalogs
     where account_id = ? order by created_at desc limit 80`,
  ).bind(gate.account.id).all();
  let logs = (results || []).map((row) => ({
    id: row.id,
    name: row.name,
    vehicle: row.vehicle,
    notes: row.notes,
    created_at: row.created_at,
    samples: sampleCount(row.payload),
  }));
  if (q) logs = logs.filter((row) => `${row.name} ${row.vehicle} ${row.notes}`.toLowerCase().includes(q));
  return json({ logs });
}

export async function onRequestPost({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "datalogging");
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => ({}));
  const payload = typeof body.payload === "string" ? body.payload : JSON.stringify(body.payload || body.samples || []);
  if (payload.length > MAX_PAYLOAD) return json({ error: "That datalog is too large to store." }, 413);
  const id = newId();
  const name = String(body.name || "Datalog").slice(0, 120);
  await env.DB.prepare(
    "insert into obd_datalogs (id, account_id, name, vehicle, payload, notes, created_at) values (?, ?, ?, ?, ?, ?, ?)",
  ).bind(
    id,
    gate.account.id,
    name,
    String(body.vehicle || "").slice(0, 80),
    payload,
    String(body.notes || "").slice(0, 2000),
    new Date().toISOString(),
  ).run();
  return json({ id, name });
}

function sampleCount(payload) {
  try {
    const data = JSON.parse(payload);
    return Array.isArray(data) ? data.length : Array.isArray(data.samples) ? data.samples.length : 0;
  } catch {
    return 0;
  }
}
