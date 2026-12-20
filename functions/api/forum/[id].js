import { accountFromRequest, ensureSchema, getThread, json } from "../../_lib/shop.js";

export async function onRequestGet({ request, env, params }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Create a free account to use the shop." }, 401);
  const id = String(params.id || "");
  if (!/^[a-f0-9]+$/.test(id)) return json({ error: "Not found" }, 404);
  const thread = await getThread(env.DB, id);
  if (!thread) return json({ error: "That post is gone." }, 404);
  return json(thread);
}
