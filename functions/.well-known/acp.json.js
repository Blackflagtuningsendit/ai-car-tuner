// ACP discovery document
const BODY = {
  "protocol": {
    "name": "acp",
    "version": "2026-01-30",
    "supported_versions": [
      "2026-01-30"
    ]
  },
  "api_base_url": "https://blackflagtuning.com/api",
  "transports": [
    "rest"
  ],
  "capabilities": {
    "services": [
      "tuning",
      "parts",
      "diagnostics"
    ]
  }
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
