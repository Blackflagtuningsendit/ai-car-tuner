"""6th-gen Camaro: the SS, 1LE, and ZL1 Brembos bolt to the base knuckle."""

CONFIG = {
    "part_prefix": "CAMARO-6G",
    "short_name": "Camaro 6th gen",
    "vehicle_title": "2016-2024 Camaro, factory Brembo on a non-Brembo car",
    "bolt_pattern_mm": 120.0,
    "hub_bore_mm": 67.1,
    "template_bore_mm": 68.6,
    "template_od_mm": 460.0,
    "front_rotors": (
        {"role": "base", "name": "LT single-piston", "od_mm": 321.0, "thickness_mm": 30.0},
        {"role": "ss", "name": "SS 4-piston Brembo", "od_mm": 345.0, "thickness_mm": 30.0},
        {"role": "use", "name": "SS 1LE 6-piston Brembo", "od_mm": 370.0, "thickness_mm": None},
        {"role": "larger", "name": "ZL1 / ZL1 1LE 6-piston Brembo", "od_mm": 390.0, "thickness_mm": None},
    ),
    "fitment": (
        "Best bolt-on: SS 1LE 6-piston and the 370 mm (14.6 in) rotor. "
        "That caliper bolts to the base single-piston knuckle and to the SS knuckle. No adapter plate. "
        "Caliper, rotor, pads, new caliper bolts, and hoses. "
        "ZL1 is the larger 390 mm (15.35 in) package and the GM install sheet also bolts the caliper to the knuckle. "
        "Plan on a 20 in wheel for the ZL1 rotor."
    ),
    "adapter": None,
    "report_intro": [
        "Cars: 2016-2024 Camaro, 5 x 120.0 mm. Hub bore is about 67.1 mm. One guide says 67.5 mm.",
        "Use the Camaro Brembo, not a Jeep or Durango caliper.",
        "The template bore is 68.6 mm, which clears 67.1 and 67.5. Do not use a Mustang or Corvette template.",
    ],
    "cut_list_extra": [
        "Do not put a steel plate between this knuckle and an SS, 1LE, or ZL1 caliper.",
        "ZZPerformance lists the 1LE 6-piston as a direct bolt-on for base and SS cars.",
        "A Jeep 5 x 127 rotor does not bolt to this hub.",
    ],
}
