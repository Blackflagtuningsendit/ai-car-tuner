import {
  createAccount,
  createSession,
  ensureSchema,
  isSecure,
  json,
  loginProblem,
  normalizeLogin,
  passwordProblem,
  sessionCookie,
} from "../_lib/shop.js";

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const body = await request.json().catch(() => ({}));
  const login = normalizeLogin(body.login);
  const email = normalizeLogin(body.email || (login.includes("@") ? login : ""));
  const password = String(body.password || "");
  const confirm = String(body.confirm || "");
  const badLogin = loginProblem(login);
  if (badLogin) return json({ error: badLogin }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Add the email for this account." }, 400);
  if (password !== confirm) return json({ error: "The two passwords do not match." }, 400);
  const badPassword = passwordProblem(password, login, email);
  if (badPassword) return json({ error: badPassword }, 400);
  const created = await createAccount(env.DB, { login, email, password });
  if (created.error) return json({ error: created.error }, 409);
  const token = await createSession(env.DB, created.id);
  return json(
    { login: created.login, email: created.email },
    200,
    { "set-cookie": sessionCookie(token, isSecure(request)) },
  );
}
