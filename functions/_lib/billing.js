function stripeHeaders(stripeKey, form) {
  const headers = { Authorization: `Bearer ${stripeKey}` };
  if (form) headers["content-type"] = "application/x-www-form-urlencoded";
  return headers;
}

export async function createStripeCustomer(stripeKey, account) {
  const params = new URLSearchParams();
  if (account.email) params.set("email", account.email);
  params.set("metadata[account_id]", account.id);
  params.set("metadata[source]", "blackflagtuning.com");
  const res = await fetch("https://api.stripe.com/v1/customers", {
    method: "POST",
    headers: stripeHeaders(stripeKey, true),
    body: params,
  });
  const data = await res.json();
  if (!res.ok || !data.id) {
    return { error: data.error?.message || "Could not start billing for this account." };
  }
  return { id: data.id };
}

export async function openStripePortal(stripeKey, customerId, returnUrl) {
  const params = new URLSearchParams();
  params.set("customer", customerId);
  params.set("return_url", returnUrl);
  const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: stripeHeaders(stripeKey, true),
    body: params,
  });
  const data = await res.json();
  if (!res.ok || !data.url) {
    return { error: data.error?.message || "Portal failed", status: 502 };
  }
  return { url: data.url, status: 200 };
}

export async function customerForAccount(stripeKey, account, saveCustomerId) {
  if (account.stripe_customer_id) return { id: account.stripe_customer_id };
  const created = await createStripeCustomer(stripeKey, account);
  if (created.error) return created;
  const saved = await saveCustomerId(created.id);
  if (saved?.stripe_customer_id) return { id: saved.stripe_customer_id };
  return { id: created.id };
}
