const SESSION_MS = 1000 * 60 * 60 * 24 * 14;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME = /^[a-z][a-z0-9_]{2,31}$/;
const KINDS = new Set(["build", "question"]);
const encoder = new TextEncoder();

const PUBLIC_PATHS = new Set([
  "/",
  "/index.html",
  "/404",
  "/404.html",
  "/account",
  "/account.html",
  "/account.js",
  "/shop.css",
  "/payments.js",
  "/tools.html",
  "/unlock-yourself.html",
  "/diy.html",
  "/diagnostics.html",
  "/diagnostics.js",
  "/privacy",
  "/privacy.html",
  "/forum.html",
  "/forum.js",
  "/parts",
  "/parts/",
  "/parts/index.html",
  "/parts/catalog.css",
  "/parts/catalog.js",
  "/parts/affiliate.js",
  "/parts/data/catalog.json",
  "/desk/icon.svg",
  "/desk/icon.png",
  "/desk/logo.svg",
  "/desk/logo.png",
  "/desk/blue-eye-wolf.png",
  "/desk/fonts/GreatVibes-Regular.ttf",
  "/robots.txt",
  "/.well-known/api-catalog",
  "/openapi.json",
  "/api-docs",
  "/api-docs.html",
  "/api/status",
  "/sitemap.xml",
  "/.well-known/oauth-authorization-server",
  "/.well-known/openid-configuration",
  "/.well-known/jwks.json",
  "/.well-known/oauth-protected-resource",
  "/.well-known/agent-card.json",
  "/.well-known/mcp/server-card.json",
  "/.well-known/http-message-signatures-directory",
  "/.well-known/acp.json",
  "/.well-known/ucp",
  "/webmcp.js",
  "/gauges",
  "/gauges/",
  "/gauges/index.html",
  "/gauges/gauges.css",
  "/gauges/pids.js",
  "/gauges/sim.js",
  "/gauges/elm.js",
  "/gauges/app.js",
  "/gauges/obd.js",
  "/gauges/workbench.js",
  "/gauges/perf.js",
  "/gauges/premium.js",
  "/gauges/premium.css",
  "/repair",
  "/repair.html",
  "/repair.js",
  "/repair-data.js",
  "/track",
  "/track/",
  "/track/index.html",
  "/track/track.css",
  "/track/gate.js",
  "/track/sensors.js",
  "/track/timer.html",
  "/track/timer.js",
  "/track/braking.html",
  "/track/braking.js",
  "/track/gforce.html",
  "/track/gforce.js",
]);

const PUBLIC_API = new Set([
  "/api/signup",
  "/api/login",
  "/api/logout",
  "/api/me",
  "/api/stripe-webhook",
  "/api/entitlements",
]);

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

export function normalizeLogin(value) {
  return String(value || "").trim().toLowerCase();
}

export function loginProblem(login) {
  if (EMAIL.test(login) || USERNAME.test(login)) return "";
  return "Use a username of 3 to 32 letters, numbers, or underscores, or use your email.";
}

export function passwordProblem(password, login, email) {
  const value = String(password || "");
  if (value.length < 12) return "Use at least 12 characters.";
  if (!/[a-z]/.test(value)) return "Add a lowercase letter.";
  if (!/[A-Z]/.test(value)) return "Add an uppercase letter.";
  if (!/[0-9]/.test(value)) return "Add a number.";
  if (!/[^A-Za-z0-9]/.test(value)) return "Add a symbol.";
  const lower = value.toLowerCase();
  if (login && lower.includes(String(login).toLowerCase())) return "Leave your username out of the password.";
  if (email && lower.includes(String(email).toLowerCase())) return "Leave your email out of the password.";
  return "";
}

function hex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesFromHex(value) {
  const clean = String(value || "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return hex(new Uint8Array(digest));
}

async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt);
  return `pbkdf2$${hex(salt)}$${hex(hash)}`;
}

async function passwordMatches(password, stored) {
  const [kind, saltHex, hashHex] = String(stored || "").split("$");
  if (kind !== "pbkdf2" || !saltHex || !hashHex) return false;
  const actual = await pbkdf2(password, bytesFromHex(saltHex));
  const expected = bytesFromHex(hashHex);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

export function readCookie(header, name) {
  for (const part of String(header || "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

function cookie(token, secure, maxAge) {
  const bits = [`bf_session=${token}`, "HttpOnly", "Path=/", "SameSite=Lax", `Max-Age=${maxAge}`];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

export function sessionCookie(token, secure) {
  return cookie(token, secure, Math.floor(SESSION_MS / 1000));
}

export function clearCookie(secure) {
  return cookie("", secure, 0);
}

export function isSecure(request) {
  return new URL(request.url).protocol === "https:";
}

export async function ensureSchema(db) {
  await db.batch([
    db.prepare(`create table if not exists accounts (
      id text primary key,
      login text not null unique,
      email text not null unique,
      password_hash text not null,
      stripe_customer_id text,
      created_at text not null
    )`),
    db.prepare(`create table if not exists sessions (
      token_hash text primary key,
      account_id text not null,
      expires_at text not null
    )`),
    db.prepare(`create table if not exists forum_threads (
      id text primary key,
      account_id text not null,
      kind text not null,
      title text not null,
      body text not null,
      created_at text not null
    )`),
    db.prepare(`create table if not exists forum_replies (
      id text primary key,
      thread_id text not null,
      account_id text not null,
      body text not null,
      created_at text not null
    )`),
    db.prepare("create index if not exists forum_threads_created_idx on forum_threads (created_at desc)"),
    db.prepare("create index if not exists forum_replies_thread_idx on forum_replies (thread_id, created_at)"),
    db.prepare(`create table if not exists account_entitlements (
      id text primary key,
      account_id text not null,
      stripe_session_id text not null unique,
      plan_key text not null,
      amount_cents integer not null,
      status text not null,
      created_at text not null,
      expires_at text
    )`),
    db.prepare("create index if not exists account_entitlements_account_idx on account_entitlements (account_id, created_at desc)"),
    db.prepare(`create table if not exists obd_diagnostic_reports (
      id text primary key,
      account_id text not null,
      title text,
      vin text,
      payload text not null,
      created_at text not null
    )`),
    db.prepare("create index if not exists obd_diagnostic_reports_account_idx on obd_diagnostic_reports (account_id, created_at desc)"),
    db.prepare(`create table if not exists obd_datalogs (
      id text primary key,
      account_id text not null,
      name text not null,
      vehicle text,
      payload text not null,
      notes text,
      created_at text not null
    )`),
    db.prepare("create index if not exists obd_datalogs_account_idx on obd_datalogs (account_id, created_at desc)"),
    db.prepare(`create table if not exists tune_vehicles (
      id text primary key,
      account_id text not null,
      name text not null,
      vin text,
      ecu text,
      mods text,
      created_at text not null
    )`),
    db.prepare("create index if not exists tune_vehicles_account_idx on tune_vehicles (account_id, created_at desc)"),
    db.prepare(`create table if not exists tune_revisions (
      id text primary key,
      account_id text not null,
      vehicle_id text,
      status text not null,
      title text not null,
      notes text,
      filename text,
      file_b64 text,
      file_bytes integer,
      datalog_id text,
      created_at text not null,
      updated_at text not null
    )`),
    db.prepare("create index if not exists tune_revisions_account_idx on tune_revisions (account_id, updated_at desc)"),
    db.prepare(`create table if not exists gauge_layouts (
      account_id text primary key,
      payload text not null,
      updated_at text not null
    )`),
    db.prepare(`create table if not exists track_runs (
      id text primary key,
      account_id text not null,
      kind text not null,
      payload text not null,
      created_at text not null
    )`),
    db.prepare("create index if not exists track_runs_account_idx on track_runs (account_id, kind, created_at desc)"),
  ]);
  try {
    await db.prepare("alter table accounts add column stripe_customer_id text").run();
  } catch (error) {
    if (!String(error.message || error).toLowerCase().includes("duplicate column")) throw error;
  }
  await db.prepare(
    "create unique index if not exists accounts_stripe_customer_id_idx on accounts (stripe_customer_id)",
  ).run();
}

export async function accountFromRequest(request, db) {
  const token = readCookie(request.headers.get("cookie"), "bf_session");
  if (!token) return null;
  const row = await db.prepare(
    `select accounts.id, accounts.login, accounts.email, accounts.stripe_customer_id
     from sessions join accounts on accounts.id = sessions.account_id
     where sessions.token_hash = ? and sessions.expires_at > ?`,
  ).bind(await sha256Hex(token), new Date().toISOString()).first();
  return row || null;
}

export async function createAccount(db, { login, email, password }) {
  const id = hex(crypto.getRandomValues(new Uint8Array(12)));
  try {
    await db.prepare(
      "insert into accounts (id, login, email, password_hash, created_at) values (?, ?, ?, ?, ?)",
    ).bind(id, login, email, await hashPassword(password), new Date().toISOString()).run();
  } catch (error) {
    if (String(error.message || error).toLowerCase().includes("unique")) {
      return { error: "That username or email already has an account." };
    }
    throw error;
  }
  return { id, login, email };
}

export async function findAccount(db, login) {
  return db.prepare(
    "select id, login, email, password_hash, stripe_customer_id from accounts where login = ? or email = ?",
  ).bind(login, login).first();
}

export async function setStripeCustomer(db, accountId, customerId) {
  try {
    await db.prepare(
      "update accounts set stripe_customer_id = ? where id = ? and stripe_customer_id is null",
    ).bind(customerId, accountId).run();
  } catch (error) {
    if (!String(error.message || error).toLowerCase().includes("unique")) throw error;
  }
  return db.prepare(
    "select id, login, email, stripe_customer_id from accounts where id = ?",
  ).bind(accountId).first();
}

export async function checkPassword(account, password) {
  return passwordMatches(password, account.password_hash);
}

export async function createSession(db, accountId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + SESSION_MS).toISOString();
  await db.prepare(
    "insert into sessions (token_hash, account_id, expires_at) values (?, ?, ?)",
  ).bind(await sha256Hex(token), accountId, expires).run();
  return token;
}

export async function dropSession(db, token) {
  if (!token) return;
  await db.prepare("delete from sessions where token_hash = ?").bind(await sha256Hex(token)).run();
}

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanBody(value) {
  return String(value || "").replace(/\r\n/g, "\n").trim().slice(0, 4000);
}

export async function listThreads(db, kind) {
  const filter = KINDS.has(kind) ? kind : null;
  const query = filter
    ? `select t.id, t.kind, t.title, t.body, t.created_at, a.login,
              (select count(*) from forum_replies r where r.thread_id = t.id) as replies
       from forum_threads t join accounts a on a.id = t.account_id
       where t.kind = ? order by t.created_at desc limit 100`
    : `select t.id, t.kind, t.title, t.body, t.created_at, a.login,
              (select count(*) from forum_replies r where r.thread_id = t.id) as replies
       from forum_threads t join accounts a on a.id = t.account_id
       order by t.created_at desc limit 100`;
  const stmt = filter ? db.prepare(query).bind(filter) : db.prepare(query);
  const { results } = await stmt.all();
  return results || [];
}

export async function getThread(db, id) {
  const thread = await db.prepare(
    `select t.id, t.kind, t.title, t.body, t.created_at, a.login
     from forum_threads t join accounts a on a.id = t.account_id
     where t.id = ?`,
  ).bind(id).first();
  if (!thread) return null;
  const { results } = await db.prepare(
    `select r.id, r.body, r.created_at, a.login
     from forum_replies r join accounts a on a.id = r.account_id
     where r.thread_id = ? order by r.created_at asc`,
  ).bind(id).all();
  return { ...thread, replies: results || [] };
}

export async function createThread(db, accountId, input) {
  const kind = String(input.kind || "");
  const title = clean(input.title, 120);
  const body = cleanBody(input.body);
  if (!KINDS.has(kind)) return { error: "Pick Builds or Questions." };
  if (title.length < 3) return { error: "Give the post a title." };
  if (!body) return { error: "Write the post." };
  const id = hex(crypto.getRandomValues(new Uint8Array(12)));
  await db.prepare(
    "insert into forum_threads (id, account_id, kind, title, body, created_at) values (?, ?, ?, ?, ?, ?)",
  ).bind(id, accountId, kind, title, body, new Date().toISOString()).run();
  return getThread(db, id);
}

export async function createReply(db, accountId, threadId, input) {
  const thread = await getThread(db, threadId);
  if (!thread) return { error: "That post is gone.", status: 404 };
  const body = cleanBody(input.body);
  if (!body) return { error: "Write a reply.", status: 400 };
  const id = hex(crypto.getRandomValues(new Uint8Array(12)));
  await db.prepare(
    "insert into forum_replies (id, thread_id, account_id, body, created_at) values (?, ?, ?, ?, ?)",
  ).bind(id, threadId, accountId, body, new Date().toISOString()).run();
  return getThread(db, threadId);
}

export function isPublicPath(pathname) {
  if (PUBLIC_PATHS.has(pathname) || PUBLIC_API.has(pathname)) return true;
  if (pathname === "/gauges" || pathname.startsWith("/gauges/")) return true;
  if (pathname === "/diagnostics" || pathname === "/diy" || pathname === "/tools" || pathname === "/unlock-yourself") return true;
  if (pathname === "/repair" || pathname.startsWith("/repair.")) return true;
  if (pathname === "/parts/data/catalog.json") return true;
  if (pathname === "/track" || pathname.startsWith("/track/")) return true;
  if (pathname === "/api/checkout" || pathname.startsWith("/api/")) return false;
  return false;
}

export function wantsHtml(request, pathname) {
  if (pathname.endsWith(".html") || pathname.endsWith("/") || !pathname.includes(".")) return true;
  return request.headers.get("sec-fetch-dest") === "document";
}
