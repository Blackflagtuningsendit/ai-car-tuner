/**
 * Stripe Checkout for Black Flag — same Stripe account as YourNightPages.
 * Set STRIPE_SECRET_KEY in Cloudflare Pages → Settings → Environment variables.
 */
const PLANS = {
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

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "POST, OPTIONS"
    }
  });
}

export async function onRequestOptions() {
  return json({});
}

function sameCode(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const key = String(body.lookup_key || body.plan || "").trim();
    const plan = PLANS[key];
    if (!plan) return json({ error: "Unknown plan" }, 400);

    const testCode = String(body.test_code || "").trim();
    if (testCode) {
      const expected = String(env.GOD_CODE || "").trim();
      if (!expected) return json({ error: "Test buys are off until GOD_CODE is saved." }, 503);
      if (!sameCode(testCode, expected)) return json({ error: "That test code did not match." }, 401);
      return json({ granted: true, plan: plan.name, charged: false });
    }

    const stripeKey = env.STRIPE_SECRET_KEY || env.Stripe || env.STRIPE_KEY || "";
    if (!stripeKey) {
      return json({ error: "Stripe is not configured yet. Set STRIPE_SECRET_KEY on this Pages project." }, 500);
    }
    if (/^cfut_/i.test(stripeKey) || /^pk_(live|test)_/.test(stripeKey)) {
      return json({
        error: "Wrong key type. Use the Stripe Secret key (sk_live_… / sk_test_…), same value as yournightpages STRIPE_SECRET_KEY — not a Cloudflare token or publishable pk_ key."
      }, 500);
    }

    const origin = new URL(request.url).origin;
    const success = body.success_url || `${origin}/?paid=1`;
    const cancel = body.cancel_url || `${origin}/#prices`;

    const params = new URLSearchParams();
    params.set("mode", plan.mode);
    params.set("success_url", success);
    params.set("cancel_url", cancel);
    params.set("customer_email", body.email || "");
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
    params.set("metadata[source]", "blackflagtuning.com");
    if (body.listing_name) params.set("metadata[listing_name]", String(body.listing_name).slice(0, 200));

    // Stripe rejects empty customer_email — drop it if blank
    if (!body.email) params.delete("customer_email");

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
      return json({ error: data.error?.message || "Stripe checkout failed" }, 502);
    }
    return json({ url: data.url, id: data.id });
  } catch (err) {
    return json({ error: err.message || "Checkout error" }, 500);
  }
}
