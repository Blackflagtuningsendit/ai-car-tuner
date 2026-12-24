import { requireCapability } from "../../_lib/entitlements.js";
import { ensureSchema, json } from "../../_lib/shop.js";

export async function onRequestGet({ request, env, params }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "datalogging");
  if (gate.response) return gate.response;
  const row = await env.DB.prepare(
    "select id, name, vehicle, notes, payload, created_at from obd_datalogs where id = ? and account_id = ?",
  ).bind(params.id, gate.account.id).first();
  if (!row) return json({ error: "That log is gone." }, 404);
  return json({
    id: row.id,
    name: row.name,
    vehicle: row.vehicle,
    notes: row.notes,
    created_at: row.created_at,
    payload: safeParse(row.payload),
  });
}

export async function onRequestPost({ request, env, params }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "datalogging");
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => ({}));
  const notes = String(body.notes || "").slice(0, 2000);
  const result = await env.DB.prepare(
    "update obd_datalogs set notes = ? where id = ? and account_id = ?",
  ).bind(notes, params.id, gate.account.id).run();
  if (!result.success) return json({ error: "Could not save the review note." }, 500);
  return json({ id: params.id, notes });
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return []; }
}
