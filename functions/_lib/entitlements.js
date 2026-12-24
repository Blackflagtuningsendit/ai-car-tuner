export const PLAN_AMOUNTS = {
  gauges_pro: 1000,
  obd_diagnostics: 2000,
  obd_datalogging: 2000,
  obd_tunes: 2000,
  desk: 5000,
  log: 17500,
  street: 49500,
  sendit: 79500,
  revision: 12500,
  shopday: 115000,
  pack50: 1750000,
  pack100: 2750000,
  pack250: 4950000,
  unlimited: 750000,
  partner_standard: 29500,
  partner_premium: 79500,
  manufacturer: 450000,
};

export const TUNE_PLANS = new Set([
  "street",
  "sendit",
  "revision",
  "shopday",
  "pack50",
  "pack100",
  "pack250",
  "unlimited",
  "partner_standard",
  "partner_premium",
  "manufacturer",
]);

export const PAID_PLANS = new Set(Object.keys(PLAN_AMOUNTS));

export function capabilitiesForPlans(planKeys) {
  const caps = { gauges: false, diagnostics: false, datalogging: false, tune_management: false };
  for (const key of planKeys || []) {
    if (!PAID_PLANS.has(key)) continue;
    caps.gauges = true;
    if (key === "obd_diagnostics" || key === "desk" || key === "log" || TUNE_PLANS.has(key)) {
      caps.diagnostics = true;
    }
    if (key === "obd_datalogging" || key === "log" || TUNE_PLANS.has(key)) {
      caps.datalogging = true;
    }
    if (key === "obd_tunes" || TUNE_PLANS.has(key)) {
      caps.tune_management = true;
    }
  }
  return caps;
}

export function requiredPlan(capability) {
  if (capability === "gauges") return "gauges_pro";
  if (capability === "diagnostics") return "obd_diagnostics";
  if (capability === "datalogging") return "obd_datalogging";
  if (capability === "tune_management") return "obd_tunes";
  return "gauges_pro";
}

export function newId() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function listEntitlements(db, accountId) {
  const { results } = await db.prepare(
    `select id, stripe_session_id, plan_key, amount_cents, status, created_at, expires_at
     from account_entitlements
     where account_id = ? and status = 'paid'
     order by created_at desc`,
  ).bind(accountId).all();
  const now = new Date().toISOString();
  return (results || []).filter((row) => !row.expires_at || row.expires_at > now);
}

export async function entitlementState(db, accountId) {
  const rows = await listEntitlements(db, accountId);
  const plans = [...new Set(rows.map((row) => row.plan_key))];
  return {
    plans,
    capabilities: capabilitiesForPlans(plans),
    purchases: rows,
  };
}

export async function recordEntitlement(db, input) {
  const sessionId = String(input.stripe_session_id || "").trim();
  const planKey = String(input.plan_key || "").trim();
  if (!sessionId || !planKey || !input.account_id) {
    return { error: "Purchase is missing an account, plan, or session." };
  }
  const existing = await db.prepare(
    "select id, account_id, plan_key, status from account_entitlements where stripe_session_id = ?",
  ).bind(sessionId).first();
  if (existing) return { id: existing.id, duplicated: true, plan_key: existing.plan_key };
  const id = newId();
  await db.prepare(
    `insert into account_entitlements
      (id, account_id, stripe_session_id, plan_key, amount_cents, status, created_at, expires_at)
     values (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    input.account_id,
    sessionId,
    planKey,
    Number(input.amount_cents) || PLAN_AMOUNTS[planKey] || 0,
    input.status || "paid",
    input.created_at || new Date().toISOString(),
    input.expires_at || null,
  ).run();
  return { id, duplicated: false, plan_key: planKey };
}

export function sameSecret(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function grantGodCode(db, env, account, planKey, testCode) {
  const expected = String(env.GOD_CODE || "").trim();
  if (!expected) return { error: "Test buys are off until GOD_CODE is saved.", status: 503 };
  if (!sameSecret(String(testCode || "").trim(), expected)) {
    return { error: "That test code did not match.", status: 401 };
  }
  if (!PLAN_AMOUNTS[planKey]) return { error: "Unknown plan", status: 400 };
  const recorded = await recordEntitlement(db, {
    account_id: account.id,
    stripe_session_id: `god_${account.id}_${planKey}`,
    plan_key: planKey,
    amount_cents: 0,
    status: "paid",
  });
  return { granted: true, plan_key: planKey, recorded };
}

export async function requireCapability(request, env, capability) {
  const { accountFromRequest, json } = await import("./shop.js");
  if (!env.DB) return { response: json({ error: "The shop database is not connected yet." }, 503) };
  const account = await accountFromRequest(request, env.DB);
  if (!account) return { response: json({ error: "Sign in first." }, 401) };
  const state = await entitlementState(env.DB, account.id);
  if (!state.capabilities[capability]) {
    const plan = requiredPlan(capability);
    return {
      response: json({
        error: "This tool unlocks with a paid Black Flag plan.",
        required: capability,
        plan,
        capabilities: state.capabilities,
        plans: state.plans,
      }, 402),
    };
  }
  return { account, state };
}
