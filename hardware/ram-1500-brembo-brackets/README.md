# Ram 1500 brackets for Grand Cherokee and Durango SRT Brembos

Steel adapter plates for a 2016 Ram 1500 (old body, five lug). They put the Jeep Grand Cherokee SRT and Durango SRT Brembo calipers on the Ram knuckles. The front rotor in this package is the **2004-2006 Ram SRT-10** rotor, which is already 5 x 139.7 mm and bolts to this hub. The rear uses the SRT **13.78 inch** rotor.

The 2016 Ram's own rear rotor is already 350 x 22 mm, which is 13.8 inches, not 15. The rear Brembo rotor is the same diameter and thicker (28 mm). The rotor that grows is the front: stock is 336 x 28 mm (13.2 inches). The SRT-10 front rotor is 380 x 35.5 mm (15.0 inches). The six-piston Brembo was designed around a 380 x 34 mm rotor, so this disc is 1.5 mm thicker.

There is no Stinger trim on a 2016 Ram 1500. These plates match that truck. Count the wheel studs before cutting. This body has five. The 2019-and-later new body has six, and these files do not fit it.

## What gets cut

| File | Material | What it is |
|---|---|---|
| `output/hub-template.dxf` | 3 mm aluminum | Measuring disc. Bolt it to the hub. |
| `output/front-locating-blank.dxf` | 5/8 in A572 Grade 50 steel | Front plate profile. Cut this. Two per truck. Knuckle holes only. |
| `output/front-blank-drawing.dxf` | — | Same plate with dimensions, tolerances, and the material callout. |
| `output/front-locating-blank.step` | millimetres | Faceted solid of that plate for CAM. The DXF CUT layer is the profile if the two disagree. |
| `output/CUTLIST.txt` | — | Stock sizes, hole chart, and the rotor the plate is drawn around. |
| `output/stud-section.svg` | — | How the stud sits in the plate. |
| `output/rear-locating-blank.dxf` | same steel | Written after you measure the rear bolt spacing and rerun the script. |

Laser or waterjet **the CUT layer only**. The DIM and TITLE layers are the drawing. The red ETCH layer is notes. Do not cut those.

The stud holes are not in the blank on purpose. The six-piston ears and the Ram knuckle holes are not in a published drawing together. Drill the studs after the caliper is sitting on the real rotor.

## Rotors

The front rotor is a production part, not a custom hat. Raybestos **780217** (2004-2006 Ram SRT-10 front) publishes 380 mm diameter, 35.5 mm nominal thickness (discard 33.9 mm), 5 x 139.7 mm, 78.5 mm center bore, and 76.5 mm overall height. EBC lists the thickness as 36 mm. Measure the rotor you have. A Grand Cherokee or Durango SRT rotor is 5 x 127 mm with a 72 mm bore and does not bolt to this hub.

| | Front, Raybestos 780217 | Rear |
|---|---|---|
| Diameter x thickness | 380 x 35.5 mm | 350 x 28 mm |
| Bolt pattern | 5 x 139.7 mm | 5 x 139.7 mm |
| Center bore | 78.5 mm | 77.8 mm |
| Overall height | 76.5 mm | set at assembly |
| Parking brake | none | iron drum, same inside diameter as the old Ram rotor |

Overall height is the distance from the rotor's hub face to the outboard disc face. The disc midplane on the 780217 is 76.5 minus half of 35.5, which is **58.75 mm outboard of that hub face**. A WK2 SRT rotor is shorter overall (about 54 mm) and 34 mm thick, so on the same hub flange its disc would sit about 22 mm farther inboard than this one. That comparison does not locate the Ram knuckle. The knuckle face to hub flange distance is a measurement on this truck, and it is not in the STEP. Do not machine a spacer out of the 22 mm figure.

The hub pilot is 77.8 mm and the rotor bore is 78.5 mm, so the pilot has clearance. Center the rotor on the studs and check runout. The extra 1.5 mm of thickness comes out of the gap the caliper had around a 34 mm rotor, about 0.75 mm per face. Confirm the caliper throat clears the disc before the studs are welded.

Measure the parking-brake drum on the old rear rotor and give that number to the rotor shop. Do not reuse a 2500/3500 drum figure for this 1500. The drum has to be iron. The front rotor in this package is the one-piece SRT-10 casting, so the front does not get an aluminum hat. On the rear, the drum surface has to stay iron so the parking-brake shoes still work.

On the rear, set the hat depth at assembly so the rotor sits in the middle of the caliper. On the front, the SRT-10 overall height is fixed. Center the caliper on the disc with the same shim stack on both studs, and keep that stack at or under 4 mm. More than that means the knuckle-face to hub-flange distance needs a measured spacer. The plate does not set the front axial position by itself.

## Plate

5/8 inch ASTM A572 Grade 50. One blank is shared by the left and the right. Make two fronts. The counterbore goes on the face that sits against the knuckle, so the two plates are mirrors once the studs are in.

Front knuckle holes in the file are **145.85 mm** apart (5.742 in), **15.5 mm** diameter, for the M14 bolts. That spacing is the mount-hole figure on the replacement bracket for these trucks (Cardone 14-1247, Mopar 5080566). Put a caliper on your knuckle and check it. If your measurement is off by more than 0.4 mm, change `front.knuckle_spacing_mm` and run the script again before you cut.

The blank is 140 mm wide and 210 mm tall, with the holes on the long centerline. That leaves steel on both sides of the bolts so the stud punch can land inboard or outboard of them.

`output/front-blank-drawing.dxf` is the inspection drawing. Hole spacing is 145.85 mm, tolerance ±0.15 mm. The profile tolerance is ±0.50 mm. The hole diameter is 15.50 mm, +0.20/0. `output/CUTLIST.txt` is the stock to order: a 6 x 9 in piece of 5/8 in plate per blank, or one 6 x 18 in bar for the pair. Run `python3 generate_brackets.py` again after any measurement change so the DXF, the STEP, and the cut list stay together.

## Studs

This is the steel-stud setup, with no separate caps and no threaded inserts.

1. Drill the punched mark **12.5 mm** through.
2. Counterbore the knuckle face **24 mm diameter by 6 mm deep**.
3. Use a fully threaded **M12 x 1.75 class 10.9** stud. Turn the head down to **22 mm diameter by 4.5 mm thick**, with coolant, so the head sits about 1.5 mm below the knuckle face. Start from an 80 mm bolt and cut it to length after you measure the caliper ear.
4. TIG around the head with ER70S-2. Keep the weld below the knuckle face. If it stands proud, grind it flush. The plate has to sit flat.
5. The thread sticks out the caliper side. Hardened washer, then an all-metal lock nut (not a nylock; brake heat kills the nylon). The washer has to cover the hole in the aluminum ear without hanging off the ear face.

Length past the plate: ear thickness, plus a 3 mm washer, plus the nut, plus a couple of threads.

Confirm the ear hole before you buy studs. The SRT bolts are commonly an 18 or 19 mm head, which fits an M12 shank. If the ear hole measures about 15 mm, the stud is M14, not M12, and the stud drawing has to change with it.

Nut torque for an M12 x 1.75 class 10.9 stud, lightly oiled, is about **115 N·m**. That is a standard fastener figure for that size and grade, not a Jeep torque. If you kept the donor bolt size, use the donor truck's torque for that bolt.

## Bolts into the knuckle

New bolts. The old ones are thread-locked and the stack height changes.

| | Front | Rear |
|---|---|---|
| Thread | M14 x 2.0, class 10.9, 21 mm head | same |
| Torque | 176 N·m (130 ft-lb) | 179 N·m (132 ft-lb) |
| Source | 2016 Ram 1500 service manual, caliper adapter bolts | same |

Have M14 x 2.0 x 60 mm and x 70 mm on the bench. Medium threadlocker. At least 14 mm of thread has to be in the knuckle, and the bolt must not bottom. The front replacement bolt (Carlson H810) is M14 x 2.0 with about 38 mm of thread. The rear replacement bolt (Dorman 14014) is only about 36 mm of thread, so the rear hole may be shallow. Check depth with a wire before you cut a long bolt off.

## Putting the studs in the right place

1. Cut the template and the front blanks only after the 145.85 mm check.
2. Hang the SRT-10 380 x 35.5 mm rotor on the hub. Lug nuts snug.
3. Bolt a blank to the knuckle with the new M14 bolts, snug, not final torque.
4. Pads in the caliper. Clamp the caliper on the rotor so the outer edge of the pad is about 1 mm inside the rotor edge, the rotor is centered between the pads, and both bleeder screws are up.
5. Transfer-punch the two ear holes onto the plate.
6. Pull it off. If a punch is within 15 mm of the edge of the steel, do not drill it. Measure and rerun the script so the blank is bigger.
7. If the punch marks are more than 25 mm away from the knuckle-bolt line, radially, stop and run measured mode before you weld. A 5/8 inch plate is enough when those two hole groups are close. A longer offset needs the thicker plate the report names.
8. Drill, counterbore, weld the studs, grind the knuckle face flat.
9. Assemble with the same thickness of washer-shim on both studs until the rotor is centered and the wheel spins without pad drag. Keep the shim stack at or under 4 mm. More than that means the hat depth is wrong.
10. Torque the knuckle bolts and the stud nuts.

The same steps make the rears, after the rear blank exists.

### Rear plates

The rear is a **replacement for the stock square adapter plate**, not a second rectangular blank.

| File | What it is |
|---|---|
| `output/rear-single-circle.dxf` | Round plate, one caliper at the **stock clock** position |
| `output/rear-dual-3-9.dxf` | Round plate, two calipers at **3 o'clock and 9 o'clock** |

Knuckle bolts stay on the stock adapter holes. If the rear rotor stays **350 mm**, the caliper stays at the stock radial distance. If you go bigger, the stud circle moves out by **half the OD increase**.

Pull the two rear 21 mm-head adapter bolts. Measure center to center. Set `rear.knuckle_spacing_mm`. Optionally set `rear.caliper_spacing_mm` and `rear.bolt_line_to_pad_outer_mm` to cut the stud holes, or punch them on the car. Run:

```bash
python3 generate_brackets.py
```

Cut two singles, or two duals, depending on the kit. Dual needs two hoses per side and both bleeders up.

### Measured mode, if you want the laser to cut the stud holes

Bolt `hub-template.dxf` to the hub, truck level, bracket off. Origin is the hub center. X is toward the rear of the truck. Y is up. Record both knuckle-hole centers in millimetres.

On the bench, pads installed:

- `caliper_spacing_mm`: center to center of the two ear holes
- `bolt_line_to_pad_outer_mm`: perpendicular distance from the line through those holes to the outer edge of the friction material

```json
{
  "source": "measured",
  "measured": [
    {
      "axle": "front",
      "knuckle_holes_mm": [[130.0, 72.9], [130.0, -72.9]],
      "caliper_spacing_mm": 139.7,
      "bolt_line_to_pad_outer_mm": 45.0,
      "rotor_od_mm": 380
    }
  ]
}
```

The numbers in that sample are not this truck. They only show the shape of the file. The script places both studs on one circle, 1 mm of pad inside the rotor edge, and rotates the caliper around the hub only as far as it must so the stud holes clear the knuckle holes by 8 mm. Read the clocking angle in `output/REPORT.txt` and look at the knuckle before you cut. If the caliper would hit the knuckle, the tie rod, or the axle at that angle, do not cut that file.

The report also names the plate thickness. Cut that thickness, not a thinner one. The thickness check is a straight beam under a hard stop (about a 6,200 lb truck, 1 g, a 140.5 inch wheelbase, center of gravity assumed at 0.75 m). It is there to pick a plate. It is not a finite-element analysis.

## Lines, shield, wheel, pedal

- New braided hoses. Match the banjo to the caliper port and the other end to the Ram hard line. At full steer and full droop the hose has to be slack, and it cannot touch the tire or the rotor.
- Trim the dust shield only where the new rotor or the plate hits it.
- The front caliper is wide. Plan on a 20-inch wheel and then test the actual wheel at full lock. A 17 or an 18 often will not clear.
- Stock front pistons are 2 x 54 mm (about 45.8 cm²) in the 2016 service manual. The SRT six-piston is about 75.4 cm² in RacingBrake's listing, and the four-piston rear is larger than the Ram's single 54 mm piston too. The pedal will travel farther. Bleed every top bleeder. The later Durango calipers carry the crossover inside the body. The earlier Jeep calipers use an external tube. Bleed both halves either way.
- If the pedal sinks or goes to the floor after a full bleed, do not drive it. The master cylinder may not move enough fluid.

## Before it rolls

- Pad outer edge about 1 mm inside the rotor, both sides.
- Rotor centered in the caliper, within about 0.5 mm.
- No drag when you spin the hub by hand.
- Wheel clear at full lock and at full droop.
- Pedal hard, and it stays put if you hold it.
- First stops in an empty lot, slow, then a little faster. The rear tires should not lock before the fronts.

These files are a fabrication package for that mock-up. They are not a certified brake kit.
