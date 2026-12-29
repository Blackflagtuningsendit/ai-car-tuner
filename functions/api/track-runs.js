import { newId, requireCapability } from "../_lib/entitlements.js";
import { ensureSchema, json } from "../_lib/shop.js";

const KINDS = new Set(["timer", "braking", "gforce"]);
const MAX_PAYLOAD = 80000;

export async function onRequestGet({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "gauges");
  if (gate.response) return gate.response;
  const url = new URL(request.url);
  const kind = String(url.searchParams.get("kind") || "").trim();
  const query = KINDS.has(kind)
    ? `select id, kind, payload, created_at from track_runs where account_id = ? and kind = ? order by created_at desc limit 40`
    : `select id, kind, payload, created_at from track_runs where account_id = ? order by created_at desc limit 40`;
  const stmt = KINDS.has(kind)
    ? env.DB.prepare(query).bind(gate.account.id, kind)
    : env.DB.prepare(query).bind(gate.account.id);
  const { results } = await stmt.all();
  return json({
    runs: (results || []).map((row) => ({
      id: row.id,
      kind: row.kind,
      created_at: row.created_at,
      run: safeParse(row.payload),
    })),
  });
}

export async function onRequestPost({ request, env }) {
  if (env.DB) await ensureSchema(env.DB);
  const gate = await requireCapability(request, env, "gauges");
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => ({}));
  const kind = String(body.kind || "").trim();
  if (!KINDS.has(kind)) return json({ error: "Unknown run type." }, 400);
  const payload = JSON.stringify(body.run || {});
  if (payload.length > MAX_PAYLOAD) return json({ error: "That run is too large to store." }, 413);
  const id = newId();
  const created = new Date().toISOString();
  await env.DB.prepare(
    "insert into track_runs (id, account_id, kind, payload, created_at) values (?, ?, ?, ?, ?)",
  ).bind(id, gate.account.id, kind, payload, created).run();
  return json({ id, kind, created_at: created });
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return {}; }
}
