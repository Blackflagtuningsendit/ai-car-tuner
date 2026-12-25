/**
 * Stripe Checkout for Black Flag — same Stripe account as YourNightPages.
 * Set STRIPE_SECRET_KEY in Cloudflare Pages → Settings → Environment variables.
 */
import { customerForAccount } from "../_lib/billing.js";
import { grantGodCode } from "../_lib/entitlements.js";
import { accountFromRequest, ensureSchema, setStripeCustomer } from "../_lib/shop.js";

const PLANS = {
  gauges_pro: { name: "Black Flag — Live gauges and timers", amount: 1000, mode: "payment" },
  obd_diagnostics: { name: "Black Flag — OBD-II diagnostics", amount: 2000, mode: "payment" },
  obd_datalogging: { name: "Black Flag — Cloud datalogging", amount: 2000, mode: "payment" },
  obd_tunes: { name: "Black Flag — Tune management", amount: 2000, mode: "payment" },
  desk: { name: "Black Flag — Desk", amount: 5000, mode: "payment" },
  log: { name: "Black Flag — Log review", amount: 17500, mode: "payment" },
  street: { name: "Black Flag — Street file", amount: 49500, mode: "payment" },
  sendit: { name: "Black Flag — Send It", amount: 79500, mode: "payment" },
  revision: { name: "Black Flag — Extra revision", amount: 12500, mode: "payment" },
  shopday: { name: "Black Flag — Shop day", amount: 115000, mode: "payment" },
  pack50: { name: "Black Flag — 50-file pack", amount: 1750000, mode: "payment" },
  pack100: { name: "Black Flag — 100-file pack", amount: 2750000, mode: "payment" },
  pack250: { name: "Black Flag — 250-file pack", amount: 4950000, mode: "payment" },
  unlimited: { name: "Black Flag — Unlimited seat (1 year)", amount: 750000, mode: "payment" },
  partner_standard: { name: "Black Flag — Partner Standard (1 year)", amount: 29500, mode: "payment" },
  partner_premium: { name: "Black Flag — Partner Premium (1 year)", amount: 79500, mode: "payment" },
  manufacturer: { name: "Black Flag — Manufacturer sponsor (1 year)", amount: 450000, mode: "payment" }
};

const SHOP_HOSTS = new Set([
  "blackflagtuning.com",
  "www.blackflagtuning.com",
  "blackflagtuning.pages.dev"
]);

function shopOrigin(value, requestOrigin) {
  if (!value) return "";
  let url;
  try { url = new URL(value); } catch { return ""; }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const httpsShop = url.protocol === "https:" && SHOP_HOSTS.has(url.hostname);
  const same = url.origin === requestOrigin && (url.protocol === "https:" || url.protocol === "http:");
  if (httpsShop || same || (local && url.protocol === "http:")) return url.origin;
  return "";
}

function shopUrl(value, requestOrigin, fallback) {
  if (!value) return fallback;
  let url;
  try { url = new URL(value, requestOrigin); } catch { return fallback; }
  const origin = shopOrigin(url.origin, requestOrigin);
  if (!origin) return fallback;
  if (url.origin !== origin) return fallback;
  return url.toString();
}

function withCheckoutSession(url) {
  if (!url || url.includes("session_id=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
}

function json(body, status, corsOrigin) {
  const headers = {
    "content-type": "application/json",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    vary: "Origin"
  };
  if (corsOrigin) headers["access-control-allow-origin"] = corsOrigin;
  return new Response(JSON.stringify(body), { status: status || 200, headers });
}

export async function onRequestOptions({ request }) {
  const requestOrigin = new URL(request.url).origin;
  return json({}, 204, shopOrigin(request.headers.get("origin"), requestOrigin));
}

function sameCode(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

async function signedInAccount(request, env) {
  if (env.ACCOUNT && env.ACCOUNT.id) return env.ACCOUNT;
  if (!env.DB) return null;
  await ensureSchema(env.DB);
  return accountFromRequest(request, env.DB);
}

export async function onRequestPost({ request, env }) {
  try {
    const account = await signedInAccount(request, env);
    if (!account) return json({ error: "Create a free account to use the shop." }, 401);
    const body = await request.json().catch(() => ({}));
    const key = String(body.lookup_key || body.plan || "").trim();
    const plan = PLANS[key];
    if (!plan) return json({ error: "Unknown plan" }, 400);

    const testCode = String(body.test_code || "").trim();
    if (testCode) {
      const expected = String(env.GOD_CODE || "").trim();
      if (!expected) return json({ error: "Test buys are off until GOD_CODE is saved." }, 503);
      if (!sameCode(testCode, expected)) return json({ error: "That test code did not match." }, 401);
      if (env.DB) {
        const granted = await grantGodCode(env.DB, env, account, key, testCode);
        if (granted.error) return json({ error: granted.error }, granted.status || 400);
      }
      return json({ granted: true, plan: plan.name, charged: false, lookup_key: key });
    }


    const stripeKey = env.STRIPE_SECRET_KEY || env.Stripe || env.STRIPE_KEY || "";
    const originForErrors = new URL(request.url).origin;
    const corsForErrors = shopOrigin(request.headers.get("origin"), originForErrors);
    if (!stripeKey) {
      return json({ error: "Stripe is not configured yet. Set STRIPE_SECRET_KEY on this Pages project." }, 500, corsForErrors);
    }
    if (/^cfut_/i.test(stripeKey) || /^pk_(live|test)_/.test(stripeKey)) {
      return json({
        error: "Wrong key type. Use the Stripe Secret key (sk_live_… / sk_test_…), same value as yournightpages STRIPE_SECRET_KEY — not a Cloudflare token or publishable pk_ key."
      }, 500, corsForErrors);
    }

    const origin = new URL(request.url).origin;
    const corsOrigin = shopOrigin(request.headers.get("origin"), origin);
    const returned = shopUrl(body.return_to, origin, "");
    const success = withCheckoutSession(returned || shopUrl(body.success_url, origin, `${origin}/?paid=1`));
    const cancel = shopUrl(body.cancel_url, origin, returned || `${origin}/#prices`);

    const params = new URLSearchParams();
    params.set("mode", plan.mode);
    params.set("success_url", success);
    params.set("cancel_url", cancel);
    const customer = await customerForAccount(stripeKey, account, async (customerId) => {
      if (typeof env.saveStripeCustomer === "function") return env.saveStripeCustomer(customerId);
      if (env.DB) return setStripeCustomer(env.DB, account.id, customerId);
      return null;
    });
    if (customer.error) {
      return json({ error: customer.error }, 502, corsOrigin);
    }
    params.set("customer", customer.id);
    params.set("billing_address_collection", "auto");
    params.set("allow_promotion_codes", "true");
    // Account has Managed Payments on by default; disable for simple one-time shop checkouts
    params.set("managed_payments[enabled]", "false");
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", "usd");
    params.set("line_items[0][price_data][unit_amount]", String(plan.amount));
    params.set("line_items[0][price_data][product_data][name]", plan.name);
    params.set("line_items[0][price_data][product_data][tax_code]", "txcd_10000000");
    params.set("metadata[lookup_key]", key);
    params.set("metadata[account_id]", account.id);
    params.set("client_reference_id", account.id);
    params.set("metadata[source]", "blackflagtuning.com");
    if (body.listing_name) params.set("metadata[listing_name]", String(body.listing_name).slice(0, 200));

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: params
    });
    const data = await res.json();
    if (!res.ok) {
      return json({ error: data.error?.message || "Stripe checkout failed" }, 502, corsOrigin);
    }
    return json({ url: data.url, id: data.id }, 200, corsOrigin);
  } catch (err) {
    return json({ error: err.message || "Checkout error" }, 500);
  }
}
