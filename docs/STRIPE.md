# Stripe for Black Flag (same account as YourNightPages)

Black Flag is a static GitHub Pages site. YourNightPages already charges through Stripe Checkout (`/api/checkout`). For Black Flag we use **Payment Links** on that **same Stripe account** (Thottie & Wolf / YourNightPages). No new Stripe login, no secret keys on the site.

## One-time setup (you do this in Stripe)

1. Open [dashboard.stripe.com](https://dashboard.stripe.com) and sign in with the **YourNightPages** Stripe login.
2. Confirm you are in **Live mode** (toggle top-right) when you are ready for real cards.
3. Go to **Product catalog → Add product** (or **Payment links → New**).
4. Create one Payment Link per row below.
5. After each link is created, copy the URL (`https://buy.stripe.com/...`).
6. Paste it into `payments.js` next to that key (keep the quotes).
7. Push `main` so blackflagtuning.com picks it up.

### After-payment URL

On every Payment Link, set:

- **Success:** `https://blackflagtuning.com/?paid=1`
- **Cancel:** `https://blackflagtuning.com/#prices`

Turn on **Collect customer email** so Stripe receipts go out and you can match the order.

### Products to create

| Stripe product name | Amount | Type | `payments.js` key |
|---|---|---|---|
| Black Flag — Desk | $50 | One-time | `desk` |
| Black Flag — Log review | $175 | One-time | `log` |
| Black Flag — Street file | $495 | One-time | `street` |
| Black Flag — Send It | $795 | One-time | `sendit` |
| Black Flag — Extra revision | $125 | One-time | `revision` |
| Black Flag — Shop day | $1,150 | One-time | `shopday` |
| Black Flag — 50-file pack | $17,500 | One-time | `pack50` |
| Black Flag — 100-file pack | $27,500 | One-time | `pack100` |
| Black Flag — 250-file pack | $49,500 | One-time | `pack250` |
| Black Flag — Unlimited seat | $7,500 | One-time (1 year) or yearly | `unlimited` |
| Black Flag — Partner Standard | $295 | One-time (1 year) or yearly | `partner_standard` |
| Black Flag — Partner Premium | $795 | One-time (1 year) or yearly | `partner_premium` |
| Black Flag — Manufacturer sponsor | $4,500 | One-time (1 year) or yearly | `manufacturer` |

Yearly seats: either charge once for 12 months, or make a **recurring yearly** price if you want Stripe to renew automatically.

### Example `payments.js` after paste

```js
window.BF_PAY = {
  desk: "https://buy.stripe.com/xxxx",
  street: "https://buy.stripe.com/yyyy",
  // …
};
```

Until a key has a URL, the Buy button emails **scott@blackflagtuning.com** so nothing looks broken.

### Money and branding

Payouts stay on the YourNightPages Stripe balance. In the Dashboard you can filter by product name starting with `Black Flag —`. Optional: set the Payment Link **Title** / public description so the Stripe checkout page says Black Flag Tuning.
