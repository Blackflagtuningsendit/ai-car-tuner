"""S550 Mustang: use the Mustang's own Brembos, not a Jeep caliper."""

CONFIG = {
    "part_prefix": "MUSTANG-S550",
    "short_name": "Mustang S550",
    "vehicle_title": "2015-2023 Mustang S550, factory Brembo on a non-Brembo car",
    "bolt_pattern_mm": 114.3,
    "hub_bore_mm": 70.6,
    "template_bore_mm": 72.1,
    "template_od_mm": 460.0,
    "front_rotors": (
        {"role": "base", "name": "EcoBoost / V6, 2-piston", "od_mm": 320.0, "thickness_mm": None},
        {"role": "gt", "name": "GT 4-piston, same knuckle as the 6-piston", "od_mm": 352.0, "thickness_mm": 32.0},
        {"role": "use", "name": "Performance Pack 6-piston Brembo", "od_mm": 380.0, "thickness_mm": 34.0},
        {"role": "adapter", "name": "GT350 6-piston Brembo, radial mount", "od_mm": 394.0, "thickness_mm": None},
    ),
    "fitment": (
        "Best bolt-on: Performance Pack 6-piston and the 380 x 34 mm rotor. "
        "The 4-piston GT and the 6-piston Performance Pack use the same knuckle. "
        "No adapter plate. Caliper, rotor, and hoses. "
        "GT350 calipers are a different mount: radial, 230 mm centers, M14x2. "
        "They need a bracket on a GT knuckle. The GT knuckle hole spacing is not published, "
        "so that plate is not cut."
    ),
    "adapter": {
        "name": "GT350 six-piston onto a GT knuckle",
        "caliper_spacing_mm": 230.0,
        "bolt": "M14x2",
        "caliper_hole_radius_mm": None,
        "knuckle_spacing_mm": None,
        "notes": (
            "Two SVE-style positions exist: 380 mm Performance Pack rotor, and 394 mm GT350 rotor. "
            "The radial difference is 7 mm. The distance from the hub center to those holes is not published. "
            "On the brackets sold for this swap, spindle bolts torque to 85 lb-ft and the caliper bolts are T-60 Torx at 136 lb-ft."
        ),
    },
    "report_intro": [
        "Cars: 2015-2023 Mustang S550, 5 x 114.3 mm, hub bore 70.6 mm.",
        "Use the Mustang Brembo, not a Jeep or Durango caliper.",
        "S650 and GT500 are out of scope.",
    ],
    "cut_list_extra": [
        "Do not waterjet a spacer for the Performance Pack caliper. It bolts to the GT knuckle.",
        "EcoBoost and V6 use a 320 mm rotor and a 2-piston caliper. Confirm the knuckle matches the GT before a direct swap.",
        "A Jeep 5 x 127 rotor does not bolt to this hub.",
    ],
}
