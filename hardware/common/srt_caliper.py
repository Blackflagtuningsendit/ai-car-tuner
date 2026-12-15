"""Bench geometry for the Jeep SRT calipers, scaled from the hub center.

The red six-piston (box BCB85450-C) was taped on a 15.00 in rotor.
The silver four-piston (box BCB85453-C) was set on a 14.00 in rotor with its
inner edge on the inner hat. Ear-to-ear does not change with rotor diameter.
Hole radius from the hub center moves by half the diameter change.

Tape readings are good to about 1/8 in. They are not a caliper check.
The silver hole radius is not in these numbers: it is 7.00 in minus the
radial width from the disc edge back to the hat, and that width is not taped yet.
"""

from __future__ import annotations

INCH_MM = 25.4

RED_NAME = "Jeep SRT red six-piston BCB85450-C"
SILVER_NAME = "Jeep SRT silver four-piston BCB85453-C"

RED_EAR_SPACING_IN = 5.25
RED_HOLE_RADIUS_IN = 5.50
RED_MEASURED_OD_IN = 15.00
RED_OUTWARD_MIN_IN = 0.125
RED_OUTWARD_MAX_IN = 0.25

SILVER_EAR_SPACING_IN = 3.25
SILVER_MEASURED_OD_IN = 14.00

RED_EAR_SPACING_MM = RED_EAR_SPACING_IN * INCH_MM
RED_HOLE_RADIUS_MM = RED_HOLE_RADIUS_IN * INCH_MM
RED_MEASURED_OD_MM = RED_MEASURED_OD_IN * INCH_MM
RED_OUTWARD_MIN_MM = RED_OUTWARD_MIN_IN * INCH_MM
RED_OUTWARD_MAX_MM = RED_OUTWARD_MAX_IN * INCH_MM
SILVER_EAR_SPACING_MM = SILVER_EAR_SPACING_IN * INCH_MM
SILVER_MEASURED_OD_MM = SILVER_MEASURED_OD_IN * INCH_MM

# Transfer-punch pilot. Not the ear thread. Start a bolt in the ear before drilling the plate.
EAR_PILOT_MM = 6.0


def hole_radius_mm(rotor_od_mm: float, measured_radius_mm: float, measured_od_mm: float) -> float:
    return measured_radius_mm + (float(rotor_od_mm) - float(measured_od_mm)) / 2.0


def red_hole_radius_mm(rotor_od_mm: float) -> float:
    """Hub-center to red ear-hole center on a rotor of this outside diameter."""
    return hole_radius_mm(rotor_od_mm, RED_HOLE_RADIUS_MM, RED_MEASURED_OD_MM)


def silver_radius_shift_mm(rotor_od_mm: float) -> float:
    """How far the silver holes move from the 14.00 in bench rotor. The absolute radius is still open."""
    return (float(rotor_od_mm) - SILVER_MEASURED_OD_MM) / 2.0


def self_test() -> None:
    if abs(red_hole_radius_mm(381.0) - 139.7) > 1e-9:
        raise AssertionError("15.00 in red radius drifted")
    if abs(red_hole_radius_mm(380.0) - 139.2) > 1e-9:
        raise AssertionError("380 mm red radius should be 0.5 mm inside the bench radius")
    if abs(silver_radius_shift_mm(355.6)) > 1e-9:
        raise AssertionError("14.00 in silver shift should be zero")
    if abs(silver_radius_shift_mm(330.0) - (330.0 - 355.6) / 2) > 1e-9:
        raise AssertionError("silver shift drifted")
    if RED_EAR_SPACING_MM <= RED_OUTWARD_MAX_MM:
        raise AssertionError("ear spacing and the outward window got mixed")
