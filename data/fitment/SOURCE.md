# US-market vehicles, model years 1996–2027 (Black Flag Tuning fitment data)

Built for the Black Flag Tuning (BFT) web app year / make / model / engine fitment selector, plus a tuning-platform table for the priority cars (American muscle, sport compact, Euro performance).

- **Date pulled:** December 30, 2026 (all source downloads are timestamped that morning, ET).
- **Coverage:** model years 1996 through 2027, 90 makes, 35,966 vehicle rows.

## Files

| File | What it is | Rows |
|---|---|---|
| `vehicles_1996plus.csv` | Main vehicle table, one row per EPA vehicle configuration | 35,966 |
| `vehicles_1996plus_pg.csv` | Same data, formatted for Postgres `\copy` (identical to the main CSV) | 35,966 |
| `vehicles_1996plus.sqlite` | SQLite database: `vehicles`, `fitment_options` (view), `vpic_only_models`, `tuning_platforms`, `tuning_platform_sources` | see below |
| `schema.sql` | Postgres schema for `vehicles`, `fitment_options`, `vpic_only_models`, with the `\copy` command | – |
| `ymm_tree.json` | Nested picker data: year → make → base model → engine labels (32 model years) | – |
| `vpic_only_models.csv` | NHTSA vPIC year/make/model combinations with no EPA match | 2,268 |
| `tuning_platforms.csv` | Priority tuning platforms by generation | 240 |
| `tuning_platform_sources.csv` | One row per (platform id, source URL) | 461 |
| `tuning_platforms.sql` | Postgres `CREATE TABLE` for `tuning_platforms` and `tuning_platform_sources` | – |
| `build_vehicle_db.py` | Script that built the vehicle tables | – |
| `build_tuning_platforms_v2.py` | Script that builds `tuning_platforms.*` from `tuning_research/data_tier{1,2,3}.py` and loads them into SQLite | – |
| `build_stats.json` | Build statistics and gap breakdown | – |

SQLite row counts: `vehicles` 35,966 · `fitment_options` 15,871 · `vpic_only_models` 2,268 · `tuning_platforms` 240 · `tuning_platform_sources` 461.

## Sources

1. **EPA fuel economy data (fueleconomy.gov), `vehicles.csv`.** Official download: https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip
   The official URL returned a maintenance page / HTTP 503 on December 30, 2026 (still HTTP 503 when rechecked later that day), so a public mirror was used instead:
   - Mirror file: https://huggingface.co/datasets/samyakbayar/vehicle-fuel-economy/resolve/main/fuel_economy.csv
   - Dataset page: https://huggingface.co/datasets/samyakbayar/vehicle-fuel-economy
   - Local copy: `raw/mirrors/hf_samyakbayar_fuel_economy.csv` (25,393,723 bytes, 50,744 rows, model years 1984–2027, SHA-256 `b15c18baaa6fcf6640d69dd549bf5a40413ae31e9d9953773dccc050b21a62e0`; matches a fresh download of the mirror).
   - The mirror carries the EPA columns plus some extra derived columns. Only the EPA columns are used. Because it is a third-party copy, re-pull from fueleconomy.gov when that site is back up and diff, to confirm nothing changed.
2. **NHTSA vPIC database dump, December 2026.** https://vpic.nhtsa.dot.gov/downloads/vPICList_lite_2026_12.plain.zip (listed on the vPIC downloads page). Local copy `raw/vpic_plain.zip` (76,760,016 bytes, SHA-256 `53ddb895add3fa4224db580c34dc7163197b44ccadaefc7d22cd539d74ddb2ef`). Used to cross-check model coverage and to list models the EPA data does not include (`vpic_only_models.csv`).
3. **Tuning platforms:** Wikipedia model/generation pages, manufacturer press releases (Honda News, Subaru releases republished by The Auto Channel), and tuning vendor support lists (HP Tuners https://www.hptuners.com/vehicles/, EcuTek https://www.ecutek.com/, Hondata, KTuner, bootmod3, COBB via a retailer listing). Every `tuning_platforms` row cites at least one URL in `source_urls`.

## `vehicles` columns

| Column | Meaning |
|---|---|
| `id` | Unique row id (primary key) |
| `epa_id` | EPA vehicle id from the source file |
| `year` | Model year |
| `make`, `make_slug` | Make name and URL-safe slug |
| `model`, `model_slug` | EPA model name (can include trim/body detail) and slug |
| `base_model`, `base_model_slug` | Model name with trim/body detail removed, for the model picker |
| `trim` | Trim text split out of the EPA model name, when present |
| `engine_label`, `engine_slug` | Engine description for the engine picker (e.g. displacement + cylinders + induction) and slug |
| `displacement_l`, `cylinders` | Engine displacement (litres) and cylinder count |
| `turbo`, `supercharged`, `forced_induction` | Forced-induction flags and label |
| `transmission`, `transmission_type`, `transmission_speeds`, `transmission_descriptor` | Transmission as given by EPA, split into type/speeds |
| `drive`, `drivetrain` | Drive as given by EPA and normalized drivetrain |
| `fuel_type`, `fuel_type_primary`, `fuel_type_secondary`, `atv_type` | Fuel and alternative-fuel type |
| `is_electric`, `is_hybrid`, `is_plugin_hybrid` | Electrification flags |
| `vehicle_class`, `body_category` | EPA vehicle class and a simplified body category |
| `engine_descriptor`, `ev_motor`, `start_stop` | EPA engine descriptor, EV motor, start-stop |
| `mpg_city`, `mpg_highway`, `mpg_combined` | EPA fuel economy |
| `engine_family`, `engine_family_basis` | Engine family/code where known, and how it was set (`inferred` or `epa_descriptor`) |
| `performance_category` | `american_muscle`, `sport_compact`, `euro_performance`, or `other` |
| `priority_tier` | `1` (american_muscle), `2` (sport_compact), `3` (euro_performance), `none` (other) |
| `bft_performance` | Narrower BFT platform flag (mostly American muscle) |
| `bft_platform` | BFT platform name, when flagged |
| `source` | `EPA fueleconomy.gov vehicles.csv` on every row |

### Counts

- performance_category / priority_tier: other / none 29,606 · american_muscle / 1 2,334 · sport_compact / 2 1,107 · euro_performance / 3 2,919.
- `bft_performance` = true on 2,203 rows.
- `engine_family` filled on 6,762 rows (6,694 inferred, 68 from the EPA descriptor); blank on 29,204.
- Distinct year / make / base model combinations: 9,156. Fitment engine options (view): 15,871.

### Sanity check (December 30, 2026)

- 35,966 rows in both CSVs, 45 columns, files identical.
- `id` unique across all rows.
- No blanks in `make_slug`, `model_slug`, `base_model_slug`, `engine_slug`, `performance_category`, `priority_tier`.
- SQLite `integrity_check` = ok.
- No fixes were needed. Notes, left as-is: 36 pairs of rows are identical except `id`/`epa_id` (they are separate EPA records, e.g. 1996 Mercedes-Benz S320), and 1,365 groups share year/make/model/engine/transmission/drive but differ in fuel type or descriptor. Pontiac Firebird performance models appear under base model `Firebird/Formula`; BMW 335i appears under base model `3 Series`.

## `tuning_platforms` columns

| Column | Meaning |
|---|---|
| `id` | `T1-001`, `T2-001`, `T3-001` … (tier + sequence) |
| `priority_tier` | 1 American muscle, 2 sport compact, 3 Euro |
| `performance_category` | `american_muscle`, `sport_compact`, `euro_performance` |
| `year_start`, `year_end` | US model-year range for that generation/variant |
| `make`, `model` | Make and model |
| `trims` | Trims/variants covered by the row |
| `engine_code` | Engine code or common name (LS1, Coyote, 5.7 HEMI, EJ257, N54B30 …) |
| `displacement_l` | Litres (text, because a row can cover more than one engine) |
| `induction` | Naturally aspirated, Turbocharged, Twin-turbo, Supercharged |
| `stock_hp`, `stock_torque_lbft` | Stock ratings; text, because a row can list ratings by year, trim or transmission |
| `ecu_pcm` | ECU/PCM, only when a cited source names it |
| `tuning_software` | Tuning tools whose support list names this vehicle, with the listed year range |
| `source_urls` | Source URLs, separated by ` \| ` |
| `notes` | Caveats, conflicting sources, conversions |

Rows: tier 1 = 124, tier 2 = 69, tier 3 = 47 (total 240).

Rules used: a field is left blank when no fetched source gave it. Where a source gave only kW, N·m or PS, the converted hp / lb-ft is shown with the original unit in parentheses. PS figures were not converted unless noted. Tuning software is listed only when a vendor or retailer page lists that vehicle.

## Known gaps

### Vehicle list (from `build_stats.json`)

NHTSA vPIC lists 11,871 year/make/model combinations (car/truck/MPV) for 1996+; 9,603 matched an EPA model. The 2,268 unmatched are in `vpic_only_models.csv`, with these reasons:

| Reason | Count |
|---|---|
| Not matched by name (may be named differently in EPA, low volume, or not EPA-rated) | 950 |
| Make not in EPA for this year | 631 |
| Medium/heavy-duty commercial truck (outside EPA light-duty ratings) | 351 |
| Likely heavy-duty / over 8,500 lb GVWR (EPA does not rate) | 203 |
| Van (may be over EPA weight limit or named differently in EPA) | 121 |
| Chassis cab / incomplete / commercial vehicle | 12 |

EPA makes that could not be mapped to a vPIC make: BMW Alpina, Bugatti Rimac, London Taxi, Quantum Technologies, Qvale, Roush Performance, SRT, STI, Scion, Tecstar LP, VPG.

Other limits:
- EPA data has no horsepower, torque, or engine code. `engine_family` is mostly inferred and blank for most rows.
- Heavy-duty pickups (2500/3500), vans and chassis cabs are largely missing because EPA does not rate them.
- The EPA source is a mirror, not the official file (see Sources).

### Tuning platforms

- `ecu_pcm` is blank on 228 of 240 rows. It is filled only where the HP Tuners or Hondata list names the ECU (VW/Audi ECU families, Honda/Acura ECU codes).
- `stock_hp` is blank on 38 rows, mostly where the only figure found was a European PS rating or no US figure was found: VW GTI/Golf R, Fiesta ST, Genesis Coupe, GR86/BRZ (2nd gen), GR Corolla, Elantra N, Evo IX/X US ratings, Porsche Cayman S/Boxster S, Mini Cooper S/JCW, BMW 135i/M235i/M240i, Audi RS 3.
- `stock_torque_lbft` is blank on 75 rows.
- VW GTI and Golf R are listed under tier 2 (sport compact) only, although the brief also names them under Euro.
- Mazda RX-7 FD is included, but its US model years were 1993–1995, before 1996.
- Sources disagree on the 1998–2002 Trans Am WS6 horsepower (see that row's notes).
- COBB's own vehicle list returned HTTP 403, so COBB coverage is cited from a retailer listing and only for the 2004–2007 Subaru WRX/STI.
