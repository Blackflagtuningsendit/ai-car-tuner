import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { sql } from "./db.mjs";

const scrypt = promisify(scryptCb);
const SESSION_MS = 1000 * 60 * 60 * 24 * 14;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME = /^[a-z][a-z0-9_]{2,31}$/;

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

export function normalizeLogin(value) {
  return String(value || "").trim().toLowerCase();
}

export function loginProblem(login) {
  if (EMAIL.test(login)) return "";
  if (USERNAME.test(login)) return "";
  return "Use a username of 3 to 32 letters, numbers, or underscores, or use your email.";
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 32);
  return `scrypt$${salt}$${Buffer.from(hash).toString("hex")}`;
}

async function passwordMatches(password, stored) {
  const [kind, salt, hex] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hex) return false;
  const hash = Buffer.from(await scrypt(password, salt, 32));
  const expected = Buffer.from(hex, "hex");
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}

function tokenHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createAccount({ login, email, password }) {
  const id = randomBytes(12).toString("hex");
  const passwordHash = await hashPassword(password);
  try {
    await sql(
      "insert into accounts (id, login, email, password_hash) values ($1, $2, $3, $4)",
      [id, login, email, passwordHash],
    );
  } catch (error) {
    if (String(error.message || error).includes("unique") || error.code === "23505") {
      return { error: "That username or email already has an account." };
    }
    throw error;
  }
  return { id, login, email };
}

export async function findAccount(login) {
  const rows = await sql(
    "select id, login, email, password_hash, stripe_customer_id from accounts where login = $1 or email = $1",
    [login],
  );
  return rows[0] || null;
}

export async function setStripeCustomer(accountId, customerId) {
  try {
    await sql(
      "update accounts set stripe_customer_id = $1 where id = $2 and stripe_customer_id is null",
      [customerId, accountId],
    );
  } catch (error) {
    if (String(error.message || error).includes("unique") || error.code === "23505") {
      const rows = await sql(
        "select id, login, email, stripe_customer_id from accounts where id = $1",
        [accountId],
      );
      return rows[0] || null;
    }
    throw error;
  }
  const rows = await sql(
    "select id, login, email, stripe_customer_id from accounts where id = $1",
    [accountId],
  );
  return rows[0] || null;
}

export async function checkPassword(account, password) {
  return passwordMatches(password, account.password_hash);
}

export async function createSession(accountId) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_MS).toISOString();
  await sql(
    "insert into sessions (token_hash, account_id, expires_at) values ($1, $2, $3)",
    [tokenHash(token), accountId, expires],
  );
  return token;
}

export async function accountForToken(token) {
  if (!token) return null;
  const rows = await sql(
    `select accounts.id, accounts.login, accounts.email, accounts.stripe_customer_id
     from sessions join accounts on accounts.id = sessions.account_id
     where sessions.token_hash = $1 and sessions.expires_at > now()`,
    [tokenHash(token)],
  );
  return rows[0] || null;
}

export async function dropSession(token) {
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [tokenHash(token)]);
}

export function readCookie(header, name) {
  const parts = String(header || "").split(";");
  for (const part of parts) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

export function sessionCookie(token, secure) {
  const bits = [
    `bf_session=${token}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${Math.floor(SESSION_MS / 1000)}`,
  ];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

export function clearCookie(secure) {
  const bits = ["bf_session=", "HttpOnly", "Path=/", "SameSite=Lax", "Max-Age=0"];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}
