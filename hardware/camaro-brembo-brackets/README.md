# Camaro 6th gen — use the Camaro Brembo

2016–2024 Camaro. The caliper to use is the Camaro Brembo, not a Jeep caliper.

## What to buy

**SS 1LE 6-piston and the 370 mm (14.6 in) rotor.** That caliper bolts to the base single-piston knuckle and to the SS knuckle. No adapter plate. Caliper, rotor, pads, new caliper bolts, and hoses.

| Car now | Front rotor | Caliper | Plate |
|---|---|---|---|
| LT | 321 x 30 mm | single-piston | None for an SS, 1LE, or ZL1 caliper |
| SS | 345 x 30 mm | 4-piston Brembo | None. 1LE caliper, rotor, and lines |
| SS 1LE | 370 mm | 6-piston Brembo | Already the bolt-on |
| ZL1 / ZL1 1LE | 390 mm (15.35 in) | 6-piston Brembo | GM bolts this caliper to the knuckle. 20 in wheel |

Hub is **5 x 120.0 mm**. Bore is about **67.1 mm**. One guide says 67.5 mm. The template bore is 68.6 mm and clears both. Do not use a Mustang or Corvette template. A Jeep 5 x 127 rotor does not fit.

ZZPerformance sells the 1LE 6-piston as a direct fit on base and SS cars. The Chevrolet Performance ZL1 front kit install sheet bolts the caliper to the knuckle on V6 and SS cars.

## What gets cut

`output/hub-template.dxf` only. A steel plate between this knuckle and those calipers would move the pad off the rotor.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
