import fs from "fs";
import path from "path";
import os from "os";

const candidates = [
  path.join(os.homedir(), ".wrangler", "config", "default.toml"),
  path.join(process.env.APPDATA || "", "xdg.config", ".wrangler", "config", "default.toml"),
  path.join(os.homedir(), "AppData", "Roaming", "xdg.config", ".wrangler", "config", "default.toml")
];

let token = process.env.CLOUDFLARE_API_TOKEN || "";
for (const c of candidates) {
  try {
    if (!fs.existsSync(c)) continue;
    const t = fs.readFileSync(c, "utf8");
    const m = t.match(/oauth_token\s*=\s*"([^"]+)"/) || t.match(/api_token\s*=\s*"([^"]+)"/);
    if (m) {
      token = m[1];
      break;
    }
  } catch {
    /* ignore */
  }
}

if (!token) {
  console.log(JSON.stringify({ error: "no_token" }));
  process.exit(2);
}

const r = await fetch("https://api.cloudflare.com/client/v4/zones?per_page=50", {
  headers: { Authorization: `Bearer ${token}` }
});
const j = await r.json();
console.log(
  JSON.stringify(
    (j.result || []).map((z) => ({ name: z.name, status: z.status, id: z.id })),
    null,
    2
  )
);
