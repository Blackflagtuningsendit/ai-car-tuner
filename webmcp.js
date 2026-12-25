// WebMCP: expose Black Flag Tuning site actions to browser agents.
(function () {
  var mc = null;
  if (typeof document !== "undefined" && document.modelContext && typeof document.modelContext.registerTool === "function") mc = document.modelContext;
  else if (typeof navigator !== "undefined" && navigator.modelContext && typeof navigator.modelContext.registerTool === "function") mc = navigator.modelContext;
  if (!mc && !(navigator.modelContext && typeof navigator.modelContext.registerTool === "function")) return;
  if (!mc) mc = navigator.modelContext;
  var controller = new AbortController();
  function go(url) { window.location.href = url; return { content: [{ type: "text", text: "Opening " + url }] }; }
  var tools = [
    { name: "open_tuning_desk", description: "Open the Black Flag Tuning garage desk: live simulator, OBD gauges, read-only scan, parts math, and tune sheets.", inputSchema: { type: "object", properties: {} }, execute: async function () { return go("/desk/"); } },
    { name: "browse_parts", description: "Browse the Black Flag Tuning performance parts catalog.", inputSchema: { type: "object", properties: { query: { type: "string", description: "Optional part or vehicle search." } } }, execute: async function (input) { var q = input && input.query ? "?q=" + encodeURIComponent(input.query) : ""; return go("/parts/" + q); } },
    { name: "open_forum", description: "Open the Black Flag Tuning forum for builds and tuning questions (free account required).", inputSchema: { type: "object", properties: {} }, execute: async function () { return go("/forum"); } },
    { name: "view_diagnostics", description: "Open the Black Flag Tuning diagnostics page with common powertrain codes.", inputSchema: { type: "object", properties: {} }, execute: async function () { return go("/diagnostics.html"); } },
    { name: "open_live_gauges", description: "Open the Black Flag Tuning live OBD-II gauge dashboard. Demo mode runs without an adapter; Bluetooth or serial can connect a real ELM327.", inputSchema: { type: "object", properties: {} }, execute: async function () { return go("/gauges/"); } }
  ];
  tools.forEach(function (tool) {
    try {
      var p = mc.registerTool(tool, { signal: controller.signal });
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) {}
  });
  window.__bftWebMcp = { controller: controller, tools: tools.map(function (t) { return t.name; }) };
})();
