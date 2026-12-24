import { accountFromRequest, ensureSchema, isPublicPath, json, wantsHtml } from "./_lib/shop.js";
import { addVaryAccept, htmlToMarkdown, wantsMarkdown } from "./_lib/markdown.js";

async function finish(context, response) {
  const request = context.request;
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  const type = response.headers.get("content-type") || "";
  if (!type.toLowerCase().includes("text/html") || response.status >= 300) return response;
  if (wantsMarkdown(request)) {
    const html = await response.text();
    const headers = new Headers(response.headers);
    headers.set("content-type", "text/markdown; charset=utf-8");
    headers.delete("content-length");
    headers.delete("etag");
    const markdown = htmlToMarkdown(html, request.url);
    headers.set("x-markdown-tokens", String(markdown.trim().split(/\s+/).length));
    return addVaryAccept(new Response(request.method === "HEAD" ? null : markdown, { status: response.status, headers }));
  }
  return addVaryAccept(response);
}

export async function onRequest(context) {
  return finish(context, await route(context));
}

async function route(context) {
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
    return Response.redirect(`${url.origin}/account?next=${encodeURIComponent(next)}`, 302);
  }
  return new Response("Sign in first.", {
    status: 401,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
