# Black Flag Tuning

Shop page for [blackflagtuning.com](https://blackflagtuning.com). Calibrations cover cars and trucks. The garage desk lives in `desk/`.

Menu on the homepage:

- Desk — $50
- Log review — $175
- Unlocks — if they already own the tool, we unlock that VIN on it and write the file there, at their own risk. The honest tool matrix links VW_Flash, PCMFlash, BitBox, Autotuner, Flex, CMD, WinOLS, ECM Titanium, TunerPro, python-can, can-utils, and SavvyCAN. The American family matrix marks which controllers can be read and which are virtual-only. Credits, bench, or map license, quoted from the VIN. The desk picks the path. The desk does not compute a key or drive a harness.
- Street file — $495
- Send It — $795
- Extra revision — $125
- Shop day — $1,150 plus travel
- 50-file pack — $17,500 ($350 each)
- 100-file pack — $27,500 ($275 each)
- 250-file pack — $49,500 ($198 each)
- Unlimited tuner seat — $7,500 / year
- Partner Standard listing — $295 / year
- Partner Premium listing — $795 / year
- Manufacturer sponsor — $4,500 / year

Partner outreach copy, lead sheet, and Mopar notes live in `outreach/`.

Hosting target: **Cloudflare Pages** (see `docs/CLOUDFLARE.md`). Pay buttons call `/api/checkout` with the **same Stripe account as yournightpages.com** (`STRIPE_SECRET_KEY` on the Pages project).

The desk does not flash an ECU. Calibrations are written in licensed software from a saved stock file.
