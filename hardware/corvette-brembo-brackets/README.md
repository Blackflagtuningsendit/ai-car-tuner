# Corvette C7 brackets for the Jeep SRT six-piston

Steel locating plates for a **2014-2019 Corvette C7**. They put the **Jeep SRT red six-piston** (box BCB85450-C) on a rotor that bolts to this hub. The silver four-piston is the rear caliper. These are the bench calipers, not the Corvette's own Brembos.

The primary rotor is the **Z06 / Grand Sport iron front, 371 x 34 mm**. The bolt pattern is **5 x 120.65 mm (4.75 in)**. That is not the Camaro's 120.0 mm. A Jeep 5 x 127 rotor does not bolt to this hub.

**C8** is out of scope. Carbon-ceramic rotors are a different hat and thickness. This gauge is the iron disc.

## Hub

| | Value | Source |
|---|---|---|
| Bolt pattern | 5 x 120.65 mm | C7 Stingray wheel guide |
| Hub bore | 70.3 mm | same |
| Template bore | 71.8 mm | 1.5 mm over the hub |

The blank has **no knuckle holes** until `knuckle_spacing_mm` is measured on this spindle.

## What gets cut

| File | Material | What it is |
|---|---|---|
| `output/hub-template.dxf` | 3 mm aluminum | 5 x 120.65 measuring disc. Red ear centers etched for the 371 mm rotor. |
| `output/front-ear-gauge-371.dxf` | 3 mm aluminum | Two 6 mm pilots, 133.35 mm apart, 134.70 mm from the hub center. |
| `output/locating-blank.dxf` | 5/8 in A572 Grade 50 | 150 x 240 mm plate. No holes until the knuckle is measured. |
| `output/rear-single-circle.dxf` | same steel | One rear caliper at the stock clock. No stud holes. |
| `output/rear-dual-3-9.dxf` | same steel | Calipers at 3 and 9 o'clock. No stud holes. |

The gauge pilots are a transfer punch, not the ear thread.

## Front rotors and the red ear radius

Bench tape on a **15.00 in (381 mm)** rotor: ears **133.35 mm** apart, each hole **139.70 mm** from the hub center. They can move **out 1/8 to 1/4 in** on that disc.

Hole radius = **139.70 + (OD - 381) / 2** mm.

| Rotor | OD | Ear radius |
|---|---|---|
| Stingray base | 321 mm | 109.70 mm |
| Z51 | 345 mm | 121.70 mm |
| Z06 / Grand Sport iron | 371 x 34 mm | 134.70 mm |

The 371 mm rotor puts the holes 5.0 mm inside the bench radius so the pads stay on the smaller disc.

Diameters: C7 brake guide and the Stingray wheel guide (base about 321 front / 338 rear, Z51 about 345 front / 338 rear, 5 x 120.65, bore 70.3). Alcon lists the Z06 / Grand Sport iron front at **371 x 34 mm**.

## Rear

Stingray and Z51 rears are about **338 mm**. The silver ears are **82.55 mm** apart. The hole radius is **7.00 in minus the disc-edge-to-hat width**. That width is not taped, so the silver holes are not cut. On a 338 mm rear they move **8.80 mm inward** from the 14.00 in bench rotor once that width exists. A Z06 rear is a different disc. Confirm it before using that shift.

## On the car

1. Cut the C7 template, the 371 mm ear gauge, and the blanks. Do not use the Camaro template.
2. Gauge cross on the hub center, 12 o'clock up, punch the red ears.
3. Measure the knuckle bolts before those holes go in the blank.
4. The rotor has to be 5 x 120.65. Bleed the top bleeder.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
