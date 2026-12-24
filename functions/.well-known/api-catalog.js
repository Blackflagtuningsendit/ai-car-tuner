// RFC 9727 API catalog for blackflagtuning.com
const CATALOG = {
  "linkset": [
    {
      "anchor": "https://blackflagtuning.com/api/",
      "service-desc": [
        {
          "href": "https://blackflagtuning.com/openapi.json",
          "type": "application/json",
          "title": "Black Flag Tuning API - OpenAPI 3.1 description"
        }
      ],
      "service-doc": [
        {
          "href": "https://blackflagtuning.com/api-docs",
          "type": "text/html",
          "title": "Black Flag Tuning API documentation"
        }
      ],
      "status": [
        {
          "href": "https://blackflagtuning.com/api/status",
          "type": "application/json",
          "title": "Black Flag Tuning API status"
        }
      ]
    }
  ]
};

export async function onRequest({ request }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }
  return new Response(request.method === "HEAD" ? null : JSON.stringify(CATALOG, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/linkset+json",
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*"
    }
  });
}
