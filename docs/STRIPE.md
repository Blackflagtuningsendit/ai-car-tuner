# Stripe (via Cloudflare)

Checkout is **server-side** on Cloudflare Pages: `POST /api/checkout` with a `lookup_key`.

No Payment Links to paste. Set the Stripe secret, and `GOD_CODE` if test buys should grant a menu item with no charge:

```
STRIPE_SECRET_KEY=sk_live_…   # same as yournightpages.com
GOD_CODE=                     # same test code used on the other apps
```

in Cloudflare Pages → Settings → Environment variables (or `wrangler pages secret put`).

Plans and amounts live in `functions/api/checkout.js`. Success URL defaults to `https://blackflagtuning.com/?paid=1`.

See `docs/CLOUDFLARE.md` for deploy and DNS.
