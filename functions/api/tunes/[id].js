import { requireCapability } from "../../_lib/entitlements.js";
import { ensureSchema, json } from "../../_lib/shop.js";

const STATUSES = new Set(["stock_backup", "requested", "in_review", "ready", "flashed"]);

export async function onRequestGet({ request, env, params }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "tune_management");
  if (gate.response) return gate.response;
  const url = new URL(request.url);
  const row = await env.DB.prepare(
    `select id, vehicle_id, status, title, notes, filename, file_b64, file_bytes, datalog_id, created_at, updated_at
     from tune_revisions where id = ? and account_id = ?`,
  ).bind(params.id, gate.account.id).first();
  if (!row) return json({ error: "That revision is gone." }, 404);
  if (url.searchParams.get("download") === "1") {
    if (!row.file_b64) return json({ error: "No file is stored on that revision." }, 404);
    const bytes = Uint8Array.from(atob(row.file_b64), (c) => c.charCodeAt(0));
    return new Response(bytes, {
      status: 200,
      headers: {
        "content-type": "application/octet-stream",
        "content-disposition": `attachment; filename="${(row.filename || "tune.bin").replace(/"/g, "")}"`,
        "cache-control": "no-store",
      },
    });
  }
  return json(row);
}

export async function onRequestPost({ request, env, params }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "tune_management");
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => ({}));
  const row = await env.DB.prepare(
    "select id, status, notes, datalog_id from tune_revisions where id = ? and account_id = ?",
  ).bind(params.id, gate.account.id).first();
  if (!row) return json({ error: "That revision is gone." }, 404);
  const status = STATUSES.has(body.status) ? body.status : row.status;
  const notes = body.notes == null ? row.notes : String(body.notes).slice(0, 2000);
  const datalogId = body.datalog_id == null ? row.datalog_id : String(body.datalog_id).slice(0, 40);
  await env.DB.prepare(
    "update tune_revisions set status = ?, notes = ?, datalog_id = ?, updated_at = ? where id = ? and account_id = ?",
  ).bind(status, notes, datalogId || null, new Date().toISOString(), params.id, gate.account.id).run();
  return json({ id: params.id, status, notes, datalog_id: datalogId });
}
