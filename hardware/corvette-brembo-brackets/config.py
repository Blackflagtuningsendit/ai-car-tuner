"""C7 Corvette: the Z51 caliper is the base caliper with longer ears."""

CONFIG = {
    "part_prefix": "CORVETTE-C7",
    "short_name": "Corvette C7",
    "vehicle_title": "2014-2019 Corvette C7, Z51 or Z06 brakes on a base Stingray",
    "bolt_pattern_mm": 120.65,
    "hub_bore_mm": 70.3,
    "template_bore_mm": 71.8,
    "template_od_mm": 460.0,
    "front_rotors": (
        {"role": "base", "name": "Stingray JL9, 4-piston Brembo", "od_mm": 321.0, "thickness_mm": None},
        {"role": "use", "name": "Z51 J55, 4-piston Brembo, longer ears", "od_mm": 345.0, "thickness_mm": None},
        {"role": "larger", "name": "Z06 / Grand Sport iron, 6-piston", "od_mm": 371.0, "thickness_mm": 34.0},
    ),
    "fitment": (
        "Best bolt-on: the Z51 caliper and the 345 mm rotor. "
        "It is the same 4-piston Brembo as the base car, with longer ears for the larger rotor. "
        "Those ears are the adapter. The caliper bolts to the base spindle. No steel plate. "
        "Rears on the base and Z51 cars are both about 338 mm. "
        "The Z06 6-piston is a different caliper. It is not a published bolt-on for the base spindle, "
        "and its ear spacing is not in this file, so that plate is not cut. "
        "Carbon-ceramic rotors are a different hat."
    ),
    "adapter": {
        "name": "Z06 six-piston onto a base Stingray spindle",
        "caliper_spacing_mm": None,
        "bolt": "confirm on the caliper",
        "caliper_hole_radius_mm": None,
        "knuckle_spacing_mm": None,
        "notes": (
            "Base and Z51 share a bolt spread. The Z51 holes sit farther from the hub center because the rotor is larger. "
            "That does not make the Z06 6-piston a bolt-on. Measure the Z06 ear centers and the spindle holes before a plate is cut."
        ),
    },
    "report_intro": [
        "Cars: 2014-2019 Corvette C7, 5 x 120.65 mm (4.75 in), hub bore 70.3 mm.",
        "Use the Corvette Brembo, not a Jeep or Durango caliper.",
        "Bolt pattern is not the Camaro's 120.0 mm. C8 is out of scope.",
    ],
    "cut_list_extra": [
        "Do not put a steel plate under a Z51 caliper. The longer ears are already the spacer.",
        "A Jeep 5 x 127 rotor does not bolt to this hub.",
    ],
}
