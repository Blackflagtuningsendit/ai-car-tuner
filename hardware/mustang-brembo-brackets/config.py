"""S550 Mustang kit: Jeep SRT red six-piston on a rotor that bolts to this hub."""

CONFIG = {
    "part_prefix": "MUSTANG-S550",
    "short_name": "Mustang S550",
    "vehicle_title": "2015-2023 Mustang S550 locating blank for the Jeep SRT red six-piston",
    "bolt_pattern_mm": 114.3,
    "hub_bore_mm": 70.6,
    "template_bore_mm": 72.1,
    "template_od_mm": 460.0,
    "stock_front_rotor_od_mm": 352.0,
    "primary_caliper": {
        "name": "Performance Pack front rotor, Jeep SRT red six-piston",
        "rotor_od_mm": 380.0,
        "rotor_thickness_mm": 34.0,
    },
    "front_rotors": (
        {"role": "base", "name": "EcoBoost / V6 base", "od_mm": 320.0, "thickness_mm": None},
        {"role": "gt", "name": "GT and EcoBoost Performance Pack", "od_mm": 352.0, "thickness_mm": 32.0},
        {"role": "primary", "name": "GT Performance Pack, Bullitt, Mach 1", "od_mm": 380.0, "thickness_mm": 34.0},
        {"role": "alternate", "name": "GT350 / GT350R", "od_mm": 394.0, "thickness_mm": None},
    ),
    "rear": {
        "stock_rotor_od_mm": 330.0,
        "rotor_od_mm": 330.0,
        "rotor_thickness_mm": 25.0,
        "knuckle_spacing_mm": None,
        "caliper_spacing_mm": None,
        "bolt_line_to_pad_outer_mm": None,
    },
    "report_intro": [
        "Cars: 2015-2023 Mustang S550, five lug, 5 x 114.3 mm.",
        "The caliper is the Jeep SRT red six-piston measured on the bench, not the Mustang's own Brembo.",
        "Primary rotor: GT Performance Pack 380 x 34 mm. It is already 5 x 114.3 mm. A Jeep 5 x 127 rotor does not bolt to this hub.",
        "GT350 is about 394 mm front and 381 mm rear. GT500 and S650 are out of scope.",
        "A car that already has the Performance Pack knuckle for the Ford caliper still needs this plate for the Jeep caliper. The ears are not the same.",
    ],
    "cut_list_extra": [
        "Hub bore 70.6 mm is the figure in the 2015-2023 GT brake guide. Template bore is 72.1 mm.",
        "Rear on GT and Performance Pack is 330 x 25 mm. That is 13.0 in, not the 14.0 in silver bench rotor.",
        "Knuckle bolt spacing is measured on this spindle. It is not in this file.",
    ],
}
