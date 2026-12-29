import { accountFromRequest, ensureSchema, json } from "../_lib/shop.js";

const MAX_PAYLOAD = 120000;

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 503);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Sign in first." }, 401);
  const row = await env.DB.prepare(
    "select payload, updated_at from gauge_layouts where account_id = ?",
  ).bind(account.id).first();
  if (!row) return json({ layout: null });
  return json({ layout: safeParse(row.payload), updated_at: row.updated_at });
}

export async function onRequestPut({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 503);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Sign in first." }, 401);
  const body = await request.json().catch(() => ({}));
  const layout = body.layout && typeof body.layout === "object" ? body.layout : null;
  if (!layout || !Array.isArray(layout.gauges)) {
    return json({ error: "Send the gauge layout to save." }, 400);
  }
  const payload = JSON.stringify({
    units: layout.units === "metric" ? "metric" : "imperial",
    preset: String(layout.preset || "custom").slice(0, 80),
    gauges: layout.gauges.slice(0, 24),
    customPids: Array.isArray(layout.customPids) ? layout.customPids.slice(0, 24) : [],
    saved: layout.saved && typeof layout.saved === "object" ? layout.saved : {},
    theme: String(layout.theme || "blackflag").slice(0, 40),
  });
  if (payload.length > MAX_PAYLOAD) return json({ error: "That layout is too large to store." }, 413);
  const updated = new Date().toISOString();
  await env.DB.prepare(
    `insert into gauge_layouts (account_id, payload, updated_at) values (?, ?, ?)
     on conflict(account_id) do update set payload = excluded.payload, updated_at = excluded.updated_at`,
  ).bind(account.id, payload, updated).run();
  return json({ saved: true, updated_at: updated });
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return null; }
}
