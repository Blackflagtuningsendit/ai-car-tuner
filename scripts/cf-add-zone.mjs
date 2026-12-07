import fs from "fs";
import path from "path";
import os from "os";

const accountId = "ce10a94fcbbe40d78867ece9672f4c76";
const zoneName = "blackflagtuning.com";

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

const res = await fetch("https://api.cloudflare.com/client/v4/zones", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    name: zoneName,
    account: { id: accountId },
    jump_start: false,
    type: "full"
  })
});
const data = await res.json();
const z = data.result;
console.log(
  JSON.stringify(
    {
      ok: res.ok,
      status: res.status,
      errors: data.errors,
      zone: z && {
        id: z.id,
        name: z.name,
        status: z.status,
        name_servers: z.name_servers,
        original_name_servers: z.original_name_servers
      }
    },
    null,
    2
  )
);
