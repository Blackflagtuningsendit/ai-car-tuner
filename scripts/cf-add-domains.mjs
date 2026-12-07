import fs from "fs";
import path from "path";
import os from "os";

const accountId = "ce10a94fcbbe40d78867ece9672f4c76";
const project = "blackflagtuning";
const domains = ["blackflagtuning.com", "www.blackflagtuning.com"];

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

for (const domain of domains) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${project}/domains`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ name: domain })
  });
  const data = await res.json();
  console.log(
    JSON.stringify({
      domain,
      ok: res.ok,
      status: res.status,
      errors: data.errors,
      result: data.result && {
        name: data.result.name,
        status: data.result.status,
        verification_data: data.result.verification_data,
        validation_data: data.result.validation_data
      }
    })
  );
}
