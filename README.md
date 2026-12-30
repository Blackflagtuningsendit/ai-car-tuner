# Black Flag Tuning

Shop page for [blackflagtuning.com](https://blackflagtuning.com). Calibrations cover cars and trucks. The garage desk lives in `desk/`.

The homepage also links Dreamers, the [live gauges](gauges/), car diagnostics, [tools.html](tools.html) for which tool covers which make, and [unlock-yourself.html](unlock-yourself.html) for unlocking a controller. The gauge dash is Torque-style: demo mode without an adapter, Web Bluetooth for BLE ELM327 dongles, and Web Serial for USB or classic-Bluetooth serial. Live connect and performance timers unlock with the $10 gauges plan or any paid plan. Diagnostics, cloud datalogging, and the tune vault unlock with the $20 modules or the matching Desk, Log, or Tune plan.

A free account is required before the shop, desk, parts catalog, or [forum.html](forum.html) will open. The forum is for builds and general questions. Accounts and posts live in the app database.

Menu on the homepage:

- Desk — $50
- Log review — $175
- Unlocks — American trucks. If the customer already owns the tool, we write the calibration for that tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks.
- Compacts — a separate service from Unlocks. If they already own the tool, we write the tune for it. v1 is the OBD-readable orphans. v2 is the locked bench families, which they unlock themselves.
- [UNLOCKING.md](UNLOCKING.md) — the research notes: tool matrix, American families, sport compacts, what the tool has to do, and what this shop will not do. Research only. Customers use these notes at their own risk.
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

Hosting target: **Cloudflare Pages** (see `docs/CLOUDFLARE.md`). Pay buttons call `/api/checkout` with the **same Stripe account as yournightpages.com** (`STRIPE_SECRET_KEY` on the Pages project). A matching test code in `GOD_CODE` grants the menu item and charges nothing.

The phone app is `phone/`. On a phone, open [blackflagtuning.com/phone](https://blackflagtuning.com/phone/) and add it to the home screen (Android install, or Safari Share → Add to Home Screen). The same UI is the store project:

- `android/` — Android Studio. Application id `com.blackflagtuning.app`, target SDK 36. Open the folder and run on a phone. Pay links open the site in the browser. The Play bundle is `cd android && ./gradlew bundleRelease`, signed with the upload key from `android/keystore.properties` (not in git) or the `BFT_UPLOAD_*` environment variables. Raise `versionCode` in `android/app/build.gradle` for every upload.
- The store builds load `phone/` from `file:` and leave out the Desk ($50 browser software), because Play and App Store billing rules cover it. Calibration work, packs, and listings stay. The privacy policy is [privacy.html](privacy.html).
- `ios/` — Xcode. Bundle id `com.blackflagtuning.app`, iPhone. Open `ios/BlackFlagTuning.xcodeproj`, set your team, and run.

The phone does not flash a controller and does not program keys. Estimates are a conversation for HP Tuners, EFI Live, or MHD.

`muscle-scan/` is the adapter CLI. An STN2120 runs full mode. An ELM327 clone runs software framing and says so. An HC-05 mini dongle is rejected at probe.

The desk does not flash an ECU. Calibrations are written in licensed software from a saved stock file. The Scan page is generic SAE J1979, read-only: stored, pending, and permanent codes. Mode 04, Mode 05, and Mode 08 stay behind a confirmation, and each one you confirm is written in the journal. Packs in `desk/packs/` are names and descriptions only. [diy.html](diy.html) is the steps for doing that scan yourself. [unlock-yourself.html](unlock-yourself.html) explains how the customer unlocks a controller in the tool they already own. Black Flag Tuning does not perform unlocks. Tune steps are not included on that page. Disclaimer: Black Flag Tuning is not responsible for any damage to the car resulting from the unlock.
