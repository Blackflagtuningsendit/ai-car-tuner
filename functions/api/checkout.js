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

export async function onRequestPost({ request, env }) {
  try {
    if (!env.STRIPE_SECRET_KEY) {
      return json({ error: "Stripe is not configured yet. Set STRIPE_SECRET_KEY on this Pages project." }, 500);
    }

    const body = await request.json().catch(() => ({}));
    const key = String(body.lookup_key || body.plan || "").trim();
    const plan = PLANS[key];
    if (!plan) return json({ error: "Unknown plan" }, 400);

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
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", "usd");
    params.set("line_items[0][price_data][unit_amount]", String(plan.amount));
    params.set("line_items[0][price_data][product_data][name]", plan.name);
    params.set("metadata[lookup_key]", key);
    params.set("metadata[source]", "blackflagtuning.com");
    if (body.listing_name) params.set("metadata[listing_name]", String(body.listing_name).slice(0, 200));

    // Stripe rejects empty customer_email — drop it if blank
    if (!body.email) params.delete("customer_email");

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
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
