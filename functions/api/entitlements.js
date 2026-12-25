import { entitlementState } from "../_lib/entitlements.js";
import { accountFromRequest, ensureSchema, json } from "../_lib/shop.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: "The shop database is not connected yet." }, 503);
  await ensureSchema(env.DB);
  const account = await accountFromRequest(request, env.DB);
  if (!account) {
    return json({
      signed_in: false,
      plans: [],
      capabilities: { gauges: false, diagnostics: false, datalogging: false, tune_management: false },
    });
  }
  const state = await entitlementState(env.DB, account.id);
  return json({
    signed_in: true,
    login: account.login,
    email: account.email,
    plans: state.plans,
    capabilities: state.capabilities,
  });
}
