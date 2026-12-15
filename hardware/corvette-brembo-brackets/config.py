"""C7 Corvette kit: Jeep SRT red six-piston on a rotor that bolts to this hub."""

CONFIG = {
    "part_prefix": "CORVETTE-C7",
    "short_name": "Corvette C7",
    "vehicle_title": "2014-2019 Corvette C7 locating blank for the Jeep SRT red six-piston",
    "bolt_pattern_mm": 120.65,
    "hub_bore_mm": 70.3,
    "template_bore_mm": 71.8,
    "template_od_mm": 460.0,
    "stock_front_rotor_od_mm": 321.0,
    "primary_caliper": {
        "name": "Z06 / Grand Sport iron front rotor, Jeep SRT red six-piston",
        "rotor_od_mm": 371.0,
        "rotor_thickness_mm": 34.0,
    },
    "front_rotors": (
        {"role": "base", "name": "Stingray base", "od_mm": 321.0, "thickness_mm": None},
        {"role": "z51", "name": "Z51", "od_mm": 345.0, "thickness_mm": None},
        {"role": "primary", "name": "Z06 / Grand Sport iron", "od_mm": 371.0, "thickness_mm": 34.0},
    ),
    "rear": {
        "stock_rotor_od_mm": 338.0,
        "rotor_od_mm": 338.0,
        "rotor_thickness_mm": None,
        "knuckle_spacing_mm": None,
        "caliper_spacing_mm": None,
        "bolt_line_to_pad_outer_mm": None,
    },
    "report_intro": [
        "Cars: 2014-2019 Corvette C7, five lug, 5 x 120.65 mm (4.75 in), hub bore 70.3 mm.",
        "The caliper is the Jeep SRT red six-piston measured on the bench, not the Corvette's own Brembo.",
        "Primary rotor: Z06 / Grand Sport iron front, 371 x 34 mm. Bolt pattern is 120.65 mm, not the Camaro's 120.0 mm.",
        "Base Stingray front is about 321 mm. Z51 front is about 345 mm. Stingray and Z51 rears are about 338 mm.",
        "Carbon-ceramic hats and thicknesses are a different rotor. This gauge is the iron disc.",
        "C8 is a different car. This plate is C7 only.",
    ],
    "cut_list_extra": [
        "Cut a C7 template. A Camaro 120.0 mm template will not sit on these studs.",
        "Rear 338 mm is the Stingray / Z51 figure. A Z06 rear is a different disc. Confirm it before using the silver shift.",
        "Knuckle bolt spacing is measured on this spindle. It is not in this file.",
    ],
}
