import { newId, requireCapability } from "../_lib/entitlements.js";
import { ensureSchema, json } from "../_lib/shop.js";

const MAX_PAYLOAD = 200000;

export async function onRequestGet({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "diagnostics");
  if (gate.response) return gate.response;
  const { results } = await env.DB.prepare(
    `select id, title, vin, payload, created_at from obd_diagnostic_reports
     where account_id = ? order by created_at desc limit 50`,
  ).bind(gate.account.id).all();
  const reports = (results || []).map((row) => ({
    id: row.id,
    title: row.title,
    vin: row.vin,
    created_at: row.created_at,
    report: safeParse(row.payload),
  }));
  return json({ reports });
}

export async function onRequestPost({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "diagnostics");
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => ({}));
  const payload = JSON.stringify(body.report || body);
  if (payload.length > MAX_PAYLOAD) return json({ error: "That scan report is too large to store." }, 413);
  const id = newId();
  const title = String(body.title || "OBD scan").slice(0, 120);
  const vin = String(body.vin || body.report?.vin || "").slice(0, 32);
  await env.DB.prepare(
    "insert into obd_diagnostic_reports (id, account_id, title, vin, payload, created_at) values (?, ?, ?, ?, ?, ?)",
  ).bind(id, gate.account.id, title, vin, payload, new Date().toISOString()).run();
  return json({ id, title, vin });
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return {}; }
}
