#!/usr/bin/env python3
"""Rear caliper adapter plates that replace the stock square bracket.

Two plates:

1. single_circle — round plate, one caliper at the stock clock position.
2. dual_3_9 — round plate, two calipers at 3 o'clock and 9 o'clock.

Knuckle bolt centers stay on the stock adapter holes. The stud circle grows
with the rotor: stock rotor OD keeps the stock radial distance, a bigger
rotor moves the caliper out by half the diameter increase.

Stud holes are only cut when caliper_spacing_mm and bolt_line_to_pad_outer_mm
are filled in. Until then the plate is the round blank with the knuckle holes.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

# Import the Ram plate helpers (DXF, mesh, stud math).
import sys

_RAM = Path(__file__).resolve().parents[1] / "ram-1500-brembo-brackets"
if str(_RAM) not in sys.path:
    sys.path.insert(0, str(_RAM))
import generate_brackets as ram  # noqa: E402

KNUCKLE_HOLE_MM = 15.5
STUD_HOLE_MM = 12.5
EDGE_MARGIN_MM = 16.0
THICKNESS_MM = 15.875
PAD_INSET_MM = 1.0
DRAWING_REV = "A"
# Stock rear clock: caliper on the +X side of the plate frame (hub on -X).
# That matches the usual trailing / rear-of-hub stock location once the
# knuckle pair is put on Y.
STOCK_CLOCK_RAD = 0.0
DUAL_CLOCKS_RAD = (0.0, math.pi)  # 3 o'clock and 9 o'clock


def _circle_points(radius: float, count: int = 72) -> list[tuple[float, float]]:
    return [
        (radius * math.cos(2 * math.pi * i / count), radius * math.sin(2 * math.pi * i / count))
        for i in range(count)
    ]


def _required_radius(points: list[tuple[float, float]], hole_r: float) -> float:
    return max(math.hypot(x, y) + hole_r for x, y in points) + EDGE_MARGIN_MM


def stud_circle_radius(
    rotor_od_mm: float,
    stock_rotor_od_mm: float,
    bolt_line_to_pad_outer_mm: float,
    caliper_spacing_mm: float,
) -> float:
    """Radial stud distance. Stock OD keeps the stock radius. Bigger OD moves out."""
    base = ram.stud_radius(stock_rotor_od_mm, bolt_line_to_pad_outer_mm, caliper_spacing_mm, PAD_INSET_MM)
    return base + (rotor_od_mm - stock_rotor_od_mm) / 2


def plate_entities(
    *,
    kind: str,
    knuckle_spacing_mm: float | None,
    rotor_od_mm: float,
    stock_rotor_od_mm: float,
    caliper_spacing_mm: float | None,
    bolt_line_to_pad_outer_mm: float | None,
    title: str,
) -> tuple[list[dict], dict[str, Any]]:
    meta: dict[str, Any] = {"kind": kind, "rotor_od_mm": rotor_od_mm, "stock_rotor_od_mm": stock_rotor_od_mm}
    knuckle = []
    if knuckle_spacing_mm is not None:
        half = knuckle_spacing_mm / 2
        knuckle = [(0.0, half), (0.0, -half)]
        meta["knuckle_spacing_mm"] = knuckle_spacing_mm

    stud_groups: list[list[tuple[float, float]]] = []
    stud_r = None
    if (
        knuckle_spacing_mm is not None
        and caliper_spacing_mm is not None
        and bolt_line_to_pad_outer_mm is not None
    ):
        stud_r = stud_circle_radius(
            rotor_od_mm, stock_rotor_od_mm, bolt_line_to_pad_outer_mm, caliper_spacing_mm
        )
        meta["stud_radius_mm"] = stud_r
        meta["caliper_spacing_mm"] = caliper_spacing_mm
        clocks = [STOCK_CLOCK_RAD] if kind == "single_circle" else list(DUAL_CLOCKS_RAD)
        for angle in clocks:
            # Plate frame: knuckle on Y, hub conceptually -X. Angle 0 is +X (3 o'clock).
            stud_groups.append(ram.place_studs(angle, stud_r, caliper_spacing_mm))
        meta["clock_deg"] = [round(math.degrees(a), 1) for a in clocks]

    cloud = list(knuckle)
    for group in stud_groups:
        cloud.extend(group)
    if not cloud:
        # Undrilled round blank sized for a typical rear adapter.
        plate_r = 120.0
    else:
        hole_r = STUD_HOLE_MM / 2 if stud_groups else KNUCKLE_HOLE_MM / 2
        plate_r = _required_radius(cloud, hole_r)
        # Keep room for a bigger rotor etch even without studs.
        plate_r = max(plate_r, rotor_od_mm / 2 - 40)

    meta["plate_radius_mm"] = round(plate_r, 2)
    outline = _circle_points(plate_r)
    ents: list[dict] = [{"kind": "LWPOLYLINE", "layer": "CUT", "points": outline}]
    for x, y in knuckle:
        ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": x, "cy": y, "r": KNUCKLE_HOLE_MM / 2})
    for group in stud_groups:
        for x, y in group:
            ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": x, "cy": y, "r": STUD_HOLE_MM / 2})

    # Etch: stock and target rotor circles from the plate origin (knuckle midpoint).
    for r, label in (
        (stock_rotor_od_mm / 2, f"stock {stock_rotor_od_mm:.0f}"),
        (rotor_od_mm / 2, f"rotor {rotor_od_mm:.0f}"),
    ):
        if r < plate_r - 2:
            ents.append({"kind": "CIRCLE", "layer": "ETCH", "color": 1, "cx": 0, "cy": 0, "r": r})
            ents.append({
                "kind": "TEXT", "layer": "ETCH", "color": 1,
                "x": 4, "y": r - 4, "h": 3.2, "text": label,
            })
    if kind == "dual_3_9":
        ents.append({
            "kind": "TEXT", "layer": "ETCH", "color": 1,
            "x": -plate_r + 8, "y": plate_r - 10, "h": 3.5,
            "text": "DUAL 3 O CLOCK AND 9 O CLOCK",
        })
    else:
        ents.append({
            "kind": "TEXT", "layer": "ETCH", "color": 1,
            "x": -plate_r + 8, "y": plate_r - 10, "h": 3.5,
            "text": "SINGLE CIRCLE  STOCK CLOCK",
        })

    notes = [
        f"{title}  REV {DRAWING_REV}",
        f"KIND: {kind}",
        f"MATERIAL: ASTM A572 GRADE 50  {THICKNESS_MM:.3f} mm (5/8 IN)",
        "REPLACES THE STOCK REAR CALIPER ADAPTER PLATE",
        f"STOCK ROTOR OD {stock_rotor_od_mm:.1f} mm   THIS ROTOR OD {rotor_od_mm:.1f} mm",
        "RADIAL DISTANCE = STOCK DISTANCE + HALF THE OD INCREASE",
        f"PROFILE: CIRCLE R{plate_r:.1f} mm  TOL +/- 0.50 mm",
        "CUT LAYER ONLY  ETCH IS NOTES AND ROTOR MARKS",
    ]
    if knuckle_spacing_mm is None:
        notes.append("KNUCKLE HOLES NOT CUT  MEASURE THE STOCK ADAPTER BOLT CENTERS AND RERUN")
    else:
        notes.append(
            f"KNUCKLE HOLES 2X DIA {KNUCKLE_HOLE_MM:.2f} +0.20/0  "
            f"{knuckle_spacing_mm:.2f} mm C-C  TOL +/- 0.15"
        )
    if not stud_groups:
        notes.append("STUD HOLES NOT CUT  FILL caliper_spacing_mm AND bolt_line_to_pad_outer_mm OR PUNCH ON THE CAR")
    else:
        notes.append(
            f"STUD HOLES DIA {STUD_HOLE_MM:.2f}  CALIPER SPACING {caliper_spacing_mm:.2f}  "
            f"STUD RADIUS {stud_r:.2f}"
        )
        if kind == "dual_3_9":
            notes.append("TWO CALIPERS  BLEEDERS UP ON BOTH  TWO HOSES PER SIDE")
    y = -plate_r - 12
    for line in notes:
        ents.append({"kind": "TEXT", "layer": "TITLE", "color": 3, "x": -plate_r, "y": y, "h": 3.2, "text": line})
        y -= 5.2
    return ents, meta


def circle_plate_mesh(radius: float, thickness: float) -> list:
    """Solid disc for CAM preview. Holes live in the DXF CUT layer, which is the authority."""
    outer = _circle_points(radius, 64)
    if ram._ring_area(outer) < 0:
        outer.reverse()
    top = [tri for tri in ram._ear_clip(outer) if abs(ram._tri_area(*tri)) > 1e-6]
    tris = []
    boundary: dict[tuple, tuple] = {}
    for a, b, c in top:
        tris.append(((a[0], a[1], thickness), (b[0], b[1], thickness), (c[0], c[1], thickness)))
        tris.append(((a[0], a[1], 0.0), (c[0], c[1], 0.0), (b[0], b[1], 0.0)))
        for u, v in ((a, b), (b, c), (c, a)):
            key = (tuple(round(n, 4) for n in u), tuple(round(n, 4) for n in v))
            rev = (key[1], key[0])
            if rev in boundary:
                del boundary[rev]
            else:
                boundary[key] = key
    for (x1, y1), (x2, y2) in boundary:
        p1, p2 = (x1, y1, 0.0), (x2, y2, 0.0)
        q2, q1 = (x2, y2, thickness), (x1, y1, thickness)
        tris.append((p1, p2, q2))
        tris.append((p1, q2, q1))
    return tris


def write_rear_plates(out_dir: Path, rear: dict, *, prefix: str, vehicle_title: str) -> dict:
    """Write single_circle and dual_3_9 rear plates into out_dir."""
    out_dir.mkdir(parents=True, exist_ok=True)
    stock = float(rear.get("stock_rotor_od_mm") or rear.get("rotor_od_mm") or 350.0)
    rotor = float(rear.get("rotor_od_mm") or stock)
    knuckle = rear.get("knuckle_spacing_mm")
    knuckle = None if knuckle in (None, "", 0) else float(knuckle)
    caliper = rear.get("caliper_spacing_mm")
    caliper = None if caliper in (None, "", 0) else float(caliper)
    bolt_to_pad = rear.get("bolt_line_to_pad_outer_mm")
    bolt_to_pad = None if bolt_to_pad in (None, "", 0) else float(bolt_to_pad)

    summary = {"files": [], "plates": []}
    for kind, stem in (
        ("single_circle", "rear-single-circle"),
        ("dual_3_9", "rear-dual-3-9"),
    ):
        ents, meta = plate_entities(
            kind=kind,
            knuckle_spacing_mm=knuckle,
            rotor_od_mm=rotor,
            stock_rotor_od_mm=stock,
            caliper_spacing_mm=caliper,
            bolt_line_to_pad_outer_mm=bolt_to_pad,
            title=f"{prefix}-{stem.upper()}  {vehicle_title}",
        )
        cut_name = f"{stem}.dxf"
        draw_name = f"{stem}-drawing.dxf"
        step_name = f"{stem}.step"
        ram.write_dxf(out_dir / cut_name, [e for e in ents if e.get("layer") == "CUT"])
        ram.write_dxf(out_dir / draw_name, ents)

        tris = circle_plate_mesh(meta["plate_radius_mm"], THICKNESS_MM)
        ram.write_step(
            out_dir / step_name,
            tris,
            THICKNESS_MM,
            part_id=f"{prefix}-{stem.upper()}",
            file_name=step_name,
            description=f"{vehicle_title} rear {kind} adapter plate",
        )
        summary["files"] += [cut_name, draw_name, step_name]
        summary["plates"].append(meta)
    return summary


def self_test() -> None:
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        undrilled = write_rear_plates(
            out,
            {"stock_rotor_od_mm": 350, "rotor_od_mm": 350},
            prefix="TEST",
            vehicle_title="test",
        )
        if len(undrilled["plates"]) != 2:
            raise AssertionError("need both rear plates")
        for name in ("rear-single-circle.dxf", "rear-dual-3-9.dxf"):
            circles = [c for c in ram.parse_dxf_circles((out / name).read_text(encoding="ascii")) if c[0] == "CUT"]
            if circles:
                raise AssertionError(f"{name} should have no cut holes without measurements")

        stock_r = stud_circle_radius(350, 350, 40, 110)
        big_r = stud_circle_radius(380, 350, 40, 110)
        if abs(big_r - stock_r - 15) > 1e-6:
            raise AssertionError("bigger rotor should move studs out by half the OD delta")

        drilled = write_rear_plates(
            out,
            {
                "stock_rotor_od_mm": 350,
                "rotor_od_mm": 350,
                "knuckle_spacing_mm": 120,
                "caliper_spacing_mm": 110,
                "bolt_line_to_pad_outer_mm": 40,
            },
            prefix="TEST",
            vehicle_title="test",
        )
        single = [c for c in ram.parse_dxf_circles((out / "rear-single-circle.dxf").read_text(encoding="ascii")) if c[0] == "CUT"]
        dual = [c for c in ram.parse_dxf_circles((out / "rear-dual-3-9.dxf").read_text(encoding="ascii")) if c[0] == "CUT"]
        # 2 knuckle + 2 studs; 2 knuckle + 4 studs
        if len(single) != 4:
            raise AssertionError(f"single plate hole count {len(single)}")
        if len(dual) != 6:
            raise AssertionError(f"dual plate hole count {len(dual)}")
        if drilled["plates"][0]["kind"] != "single_circle":
            raise AssertionError("plate order")


if __name__ == "__main__":
    self_test()
    print("rear_adapter_plates self-test passed")
