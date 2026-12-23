import { accountFromRequest, ensureSchema, json } from "../_lib/shop.js";

export async function onRequestOptions() {
  return json({}, 204);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Sign in to open billing." }, 401);

  const stripeKey = env.STRIPE_SECRET_KEY || env.Stripe || env.STRIPE_KEY || "";
  if (!stripeKey) return json({ error: "Stripe is not configured yet." }, 500);

  const list = await fetch(
    `https://api.stripe.com/v1/customers?email=${encodeURIComponent(account.email)}&limit=1`,
    { headers: { Authorization: `Bearer ${stripeKey}` } },
  );
  const listed = await list.json();
  const customer = listed.data && listed.data[0];
  if (!customer) return json({ error: "No Stripe customer found for this account." }, 404);

  const origin = new URL(request.url).origin;
  const params = new URLSearchParams();
  params.set("customer", customer.id);
  params.set("return_url", `${origin}/account.html`);
  const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: params,
  });
  const data = await res.json();
  if (!res.ok) return json({ error: data.error?.message || "Portal failed" }, 502);
  return json({ url: data.url });
}
