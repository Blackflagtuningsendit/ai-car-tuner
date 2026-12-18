/**
 * Stripe Customer Portal — manage / cancel yearly seats.
 * Needs STRIPE_SECRET_KEY (same as YourNightPages).
 */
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

export async function onRequestPost({ request, env }) {
  try {
    const origin = new URL(request.url).origin;
    const corsOrigin = shopOrigin(request.headers.get("origin"), origin);
    const stripeKey = env.STRIPE_SECRET_KEY || env.Stripe || env.STRIPE_KEY || "";
    if (!stripeKey) {
      return json({ error: "Stripe is not configured yet." }, 500, corsOrigin);
    }
    if (/^cfut_/i.test(stripeKey) || /^pk_(live|test)_/.test(stripeKey)) {
      return json({ error: "Wrong key type. Use Stripe Secret key (sk_…), same as yournightpages." }, 500, corsOrigin);
    }
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    if (!email) return json({ error: "Email required" }, 400, corsOrigin);

    const list = await fetch(
      `https://api.stripe.com/v1/customers?email=${encodeURIComponent(email)}&limit=1`,
      { headers: { Authorization: `Bearer ${stripeKey}` } }
    );
    const listed = await list.json();
    const customer = listed.data && listed.data[0];
    if (!customer) return json({ error: "No Stripe customer found for that email." }, 404, corsOrigin);

    const params = new URLSearchParams();
    params.set("customer", customer.id);
    params.set("return_url", `${origin}/#partners`);

    const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: params
    });
    const data = await res.json();
    if (!res.ok) return json({ error: data.error?.message || "Portal failed" }, 502, corsOrigin);
    return json({ url: data.url }, 200, corsOrigin);
  } catch (err) {
    return json({ error: err.message || "Portal error" }, 500);
  }
}
