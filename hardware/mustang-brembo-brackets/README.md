# Mustang S550 brackets for the Jeep SRT six-piston

Steel locating plates for a **2015-2023 Mustang S550**. They put the **Jeep SRT red six-piston** (box BCB85450-C) on a rotor that already bolts to this hub. The silver four-piston is the rear caliper. These are the calipers measured on the bench, not the Mustang's own Brembos.

The primary rotor is the **GT Performance Pack 380 x 34 mm** front. It is **5 x 114.3 mm**. A Jeep 5 x 127 rotor does not bolt to this hub.

**S650 (2024+)** and the GT500 are out of scope.

## Hub

| | Value | Source |
|---|---|---|
| Bolt pattern | 5 x 114.3 mm | S550 wheel pattern |
| Hub bore | 70.6 mm | 2015-2023 GT brake guide |
| Template bore | 72.1 mm | 1.5 mm over the hub |

EcoBoost, V6, and GT knuckles are not the same part. The blank has **no knuckle holes** until `knuckle_spacing_mm` is measured on this spindle.

## What gets cut

| File | Material | What it is |
|---|---|---|
| `output/hub-template.dxf` | 3 mm aluminum | 5 x 114.3 measuring disc. Red ear centers are etched for the 380 mm rotor. |
| `output/front-ear-gauge-380.dxf` | 3 mm aluminum | Two 6 mm pilots, 133.35 mm apart, 139.20 mm from the hub center. |
| `output/locating-blank.dxf` | 5/8 in A572 Grade 50 | 150 x 240 mm plate. No holes until the knuckle is measured. |
| `output/rear-single-circle.dxf` | same steel | Round plate, one rear caliper at the stock clock. No stud holes. |
| `output/rear-dual-3-9.dxf` | same steel | Round plate, calipers at 3 o'clock and 9 o'clock. No stud holes. |

Laser or waterjet the **CUT** layer only. The ear-gauge pilots are a transfer punch. They are not the ear thread. Start a bolt in the red ear by hand before drilling the plate.

## Front rotors and the red ear radius

Bench tape, on a **15.00 in (381 mm)** rotor: ears **5.25 in (133.35 mm)** apart, each hole **5.50 in (139.70 mm)** from the hub center. From that spot the holes can move **out 1/8 to 1/4 in** and the pads stay on that disc.

Hole radius on another rotor = **139.70 + (OD - 381) / 2** mm.

| Rotor | OD | Ear radius |
|---|---|---|
| EcoBoost / V6 base | 320 mm | 109.20 mm |
| GT | 352 x 32 mm | 125.20 mm |
| Performance Pack, Bullitt, Mach 1 | 380 x 34 mm | 139.20 mm |
| GT350 | 394 mm (15.5 in) | 146.20 mm |

The 380 mm rotor is 0.5 mm inside the bench radius. The 394 mm rotor is at the outside of the 1/4 in window. Look at the pad edge on a GT350 disc before cutting that gauge.

Published diameters: LMR S550 rotor chart, and the GT brake guide (base GT 352 x 32, Performance Pack 380 x 34, rear 330 x 25). Steeda lists the same 380 x 34 and 330 x 25 pair for 2015-2023 Performance Pack.

## Rear

The rear plates replace the stock rear adapter. GT and Performance Pack rears are **330 x 25 mm** (13.0 in). The silver caliper was set on a **14.00 in** rotor with its inner edge on the inner hat. Ears are **3.25 in (82.55 mm)** apart.

Center to that hat is **7.00 in minus the width from the disc edge back to the hat**. That width is not on a tape, so the silver holes are not cut. On a 330 mm rear they move **12.80 mm inward** from the 14 in bench rotor once that width exists.

## On the car

1. Cut the template, the 380 mm ear gauge, and the blanks.
2. Bolt the template to the hub. Set the gauge cross on the hub center, 12 o'clock up, and punch the red ears.
3. Measure the two knuckle bolts, set `knuckle_spacing_mm`, and rerun before the blank gets those holes.
4. Hang a 5 x 114.3 rotor of the OD on the gauge. Pads in. Both bleeders up.
5. New hoses, slack at full steer and full droop. Bleed the top bleeder.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
