# Cloudflare Pages — blackflagtuning.com

Replaces GitHub Pages. Static shop + desk, plus `/api/checkout` and `/api/portal` (Stripe, same account as YourNightPages).

## What is in the repo

| Path | Role |
|---|---|
| `functions/api/checkout.js` | Creates Stripe Checkout sessions from `lookup_key` |
| `functions/api/portal.js` | Customer portal by email |
| `payments.js` | Buy buttons → `POST /api/checkout` |
| `wrangler.toml` | Pages project name `blackflagtuning` |
| `_routes.json` | Functions only on `/api/*` |

## Deploy (Git → Cloudflare Pages)

1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Repo: `Blackflagtuningsendit/ai-car-tuner`, branch `main`.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: `/`
4. **Save and Deploy**.
5. **Settings → Environment variables** (Production):
   - `STRIPE_SECRET_KEY` = the **same** `sk_live_…` (or test) key YourNightPages uses.
6. **Custom domains** → add `blackflagtuning.com` and `www.blackflagtuning.com`.

## DNS (keep Outlook mail)

Do **not** delete MX, SPF, or Microsoft 365 CNAMEs.

### Preferred: domain on Cloudflare DNS

1. Cloudflare → **Add a site** → `blackflagtuning.com` (free plan is fine).
2. Cloudflare shows two nameservers — set those at GoDaddy (** Domains → DNS → Nameservers → Change**).
3. In Cloudflare DNS, recreate:
   - **MX** — copy exactly from GoDaddy / Microsoft 365 before you switch
   - **TXT** SPF / DKIM / DMARC
   - Microsoft verification / autodiscover CNAMEs
4. Pages custom domain will add the web records (CNAME to `blackflagtuning.pages.dev` or proxied A/AAAA). Leave mail records **DNS only** (grey cloud), not proxied.

### Alternate: keep GoDaddy DNS

Use the CNAME/A targets Cloudflare Pages shows for the custom domain. Apex on GoDaddy may need their ALIAS/forwarding; nameserver move is cleaner.

## After cutover

1. GitHub repo → **Settings → Pages**: remove custom domain (stops GitHub cert fighting Cloudflare).
2. Visit `https://blackflagtuning.com` — should show Cloudflare TLS.
3. Click **Pay $50** — should open Stripe Checkout (not mailto).
4. Confirm `scott@blackflagtuning.com` still receives mail.

## Local / CLI deploy

```powershell
npx wrangler pages deploy . --project-name blackflagtuning
npx wrangler pages secret put STRIPE_SECRET_KEY --project-name blackflagtuning
```

## Money

Charges land on the YourNightPages Stripe account. Product names all start with `Black Flag —` so you can filter in the Dashboard.
