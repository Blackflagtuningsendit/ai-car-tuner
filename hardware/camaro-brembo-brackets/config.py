"""6th-gen Camaro kit: Jeep SRT red six-piston on a rotor that bolts to this hub."""

CONFIG = {
    "part_prefix": "CAMARO-6G",
    "short_name": "Camaro 6th gen",
    "vehicle_title": "2016-2024 Camaro locating blank for the Jeep SRT red six-piston",
    "bolt_pattern_mm": 120.0,
    "hub_bore_mm": 67.1,
    "template_bore_mm": 68.6,
    "template_od_mm": 460.0,
    "stock_front_rotor_od_mm": 321.0,
    "primary_caliper": {
        "name": "ZL1 front rotor, Jeep SRT red six-piston",
        "rotor_od_mm": 390.0,
        "rotor_thickness_mm": None,
    },
    "front_rotors": (
        {"role": "base", "name": "LT base", "od_mm": 321.0, "thickness_mm": 30.0},
        {"role": "ss", "name": "SS four-piston package", "od_mm": 345.0, "thickness_mm": 30.0},
        {"role": "alternate", "name": "SS 1LE six-piston", "od_mm": 370.0, "thickness_mm": None},
        {"role": "primary", "name": "ZL1 / ZL1 1LE", "od_mm": 390.0, "thickness_mm": None},
    ),
    "rear": {
        "stock_rotor_od_mm": 365.0,
        "rotor_od_mm": 365.0,
        "rotor_thickness_mm": None,
        "knuckle_spacing_mm": None,
        "caliper_spacing_mm": None,
        "bolt_line_to_pad_outer_mm": None,
    },
    "report_intro": [
        "Cars: 2016-2024 Camaro 6th gen, five lug, 5 x 120.0 mm.",
        "The caliper is the Jeep SRT red six-piston measured on the bench, not the Camaro's own Brembo.",
        "Primary rotor: ZL1 390 mm (15.35 in). It is 5 x 120. A Jeep 5 x 127 rotor does not bolt to this hub.",
        "SS is 345 x 30 mm. SS 1LE is about 370 mm. Base LT is about 321 mm. The ear radius for each is in the report.",
        "ZL1 rear is 365 mm. A base car's rear is smaller. Use the rear OD of the rotor you hang.",
        "Hub bore is smaller than Mustang and Corvette. One guide says 67.5 mm. The template bore is 68.6 mm, which clears 67.1 and 67.5.",
    ],
    "cut_list_extra": [
        "Do not use a Mustang or Corvette hub template. This bolt circle is 120.0 mm.",
        "ZL1 rear 365 mm is the StopFlex factory table for 2017-2024 ZL1. Confirm the rotor in hand.",
        "Knuckle bolt spacing is measured on this spindle. It is not in this file.",
    ],
}
