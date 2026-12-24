// Web Bot Auth key directory (public Ed25519 key only)
const BODY = {
  "keys": [
    {
      "kty": "OKP",
      "crv": "Ed25519",
      "x": "09XkumP1aPuL4dmFx3D2KzUl9X4-Spaew57QJ9X6CFQ",
      "kid": "3qFlYiazlULqZM1DM0l_ZIiHjeS6shI9vec21-cnjpQ",
      "use": "sig",
      "alg": "EdDSA"
    }
  ]
};

export async function onRequest({ request }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }
  return new Response(request.method === "HEAD" ? null : JSON.stringify(BODY, null, 2), {
    status: 200,
    headers: { "content-type": "application/http-message-signatures-directory+json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" }
  });
}
