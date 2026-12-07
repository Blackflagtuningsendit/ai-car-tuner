/**
 * Stripe Customer Portal — manage / cancel yearly seats.
 * Needs STRIPE_SECRET_KEY (same as YourNightPages).
 */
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
      return json({ error: "Stripe is not configured yet." }, 500);
    }
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    if (!email) return json({ error: "Email required" }, 400);

    const origin = new URL(request.url).origin;

    const list = await fetch(
      `https://api.stripe.com/v1/customers?email=${encodeURIComponent(email)}&limit=1`,
      { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } }
    );
    const listed = await list.json();
    const customer = listed.data && listed.data[0];
    if (!customer) return json({ error: "No Stripe customer found for that email." }, 404);

    const params = new URLSearchParams();
    params.set("customer", customer.id);
    params.set("return_url", `${origin}/#partners`);

    const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: params
    });
    const data = await res.json();
    if (!res.ok) return json({ error: data.error?.message || "Portal failed" }, 502);
    return json({ url: data.url });
  } catch (err) {
    return json({ error: err.message || "Portal error" }, 500);
  }
}
