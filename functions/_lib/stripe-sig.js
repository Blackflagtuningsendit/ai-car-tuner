const encoder = new TextEncoder();

function hex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hmacSha256Hex(secret, payload) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return hex(new Uint8Array(sig));
}

export function parseStripeSignature(header) {
  const out = { t: "", v1: [] };
  for (const part of String(header || "").split(",")) {
    const [k, ...rest] = part.trim().split("=");
    const value = rest.join("=");
    if (k === "t") out.t = value;
    if (k === "v1" && value) out.v1.push(value);
  }
  return out;
}

export async function stripeSignatureHeader(secret, rawBody, timestamp) {
  const t = String(timestamp);
  const v1 = await hmacSha256Hex(secret, `${t}.${rawBody}`);
  return `t=${t},v1=${v1}`;
}

export async function verifyStripeSignature(rawBody, header, secret, nowMs = Date.now(), toleranceSec = 300) {
  if (!secret) return { ok: false, error: "Webhook secret is not configured." };
  const parsed = parseStripeSignature(header);
  const ts = Number(parsed.t);
  if (!parsed.t || !Number.isFinite(ts) || !parsed.v1.length) {
    return { ok: false, error: "Missing Stripe signature." };
  }
  if (Math.abs(nowMs / 1000 - ts) > toleranceSec) {
    return { ok: false, error: "Stripe signature timestamp is too old." };
  }
  const expected = await hmacSha256Hex(secret, `${parsed.t}.${rawBody}`);
  const match = parsed.v1.some((candidate) => timingSafeEqual(candidate, expected));
  return match ? { ok: true } : { ok: false, error: "Stripe signature did not match." };
}
