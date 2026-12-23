import { accountFromRequest, createReply, ensureSchema, json } from "../../../_lib/shop.js";

export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Create a free account to use the shop." }, 401);
  const id = String(params.id || "");
  if (!/^[a-f0-9]+$/.test(id)) return json({ error: "Not found" }, 404);
  const updated = await createReply(env.DB, account.id, id, await request.json().catch(() => ({})));
  if (updated.error) return json({ error: updated.error }, updated.status || 400);
  return json(updated);
}
