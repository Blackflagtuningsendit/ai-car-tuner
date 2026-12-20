import {
  checkPassword,
  createSession,
  ensureSchema,
  findAccount,
  isSecure,
  json,
  normalizeLogin,
  sessionCookie,
} from "../_lib/shop.js";

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const body = await request.json().catch(() => ({}));
  const account = await findAccount(env.DB, normalizeLogin(body.login));
  const ok = account && await checkPassword(account, String(body.password || ""));
  if (!ok) return json({ error: "Username, email, or password is wrong." }, 401);
  const token = await createSession(env.DB, account.id);
  return json(
    { login: account.login, email: account.email },
    200,
    { "set-cookie": sessionCookie(token, isSecure(request)) },
  );
}
