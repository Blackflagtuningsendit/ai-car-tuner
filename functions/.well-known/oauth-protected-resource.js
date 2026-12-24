// RFC 9728 protected resource metadata
const BODY = {
  "resource": "https://blackflagtuning.com",
  "authorization_servers": [
    "https://blackflagtuning.com"
  ],
  "scopes_supported": [
    "openid",
    "profile",
    "tuning:read",
    "forum:read"
  ],
  "bearer_methods_supported": [
    "header"
  ],
  "resource_name": "Black Flag Tuning",
  "resource_documentation": "https://blackflagtuning.com/api-docs"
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
