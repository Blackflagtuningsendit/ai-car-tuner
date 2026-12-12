# Charger and Challenger brackets for a Mopar SRT Brembo

Steel locating plates for a non-SRT Charger, Challenger, 300, or Magnum, 2005 through 2023, rear-wheel drive, five lug. They let that knuckle carry a Mopar SRT Brembo.

The caliper to buy first is the **2015-2020 Charger, Challenger, or 300 six-piston**. Its rotor is **390 x 34 mm** and it is already **5 x 115 mm**, so it bolts to this hub. The **Jeep Grand Cherokee SRT and Durango SRT six-piston** is the other caliper that works. That caliper wants a **380 x 34 mm** rotor. The Jeep rotor itself is **5 x 127 mm** and will not go on this hub. Have that diameter made on 5 x 115 mm with a **71.5 mm** bore.

Do not use the 2020-and-later **400 mm** twelve-bolt rotor. The caliper is the same six-piston, and the rotor was moved outward on a different SRT knuckle. It does not match this plate.

A car that already has the SRT knuckle does not use this plate for the 2015 six-piston. That caliper bolts to the SRT knuckle with the 390 mm rotor. This plate is for the non-SRT knuckle.

## Two knuckles, one blank

| Years | Knuckle | What to check |
|---|---|---|
| 2005-2011 | Spindle | 300 from 2005, Magnum through 2008, Charger from 2006, Challenger from 2008 |
| 2012-2023 | Hub | Charger, Challenger, and 300 |
| 2011 and 2012 | Either | Look at the wheel bearing before you drill. Some 2011s are the later knuckle and some 2012s are the earlier one |

The hole spacing is not a published number, and it is not the Ram 1500's 145.85 mm. The file ships with **no knuckle holes**. Measure the two bolt centers on your knuckle, put that number in `knuckle_spacing_mm`, and run the script. The rear mount is not the front mount. Measure it on its own. Four plates per car.

AWD parks the caliper on the other side of the rotor. This kit is RWD. The 2024-and-later Charger is a different car.

## What gets cut

| File | Material | What it is |
|---|---|---|
| `output/hub-template.dxf` | 3 mm aluminum | 5 x 115 mm measuring disc. Bore 73 mm over the 71.5 mm hub. |
| `output/locating-blank.dxf` | 5/8 in A572 Grade 50 | 150 x 240 mm plate. No holes until you measure. |
| `output/locating-blank-drawing.dxf` | — | Dimensions, material, and which caliper the plate is for. |
| `output/locating-blank.step` | millimetres | The same solid. The DXF CUT layer is the profile. |
| `output/CUTLIST.txt` | — | Four plates. Order each as 7 x 10 in of 5/8 in A572. |

Laser or waterjet the CUT layer only. The red marks are the rotor circles on the template. Do not cut them.

## Rotors

| | Primary, 2015-2020 SRT six-piston | Alternate, Jeep or Durango SRT |
|---|---|---|
| Front | 390 x 34 mm, 5 x 115 mm, fits the hub | 380 x 34 mm, made on 5 x 115 mm, bore 71.5 mm |
| Rear | 350 x 28 mm SRT rotor, 5 x 115 mm | 350 x 28 mm, same bolt pattern and bore as the front |
| Caliper | six-piston front, four-piston rear | six-piston front, four-piston rear |

The Jeep donor rotor's bolt pattern is 5 x 127 mm. Leave it on the Jeep.

The rear drum has to stay iron so the parking-brake shoes still work. Measure the old drum and give that number to the rotor shop if the rear hat is made rather than bought as a Charger SRT rotor.

## Rear plates

The rear is a **round replacement for the stock adapter plate**.

| File | What it is |
|---|---|
| `output/rear-single-circle.dxf` | One caliper at the stock clock position |
| `output/rear-dual-3-9.dxf` | Two calipers at 3 o'clock and 9 o'clock |

`stock_rotor_od_mm` defaults to **320** (common non-SRT rear). `rotor_od_mm` defaults to **350** (SRT rear). The stud circle moves out by half that OD increase. Measure `rear.knuckle_spacing_mm` on the **rear** adapter. It is not the front spacing.

## Studs

Same steel-stud setup as the Ram plates. No threaded inserts.

1. After the caliper is clamped on the rotor, transfer-punch the ear holes.
2. Drill **12.5 mm** through, unless the ear hole measures about 15 mm. Then the stud is M14 and this step changes.
3. Counterbore the knuckle face **24 mm by 6 mm**.
4. Fully threaded **M12 x 1.75 class 10.9** stud. Head turned to **22 mm by 4.5 mm**, sitting below the knuckle face. TIG with ER70S-2. Keep the weld below that face.
5. Hardened washer and an all-metal lock nut on the caliper side. Not a nylock.

Confirm the ear before you buy the studs. The 2015 six-piston and the Jeep six-piston are not the same ear until you measure both.

Knuckle bolts are the stock bracket bolts in the next longer length. The plate is 5/8 inch thicker than no plate. At least 14 mm of thread has to stay in the knuckle, and the bolt must not bottom.

## On the car

1. Cut the template and four blanks. Drill knuckle holes only after you have measured that knuckle.
2. Hang the new rotor. Bolt a blank to the knuckle, snug.
3. Pads in the caliper. Outer edge of the pad about 1 mm inside the rotor. Rotor centered between the pads. Both bleeders up.
4. Punch the ears. If a punch is within 15 mm of the edge of the steel, do not drill it. The blank has to get bigger.
5. Weld the studs. Shim both studs the same amount until the rotor is centered and the hub spins free. Keep the shim stack at or under 4 mm.
6. Plan on a 20-inch SRT wheel, then test the actual wheel at full lock. A stock non-SRT 18 often will not clear.
7. New hoses. At full steer and full droop the hose has to be slack, and it cannot touch the tire or the rotor.
8. The pedal will travel farther. These calipers move more fluid than the stock sliding caliper. Bleed every top bleeder. If the pedal goes to the floor after a full bleed, do not drive it.

These files are a fabrication package for that mock-up. They are not a certified brake kit.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
