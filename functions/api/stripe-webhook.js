import { recordEntitlement } from "../_lib/entitlements.js";
import { verifyStripeSignature } from "../_lib/stripe-sig.js";
import { ensureSchema, json } from "../_lib/shop.js";

async function accountIdForSession(db, session) {
  const metaId = session?.metadata?.account_id || session?.client_reference_id || "";
  if (metaId) {
    const row = await db.prepare("select id from accounts where id = ?").bind(metaId).first();
    if (row) return row.id;
  }
  const customer = typeof session?.customer === "string" ? session.customer : session?.customer?.id;
  if (customer) {
    const row = await db.prepare("select id from accounts where stripe_customer_id = ?").bind(customer).first();
    if (row) return row.id;
  }
  return "";
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 503);
  const secret = String(env.STRIPE_WEBHOOK_SECRET || "").trim();
  const rawBody = await request.text();
  const verified = await verifyStripeSignature(rawBody, request.headers.get("stripe-signature"), secret);
  if (!verified.ok) return json({ error: verified.error }, 400);
  let event;
  try { event = JSON.parse(rawBody); } catch { return json({ error: "Webhook body is not JSON." }, 400); }
  if (event.type !== "checkout.session.completed") return json({ received: true, ignored: event.type || "" });
  const session = event.data && event.data.object ? event.data.object : {};
  if (session.payment_status && session.payment_status !== "paid") {
    return json({ received: true, unpaid: true });
  }
  await ensureSchema(env.DB);
  const accountId = await accountIdForSession(env.DB, session);
  if (!accountId) return json({ error: "No matching account for that checkout." }, 404);
  const planKey = String(session.metadata?.lookup_key || "").trim();
  const recorded = await recordEntitlement(env.DB, {
    account_id: accountId,
    stripe_session_id: session.id,
    plan_key: planKey,
    amount_cents: session.amount_total,
    status: "paid",
  });
  if (recorded.error) return json({ error: recorded.error }, 400);
  return json({ received: true, duplicated: !!recorded.duplicated, plan_key: recorded.plan_key });
}
