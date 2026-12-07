# Deploy only the web assets to Cloudflare Pages (skips Swift mocks, docs noise).
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root ".cf-out"
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Path $out | Out-Null

$copy = @(
  "index.html", "shop.css", "payments.js", "CNAME", "robots.txt", "sitemap.xml",
  ".nojekyll", "_routes.json", "wrangler.toml"
)
foreach ($f in $copy) {
  $src = Join-Path $root $f
  if (Test-Path $src) { Copy-Item $src (Join-Path $out $f) }
}
Copy-Item (Join-Path $root "desk") (Join-Path $out "desk") -Recurse
Copy-Item (Join-Path $root "functions") (Join-Path $out "functions") -Recurse

Push-Location $out
try {
  npx --yes wrangler@4 pages deploy . --project-name blackflagtuning --commit-dirty=true
} finally {
  Pop-Location
}
