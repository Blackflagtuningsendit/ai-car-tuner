// A2A Agent Card for Black Flag Tuning
const BODY = {
  "name": "Black Flag Tuning",
  "description": "Black Flag Tuning writes street calibrations for cars and trucks, gas and diesel, and runs a browser garage desk with a live simulator, OBD gauges, a read-only OBD scan, diagnostics, and a performance parts catalog.",
  "version": "1.0.0",
  "url": "https://blackflagtuning.com",
  "protocolVersion": "0.3.0",
  "preferredTransport": "JSONRPC",
  "supportedInterfaces": [
    {
      "url": "https://blackflagtuning.com/api/",
      "protocolBinding": "JSONRPC",
      "transport": "JSONRPC",
      "protocolVersion": "0.3.0"
    }
  ],
  "provider": {
    "organization": "Black Flag Tuning",
    "url": "https://blackflagtuning.com"
  },
  "documentationUrl": "https://blackflagtuning.com/api-docs",
  "capabilities": {
    "streaming": false,
    "pushNotifications": false,
    "stateTransitionHistory": false,
    "extensions": [
      {
        "uri": "https://github.com/google-agentic-commerce/AP2/tree/v0.1.0",
        "description": "Agent Payments Protocol merchant support",
        "required": true,
        "params": {
          "roles": [
            "merchant"
          ]
        }
      },
      {
        "uri": "https://github.com/google-agentic-commerce/ap2/tree/v0.1",
        "description": "Agent Payments Protocol (AP2) v0.1 merchant support",
        "required": true,
        "params": {
          "roles": [
            "merchant"
          ]
        }
      },
      {
        "uri": "https://github.com/google-agentic-commerce/ap2/v1",
        "description": "Agent Payments Protocol (AP2) merchant role",
        "required": false,
        "params": {
          "roles": [
            "merchant"
          ]
        }
      }
    ]
  },
  "defaultInputModes": [
    "text/plain",
    "application/json"
  ],
  "defaultOutputModes": [
    "text/plain",
    "application/json"
  ],
  "skills": [
    {
      "id": "performance-parts",
      "name": "Performance parts catalog",
      "description": "Browse the Black Flag Tuning performance parts catalog by vehicle, category, and brand.",
      "tags": [
        "parts",
        "catalog",
        "performance",
        "muscle-cars"
      ],
      "examples": [
        "Show intake options for a 2016 Charger Scat Pack"
      ]
    },
    {
      "id": "diagnostics-obd-scan",
      "name": "Diagnostics and OBD scan",
      "description": "Look up common powertrain diagnostic trouble codes and use the read-only OBD scan in the desk.",
      "tags": [
        "diagnostics",
        "obd",
        "dtc",
        "scan"
      ],
      "examples": [
        "What does code P0171 mean?"
      ]
    },
    {
      "id": "tuning-desk",
      "name": "Tuning desk",
      "description": "Use the $50 browser garage desk: live simulator, gauges, parts math, power curves, calculators, and tune sheets for HP Tuners, EFI Live, or MHD.",
      "tags": [
        "tuning",
        "desk",
        "calibration",
        "gauges"
      ],
      "examples": [
        "Open the garage desk"
      ]
    },
    {
      "id": "live-gauges",
      "name": "Live OBD gauges",
      "description": "Open the customizable live gauge dashboard. Demo mode runs without an adapter; Bluetooth or serial can connect an ELM327.",
      "tags": [
        "gauges",
        "obd",
        "bluetooth",
        "pids"
      ],
      "examples": [
        "Open the live gauges"
      ]
    },
    {
      "id": "forum",
      "name": "Forum",
      "description": "Signed-in members share builds and ask tuning questions in the Black Flag Tuning forum.",
      "tags": [
        "forum",
        "builds",
        "questions",
        "community"
      ],
      "examples": [
        "Show recent forum builds"
      ]
    }
  ],
  "extensions": [
    {
      "uri": "https://github.com/google-agentic-commerce/AP2/tree/v0.1.0",
      "description": "Agent Payments Protocol merchant support",
      "required": true,
      "params": {
        "roles": [
          "merchant"
        ]
      }
    },
    {
      "uri": "https://github.com/google-agentic-commerce/ap2/v1",
      "description": "Agent Payments Protocol (AP2) merchant role",
      "required": false,
      "params": {
        "roles": [
          "merchant"
        ]
      }
    }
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
