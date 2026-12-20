import { clearCookie, dropSession, ensureSchema, isSecure, json, readCookie } from "../_lib/shop.js";

export async function onRequestPost({ request, env }) {
  if (env.DB) {
    await ensureSchema(env.DB);
    await dropSession(env.DB, readCookie(request.headers.get("cookie"), "bf_session"));
  }
  return json({ ok: true }, 200, { "set-cookie": clearCookie(isSecure(request)) });
}
