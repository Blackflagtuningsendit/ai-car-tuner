/**
 * Stripe Customer Portal is off.
 * A billing link is not issued from a typed email.
 */
function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json" }
  });
}

export async function onRequestOptions() {
  return json({}, 204);
}

export async function onRequestPost() {
  return json({ error: "Sign in to open billing. A typed email is not enough." }, 401);
}
