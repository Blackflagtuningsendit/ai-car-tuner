import { accountFromRequest, createThread, ensureSchema, json, listThreads } from "../_lib/shop.js";

async function requireAccount(request, env) {
  if (!env.DB) return { error: json({ error: "The shop database is not connected yet." }, 500) };
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return { error: json({ error: "Create a free account to use the shop." }, 401) };
  return { account };
}

export async function onRequestGet({ request, env }) {
  const gate = await requireAccount(request, env);
  if (gate.error) return gate.error;
  const kind = new URL(request.url).searchParams.get("kind") || "";
  return json({ threads: await listThreads(env.DB, kind) });
}

export async function onRequestPost({ request, env }) {
  const gate = await requireAccount(request, env);
  if (gate.error) return gate.error;
  const created = await createThread(env.DB, gate.account.id, await request.json().catch(() => ({})));
  if (created.error) return json({ error: created.error }, 400);
  return json(created);
}
