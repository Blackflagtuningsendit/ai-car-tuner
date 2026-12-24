// RFC 8414 authorization server metadata
const BODY = {
  "issuer": "https://blackflagtuning.com",
  "authorization_endpoint": "https://blackflagtuning.com/oauth/authorize",
  "token_endpoint": "https://blackflagtuning.com/oauth/token",
  "jwks_uri": "https://blackflagtuning.com/.well-known/jwks.json",
  "service_documentation": "https://blackflagtuning.com/api-docs",
  "response_types_supported": [
    "code"
  ],
  "grant_types_supported": [
    "authorization_code",
    "refresh_token"
  ],
  "subject_types_supported": [
    "public"
  ],
  "id_token_signing_alg_values_supported": [
    "RS256"
  ],
  "token_endpoint_auth_methods_supported": [
    "none"
  ],
  "code_challenge_methods_supported": [
    "S256"
  ],
  "scopes_supported": [
    "openid",
    "profile",
    "tuning:read",
    "forum:read"
  ]
};

export async function onRequest({ request }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }
  return new Response(request.method === "HEAD" ? null : JSON.stringify(BODY, null, 2), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" }
  });
}
