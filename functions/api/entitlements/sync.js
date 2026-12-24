import { entitlementState, grantGodCode, recordEntitlement } from "../../_lib/entitlements.js";
import { accountFromRequest, ensureSchema, json } from "../../_lib/shop.js";

async function fetchCheckoutSession(stripeKey, sessionId) {
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${stripeKey}` },
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error?.message || "Could not read that checkout session." };
  return { session: data };
}

function sessionAccountMatches(session, account) {
  const metaId = session?.metadata?.account_id || session?.client_reference_id || "";
  if (metaId && metaId === account.id) return true;
  const customer = typeof session?.customer === "string" ? session.customer : session?.customer?.id;
  if (customer && account.stripe_customer_id && customer === account.stripe_customer_id) return true;
  return false;
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 503);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) return json({ error: "Sign in first." }, 401);
  const body = await request.json().catch(() => ({}));
  const testCode = String(body.test_code || "").trim();
  const planKey = String(body.lookup_key || body.plan || "").trim();
  if (testCode && planKey) {
    const granted = await grantGodCode(env.DB, env, account, planKey, testCode);
    if (granted.error) return json({ error: granted.error }, granted.status || 400);
    const state = await entitlementState(env.DB, account.id);
    return json({ synced: true, granted: true, plans: state.plans, capabilities: state.capabilities });
  }
  const sessionId = String(body.session_id || "").trim();
  if (!sessionId) return json({ error: "Send the Checkout session_id." }, 400);
  const stripeKey = env.STRIPE_SECRET_KEY || env.Stripe || env.STRIPE_KEY || "";
  if (!stripeKey) return json({ error: "Stripe is not configured yet." }, 500);
  const fetched = await fetchCheckoutSession(stripeKey, sessionId);
  if (fetched.error) return json({ error: fetched.error }, 502);
  const session = fetched.session;
  if (session.payment_status !== "paid") return json({ error: "That checkout is not paid yet." }, 402);
  if (!sessionAccountMatches(session, account)) {
    return json({ error: "That checkout belongs to a different account." }, 403);
  }
  const recorded = await recordEntitlement(env.DB, {
    account_id: account.id,
    stripe_session_id: session.id,
    plan_key: String(session.metadata?.lookup_key || "").trim(),
    amount_cents: session.amount_total,
    status: "paid",
  });
  if (recorded.error) return json({ error: recorded.error }, 400);
  const state = await entitlementState(env.DB, account.id);
  return json({
    synced: true,
    duplicated: !!recorded.duplicated,
    plans: state.plans,
    capabilities: state.capabilities,
  });
}
