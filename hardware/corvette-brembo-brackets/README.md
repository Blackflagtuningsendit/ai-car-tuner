# Corvette C7 — use the Corvette Brembo

2014–2019 C7. The caliper to use is the Corvette Brembo, not a Jeep caliper. C8 is a different car.

## What to buy

**Z51 caliper and the 345 mm rotor.** The base Stingray and the Z51 are both 4-piston Brembos. The Z51 casting has longer ears so it reaches the 345 mm rotor. Those ears are the adapter. The caliper bolts to the base spindle. No steel plate.

Base and Z51 rears are both about **338 mm**.

| Car now | Front rotor | Caliper | Plate |
|---|---|---|---|
| Stingray base (JL9) | 321 mm | 4-piston Brembo | None. Use the Z51 caliper and rotor |
| Z51 (J55) | 345 mm | 4-piston, longer ears | Already the bolt-on |
| Z06 / Grand Sport iron | 371 x 34 mm | 6-piston | Not a published bolt-on. Plate not cut |

Hub is **5 x 120.65 mm** (4.75 in), bore **70.3 mm**. That is not the Camaro's 120.0 mm. A Jeep 5 x 127 rotor does not fit. Carbon-ceramic rotors are a different hat.

The Z06 6-piston ear spacing is not in this file. Base and Z51 share a bolt spread, and the Z51 holes sit farther from the hub center because the rotor is larger. That fact does not locate a Z06 caliper. Measure the ear centers and the spindle holes before a plate is cut.

## What gets cut

`output/hub-template.dxf` only. Template bore 71.8 mm.

```bash
python3 generate_brackets.py --self-test
python3 generate_brackets.py
```
