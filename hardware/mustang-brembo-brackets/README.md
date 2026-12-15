# Mustang S550 — use the Mustang Brembo

2015–2023 S550. The caliper to use is the one Ford put on this car, not a Jeep caliper.

## What to buy

**Performance Pack 6-piston and the 380 x 34 mm rotor.** The base GT 4-piston and the Performance Pack 6-piston mount on the same knuckle. There is no adapter plate. Caliper, 380 mm rotor, pads, and hoses.

| Car now | Rotor | Caliper | Plate |
|---|---|---|---|
| EcoBoost / V6 | 320 mm | 2-piston | Confirm the knuckle matches the GT before a direct swap |
| GT | 352 x 32 mm | 4-piston | None. Same knuckle as the 6-piston |
| Performance Pack, Bullitt, Mach 1 | 380 x 34 mm | 6-piston Brembo | Already on the car |
| GT350 | 394 mm (15.5 in) | 6-piston, radial mount | Needs a bracket on a GT knuckle |

Hub is **5 x 114.3 mm**, bore **70.6 mm**. A Jeep 5 x 127 rotor does not fit.

## The one real adapter

GT350 calipers do not bolt to the GT knuckle. They are a radial mount, **230 mm** between centers, **M14 x 2**. Brackets for this swap are sold in two radial positions: the 380 mm Performance Pack rotor, and the 394 mm GT350 rotor. Those two positions are **7 mm** apart.

The GT knuckle hole spacing is not a published number, and the distance from the hub center to the GT350 bolts is not either. This package does not cut that plate. A guessed hole would put the caliper on the wrong circle.

On the brackets that do exist, the spindle bolts torque to **85 lb-ft** and the caliper bolts (Torx) to **136 lb-ft**.

S650 and GT500 are out of scope.

## What gets cut

`output/hub-template.dxf` is a 3 mm aluminum disc, 5 x 114.3, template bore 72.1 mm. Rotor circles are etch only.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
