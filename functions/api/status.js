export async function onRequestGet() {
  return new Response(JSON.stringify({ status: "ok", service: "Black Flag Tuning API", time: new Date().toISOString() }), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" }
  });
}
