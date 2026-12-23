import { openStripePortal } from "../_lib/billing.js";
import { accountFromRequest, ensureSchema, json } from "../_lib/shop.js";

export async function onRequestOptions() {
  return json({}, 204);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 500);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Sign in to open billing." }, 401);
  if (!account.stripe_customer_id) {
    return json({ error: "No billing record for this account yet." }, 404);
  }

  const stripeKey = env.STRIPE_SECRET_KEY || env.Stripe || env.STRIPE_KEY || "";
  if (!stripeKey) return json({ error: "Stripe is not configured yet." }, 500);

  const origin = new URL(request.url).origin;
  const result = await openStripePortal(stripeKey, account.stripe_customer_id, `${origin}/account.html`);
  if (result.error) return json({ error: result.error }, result.status || 502);
  return json({ url: result.url });
}
