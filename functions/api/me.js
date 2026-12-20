import { accountFromRequest, ensureSchema, json } from "../_lib/shop.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Sign in first." }, 401);
  return json({ login: account.login, email: account.email });
}
