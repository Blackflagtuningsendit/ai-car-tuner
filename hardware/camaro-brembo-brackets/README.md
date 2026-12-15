# Camaro 6th-gen brackets for the Jeep SRT six-piston

Steel locating plates for a **2016-2024 Camaro**. They put the **Jeep SRT red six-piston** (box BCB85450-C) on a rotor that bolts to this hub. The silver four-piston is the rear caliper. These are the bench calipers, not the Camaro's own Brembos.

The primary rotor is the **ZL1 390 mm** front (15.35 in). It is **5 x 120.0 mm**. A Jeep 5 x 127 rotor does not bolt to this hub. A Mustang or Corvette hub template does not fit these studs.

## Hub

| | Value |
|---|---|
| Bolt pattern | 5 x 120.0 mm |
| Hub bore | about 67.1 mm (one guide says 67.5) |
| Template bore | 68.6 mm |

The blank has **no knuckle holes** until `knuckle_spacing_mm` is measured on this spindle. Base, SS, 1LE, and ZL1 knuckles are not one spacing.

## What gets cut

| File | Material | What it is |
|---|---|---|
| `output/hub-template.dxf` | 3 mm aluminum | 5 x 120.0 measuring disc. Red ear centers etched for the 390 mm rotor. |
| `output/front-ear-gauge-390.dxf` | 3 mm aluminum | Two 6 mm pilots, 133.35 mm apart, 144.20 mm from the hub center. |
| `output/locating-blank.dxf` | 5/8 in A572 Grade 50 | 150 x 240 mm plate. No holes until the knuckle is measured. |
| `output/rear-single-circle.dxf` | same steel | One rear caliper at the stock clock. No stud holes. |
| `output/rear-dual-3-9.dxf` | same steel | Calipers at 3 and 9 o'clock. No stud holes. |

The gauge pilots are a transfer punch, not the ear thread.

## Front rotors and the red ear radius

Bench tape on a **15.00 in (381 mm)** rotor: ears **133.35 mm** apart, each hole **139.70 mm** from the hub center. They can move **out 1/8 to 1/4 in** on that disc.

Hole radius = **139.70 + (OD - 381) / 2** mm.

| Rotor | OD | Ear radius |
|---|---|---|
| LT base | 321 mm | 109.70 mm |
| SS | 345 x 30 mm | 121.70 mm |
| SS 1LE | 370 mm | 134.20 mm |
| ZL1 / ZL1 1LE | 390 mm | 144.20 mm |

The 390 mm rotor is 4.5 mm outside the bench radius, inside the 1/4 in outward window.

Diameters: 2016-2024 Camaro brake guide (base about 321, SS 345 x 30, 1LE about 370, ZL1 390 / 15.35 in). StopFlex lists ZL1 and ZL1 1LE factory rotors as 390 mm front and 365 mm rear. A Camaro6 rotor chart lists the LT rotor as 321 x 30.

## Rear

ZL1 rear in that StopFlex table is **365 mm**. The silver caliper's ears are **82.55 mm** apart. Its hole radius is **7.00 in minus the disc-edge-to-hat width**, which is not taped yet, so those holes are not cut. On a 365 mm rear the holes move **4.70 mm out** from the 14.00 in bench rotor once that width exists. A base Camaro rear is smaller. Use the OD of the rotor you hang.

## On the car

1. Cut the template, the 390 mm ear gauge, and the blanks.
2. Gauge cross on the hub center, 12 o'clock up, punch the red ears.
3. Measure the knuckle bolts before those holes go in the blank.
4. The rotor has to be 5 x 120.0. Bleed the top bleeder. New hoses, slack at full steer and droop.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
