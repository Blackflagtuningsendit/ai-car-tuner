import { accountFromRequest, ensureSchema, isPublicPath, json, wantsHtml } from "./_lib/shop.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname;
  if (!context.env.DB) {
    if (pathname.startsWith("/api/")) return json({ error: "The shop database is not connected yet." }, 503);
    return new Response("The shop database is not connected yet.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  await ensureSchema(context.env.DB);
  if (isPublicPath(pathname)) return context.next();
  if (pathname === "/api/checkout" && context.request.method === "OPTIONS") return context.next();

  const account = await accountFromRequest(context.request, context.env.DB);
  if (account) {
    context.data.account = account;
    return context.next();
  }

  if (pathname.startsWith("/api/")) {
    return json({ error: "Create a free account to use the shop." }, 401);
  }
  if (wantsHtml(context.request, pathname)) {
    const next = `${pathname}${url.search}`;
    return Response.redirect(`${url.origin}/account.html?next=${encodeURIComponent(next)}`, 302);
  }
  return new Response("Sign in first.", {
    status: 401,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
