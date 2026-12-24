import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import {
  accountForToken,
  checkPassword,
  clearCookie,
  createAccount,
  createSession,
  dropSession,
  findAccount,
  loginProblem,
  normalizeLogin,
  passwordProblem,
  readCookie,
  sessionCookie,
  setStripeCustomer,
} from "./lib/accounts.mjs";
import { openStripePortal } from "./functions/_lib/billing.js";
import { createReply, createThread, getThread, listThreads } from "./lib/forum.mjs";
import { onRequestPost as checkoutPost, onRequestOptions as checkoutOptions } from "./functions/api/checkout.js";
import { migrate } from "./scripts/migrate.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 8780);
const host = process.env.HOST || "0.0.0.0";
const publicFiles = new Set([
  join(root, "index.html"),
  join(root, "account.html"),
  join(root, "account.js"),
  join(root, "shop.css"),
  join(root, "payments.js"),
  join(root, "tools.html"),
  join(root, "unlock-yourself.html"),
  join(root, "diy.html"),
  join(root, "diagnostics.html"),
  join(root, "diagnostics.js"),
  join(root, "forum.html"),
  join(root, "forum.js"),
  join(root, "parts/index.html"),
  join(root, "parts/catalog.css"),
  join(root, "parts/catalog.js"),
  join(root, "parts/affiliate.js"),
  join(root, "desk/icon.svg"),
  join(root, "desk/icon.png"),
  join(root, "desk/logo.svg"),
  join(root, "desk/logo.png"),
  join(root, "desk/blue-eye-wolf.png"),
  join(root, "desk/fonts/GreatVibes-Regular.ttf"),
  join(root, "webmcp.js"),
  join(root, "gauges/index.html"),
  join(root, "gauges/gauges.css"),
  join(root, "gauges/pids.js"),
  join(root, "gauges/sim.js"),
  join(root, "gauges/elm.js"),
  join(root, "gauges/app.js"),
  join(root, "gauges/obd.js"),
  join(root, "gauges/perf.js"),
  join(root, "gauges/workbench.js"),
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".md": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

function secure(req) {
  return req.headers["x-forwarded-proto"] === "https";
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return {}; }
}

async function currentAccount(req) {
  return accountForToken(readCookie(req.headers.cookie, "bf_session"));
}

function loginLocation(req) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
  const next = `${url.pathname}${url.search}`;
  return `/account.html?next=${encodeURIComponent(next)}`;
}

function wantsDocument(req, file) {
  if (file && file.endsWith(".html")) return true;
  const dest = req.headers["sec-fetch-dest"];
  return dest === "document" || dest === "iframe";
}

function sendPageError(res) {
  res.writeHead(500, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shop unavailable — Black Flag Tuning</title>
<link rel="stylesheet" href="/shop.css">
</head>
<body>
<main>
  <p class="eyebrow">Shop</p>
  <h1>This page could not load.</h1>
  <p class="lede">The account service failed. Refresh the page, or open Account and try again.</p>
  <p><a class="btn" href="/account.html">Account</a> · <a href="/">Home</a></p>
</main>
</body>
</html>`);
}

function sendLogin(req, res, file) {
  if (file.endsWith(".html") || req.headers["sec-fetch-dest"] === "document") {
    res.writeHead(302, { location: loginLocation(req), "cache-control": "no-store" });
    res.end();
    return;
  }
  res.writeHead(401, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  res.end("Sign in first.");
}

async function stripePortal(account, origin) {
  if (!account.stripe_customer_id) {
    return { error: "No billing record for this account yet.", status: 404 };
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY || "";
  if (!stripeKey) return { error: "Stripe is not configured yet.", status: 500 };
  return openStripePortal(stripeKey, account.stripe_customer_id, `${origin}/account.html`);
}

async function requireAccount(req, res) {
  const account = await currentAccount(req);
  if (!account) {
    send(res, 401, { error: "Create a free account to use the shop." });
    return null;
  }
  return account;
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
  if (url.pathname === "/api/checkout") {
    let account = null;
    if (req.method !== "OPTIONS") {
      account = await requireAccount(req, res);
      if (!account) return;
    }
    const request = await toRequest(req);
    const handler = req.method === "OPTIONS" ? checkoutOptions : checkoutPost;
    const response = await handler({
      request,
      env: Object.assign({}, process.env, {
        ACCOUNT: account,
        saveStripeCustomer: account ? (customerId) => setStripeCustomer(account.id, customerId) : undefined,
      }),
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
    return;
  }
  if (req.method === "GET" && url.pathname === "/api/me") {
    const account = await currentAccount(req);
    if (!account) return send(res, 401, { error: "Sign in first." });
    return send(res, 200, { login: account.login, email: account.email });
  }
  if (req.method === "POST" && url.pathname === "/api/signup") {
    const body = await readJson(req);
    const login = normalizeLogin(body.login);
    const email = normalizeLogin(body.email || (login.includes("@") ? login : ""));
    const password = String(body.password || "");
    const confirm = String(body.confirm || "");
    const badLogin = loginProblem(login);
    if (badLogin) return send(res, 400, { error: badLogin });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: "Add the email for this account." });
    if (password !== confirm) return send(res, 400, { error: "The two passwords do not match." });
    const badPassword = passwordProblem(password, login, email);
    if (badPassword) return send(res, 400, { error: badPassword });
    const created = await createAccount({ login, email, password });
    if (created.error) return send(res, 409, { error: created.error });
    const token = await createSession(created.id);
    return send(res, 200, { login: created.login, email: created.email }, { "set-cookie": sessionCookie(token, secure(req)) });
  }
  if (req.method === "POST" && url.pathname === "/api/login") {
    const body = await readJson(req);
    const login = normalizeLogin(body.login);
    const account = await findAccount(login);
    const ok = account && await checkPassword(account, String(body.password || ""));
    if (!ok) return send(res, 401, { error: "Username, email, or password is wrong." });
    const token = await createSession(account.id);
    return send(res, 200, { login: account.login, email: account.email }, { "set-cookie": sessionCookie(token, secure(req)) });
  }
  if (req.method === "POST" && url.pathname === "/api/logout") {
    await dropSession(readCookie(req.headers.cookie, "bf_session"));
    return send(res, 200, { ok: true }, { "set-cookie": clearCookie(secure(req)) });
  }
  if (req.method === "POST" && url.pathname === "/api/portal") {
    const account = await currentAccount(req);
    if (!account) return send(res, 401, { error: "Sign in to open billing." });
    const origin = `${secure(req) ? "https" : "http"}://${req.headers.host}`;
    const result = await stripePortal(account, origin);
    return send(res, result.status, result.url ? { url: result.url } : { error: result.error });
  }
  if (url.pathname === "/api/forum" || url.pathname.startsWith("/api/forum/")) {
    const account = await requireAccount(req, res);
    if (!account) return;
    if (req.method === "GET" && url.pathname === "/api/forum") {
      return send(res, 200, { threads: await listThreads(url.searchParams.get("kind") || "") });
    }
    if (req.method === "POST" && url.pathname === "/api/forum") {
      const created = await createThread(account.id, await readJson(req));
      if (created.error) return send(res, 400, { error: created.error });
      return send(res, 200, created);
    }
    const match = url.pathname.match(/^\/api\/forum\/([a-f0-9]+)(?:\/(replies))?$/);
    if (!match) return send(res, 404, { error: "Not found" });
    if (req.method === "GET" && !match[2]) {
      const thread = await getThread(match[1]);
      if (!thread) return send(res, 404, { error: "That post is gone." });
      return send(res, 200, thread);
    }
    if (req.method === "POST" && match[2] === "replies") {
      const updated = await createReply(account.id, match[1], await readJson(req));
      if (updated.error) return send(res, updated.status || 400, { error: updated.error });
      return send(res, 200, updated);
    }
  }
  send(res, 404, { error: "Not found" });
}

async function toRequest(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  return new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
  });
}

function safeFile(urlPath) {
  let path = decodeURIComponent(urlPath.split("?")[0]);
  if (path === "/" || path === "") path = "/index.html";
  if (path.endsWith("/")) path += "index.html";
  let file = normalize(join(root, path.replace(/^\/+/, "")));
  if (!file.startsWith(root)) return "";
  if (file.includes(`${join(root, ".git")}`) || file.includes(`${join(root, ".pglite")}`) || file.includes(`${join(root, "node_modules")}`)) return "";
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if ((!existsSync(file) || !statSync(file).isFile()) && !extname(file)) {
    const html = `${file}.html`;
    if (html.startsWith(root) && existsSync(html) && statSync(html).isFile()) file = html;
  }
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return "";
  return file;
}

async function handler(req, res) {
  try {
    if ((req.url || "").startsWith("/api/")) {
      await handleApi(req, res);
      return;
    }
    const file = safeFile(req.url || "/");
    if (!file) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
      return;
    }
    if (!publicFiles.has(file)) {
      const account = await currentAccount(req);
      if (!account) {
        sendLogin(req, res, file);
        return;
      }
    }
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    createReadStream(file).pipe(res);
  } catch (error) {
    let file = "";
    try { file = safeFile(req.url || "/"); } catch { file = ""; }
    if ((req.url || "").startsWith("/api/")) {
      send(res, 500, { error: "Account service failed." });
      return;
    }
    if (wantsDocument(req, file) || !file) {
      sendPageError(res);
      return;
    }
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
    res.end("This file could not load.");
  }
}

async function start() {
  try {
    await migrate();
  } catch {
    console.error("Database migrate failed.");
  }
  createServer(handler).listen(port, host, () => console.log(`listening on ${host}:${port}`));
}

start();
