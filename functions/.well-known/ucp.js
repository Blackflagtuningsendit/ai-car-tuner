// UCP business profile
const BODY = {
  "protocol_version": "2026-08-25",
  "services": {
    "dev.ucp.shopping": [
      {
        "version": "2026-08-25",
        "spec": "https://ucp.dev/2026-08-25/specification/overview/",
        "transport": "rest",
        "endpoint": "https://blackflagtuning.com/api/checkout",
        "schema": "https://ucp.dev/2026-08-25/services/shopping/rest.openapi.json"
      }
    ]
  },
  "capabilities": {
    "dev.ucp.shopping.checkout": [
      {
        "version": "2026-08-25",
        "spec": "https://ucp.dev/2026-08-25/specification/shopping/checkout",
        "schema": "https://ucp.dev/2026-08-25/schemas/shopping/checkout.json"
      }
    ]
  },
  "endpoints": {
    "checkout": "https://blackflagtuning.com/api/checkout",
    "billing_portal": "https://blackflagtuning.com/api/portal",
    "openapi": "https://blackflagtuning.com/openapi.json"
  },
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.ucp.shopping": [
        {
          "version": "2026-08-25",
          "spec": "https://ucp.dev/2026-08-25/specification/overview/",
          "transport": "rest",
          "endpoint": "https://blackflagtuning.com/api/checkout",
          "schema": "https://ucp.dev/2026-08-25/services/shopping/rest.openapi.json"
        }
      ]
    },
    "capabilities": {
      "dev.ucp.shopping.checkout": [
        {
          "version": "2026-08-25",
          "spec": "https://ucp.dev/2026-08-25/specification/shopping/checkout",
          "schema": "https://ucp.dev/2026-08-25/schemas/shopping/checkout.json"
        }
      ]
    },
    "payment_handlers": {}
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
