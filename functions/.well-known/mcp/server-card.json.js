// MCP Server Card (discovery only; no MCP server is hosted at /mcp yet)
const BODY = {
  "$schema": "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
  "name": "com.blackflagtuning/shop",
  "serverInfo": {
    "name": "blackflagtuning",
    "version": "1.0.0"
  },
  "version": "1.0.0",
  "description": "Black Flag Tuning shop API: accounts, forum, checkout, parts catalog, diagnostics, and the browser tuning desk.",
  "endpoint": "https://blackflagtuning.com/mcp",
  "transport": {
    "type": "streamable-http",
    "endpoint": "https://blackflagtuning.com/mcp"
  },
  "transports": [
    {
      "type": "streamable-http",
      "endpoint": "https://blackflagtuning.com/mcp"
    }
  ],
  "capabilities": {
    "tools": {
      "listChanged": false
    },
    "resources": {
      "listChanged": false
    },
    "prompts": {
      "listChanged": false
    }
  },
  "documentationUrl": "https://blackflagtuning.com/api-docs"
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
