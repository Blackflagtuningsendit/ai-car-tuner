# Cloudflare Pages — blackflagtuning.com

Replaces GitHub Pages. Static shop + desk, plus `/api/checkout` and `/api/portal` (Stripe, same account as YourNightPages).

## What is in the repo

| Path | Role |
|---|---|
| `functions/api/checkout.js` | Creates Stripe Checkout sessions from `lookup_key` |
| `functions/api/portal.js` | Opens Stripe billing for the signed-in account email |
| `functions/api/signup.js` and the other account routes | Free accounts, sessions, and the forum |
| `functions/_middleware.js` | Shop pages stay closed until the visitor signs in |
| `payments.js` | Buy buttons → `POST /api/checkout` |
| `wrangler.toml` | Pages project name `blackflagtuning`, D1 binding `DB` |
| `_routes.json` | Functions run on every path so the sign-in gate can check the session |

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

### Current cutover (GoDaddy DNS kept)

| Record | Target |
|---|---|
| `www` CNAME | `blackflagtuning.pages.dev` |
| Apex `@` | Domain forward → `https://www.blackflagtuning.com` (301) |
| MX / SPF / autodiscover / enterprise* | Unchanged (Outlook) |

Custom domains attached on the Pages project: `blackflagtuning.com`, `www.blackflagtuning.com`.

### Optional later: full Cloudflare DNS

Add `blackflagtuning.com` as a zone (same account as yournightpages.com), point GoDaddy nameservers at Cloudflare, recreate mail records grey-cloud. Not required for checkout.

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
