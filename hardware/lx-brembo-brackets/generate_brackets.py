#!/usr/bin/env python3
"""Locating blanks for Charger, Challenger, 300, and Magnum non-SRT knuckles.

The caliper is a Mopar SRT Brembo. The primary one is the 2015-2020
Charger / Challenger / 300 six-piston, which uses a 390 x 34 mm rotor that
is already 5 x 115 mm. The Jeep Grand Cherokee and Durango SRT six-piston
is the alternate. Its rotor is 5 x 127 mm and does not bolt to this hub.

The knuckle hole spacing is not in a published drawing for these cars, and
the 2005-2011 spindle knuckle is not the 2012-2023 hub knuckle. This file
does not invent that spacing. With no measurement it writes an undrilled
plate. With knuckle_spacing_mm it adds the two M14 clearance holes.

Run:
  python3 generate_brackets.py
  python3 generate_brackets.py --self-test
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAM = HERE.parent / "ram-1500-brembo-brackets"
sys.path.insert(0, str(RAM))
import generate_brackets as ram  # noqa: E402

BOLT_PATTERN_MM = 115.0
HUB_BORE_MM = 71.5
TEMPLATE_BORE_MM = 73.0
LUG_COUNT = 5
LUG_HOLE_MM = 15.0
TEMPLATE_OD_MM = 460.0

BLANK_WIDTH_MM = 150.0
BLANK_HEIGHT_MM = 240.0
BLANK_CORNER_R_MM = 18.0
KNUCKLE_HOLE_MM = 15.5
THICKNESS_MM = 15.875
DRAWING_REV = "A"

# Etch-only rotor marks. Not cut.
ROTOR_MARKS_MM = (
    (160.0, "160 stock 320"),
    (172.5, "172.5 R/T 345"),
    (180.0, "180 SRT8 360"),
    (190.0, "190 Jeep 380"),
    (195.0, "195 Hellcat 390"),
)


def fmt(value: float) -> str:
    return f"{value:.3f}"


def hub_template_entities() -> list[dict]:
    ents: list[dict] = [
        {"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": 0, "r": TEMPLATE_OD_MM / 2},
        {"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": 0, "r": TEMPLATE_BORE_MM / 2},
    ]
    for i in range(LUG_COUNT):
        angle = math.pi / 2 + i * 2 * math.pi / LUG_COUNT
        ents.append({
            "kind": "CIRCLE",
            "layer": "CUT",
            "cx": (BOLT_PATTERN_MM / 2) * math.cos(angle),
            "cy": (BOLT_PATTERN_MM / 2) * math.sin(angle),
            "r": LUG_HOLE_MM / 2,
        })
    ents.append({"kind": "LINE", "layer": "ETCH", "color": 1, "x1": 0, "y1": 214, "x2": 0, "y2": 226})
    for radius, _label in ROTOR_MARKS_MM:
        ents.append({"kind": "CIRCLE", "layer": "ETCH", "color": 1, "cx": 0, "cy": 0, "r": radius})
    return ents


def blank_entities(spacing: float | None) -> list[dict]:
    outline = ram.rounded_rect(BLANK_WIDTH_MM, BLANK_HEIGHT_MM, BLANK_CORNER_R_MM)
    ents: list[dict] = [{"kind": "LWPOLYLINE", "layer": "CUT", "points": outline}]
    if spacing is not None:
        half = spacing / 2
        for y in (half, -half):
            ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": y, "r": KNUCKLE_HOLE_MM / 2})
    else:
        ents.append({
            "kind": "TEXT",
            "layer": "ETCH",
            "color": 1,
            "x": -70,
            "y": 4,
            "h": 4,
            "text": "NO HOLES - MEASURE KNUCKLE AND RERUN",
        })
    return ents


def drawing_entities(spacing: float | None) -> list[dict]:
    ents = blank_entities(spacing)
    width, height = BLANK_WIDTH_MM, BLANK_HEIGHT_MM
    ram._dim_line(
        ents, -width / 2, -height / 2 - 8, width / 2, -height / 2 - 8,
        f"{width:.2f}", -12, -height / 2 - 16,
    )
    ram._dim_line(
        ents, -width / 2 - 14, -height / 2, -width / 2 - 14, height / 2,
        f"{height:.2f}", -width / 2 - 36, 0,
    )
    notes = [
        f"LX-SRT-BREMBO-BLANK  REV {DRAWING_REV}",
        "TITLE: LOCATING BLANK  QTY 4 PER CAR  TWO FRONT AND TWO REAR",
        f"MATERIAL: ASTM A572 GRADE 50  {THICKNESS_MM:.3f} mm (5/8 IN)",
        "CARS: 2005-2023 CHARGER CHALLENGER 300 MAGNUM  NON-SRT  RWD",
        "2005-2011 IS THE SPINDLE KNUCKLE. 2012-2023 IS THE HUB KNUCKLE.",
        "CHECK THE BEARING ON A 2011 OR 2012 BEFORE YOU DRILL.",
        "PROFILE TOL +/- 0.50 mm.  LASER OR WATERJET THE CUT LAYER ONLY.",
        "PRIMARY CALIPER: 2015-2020 SRT SIX-PISTON.  ROTOR 390 x 34 mm.  5 x 115.",
        "DO NOT USE THE 400 mm TWELVE-BOLT ROTOR.",
        "ALTERNATE CALIPER: JEEP GRAND CHEROKEE OR DURANGO SRT SIX-PISTON.",
        "JEEP ROTOR IS 5 x 127 AND DOES NOT FIT.  MAKE 380 x 34 ON 5 x 115, BORE 71.5.",
        "STUD HOLES ARE NOT IN THIS PART.",
    ]
    if spacing is None:
        notes.append("KNUCKLE HOLES ARE NOT IN THIS PART.  MEASURE THEM, THEN RERUN.")
    else:
        notes.append(f"KNUCKLE HOLES: 2X DIA {KNUCKLE_HOLE_MM:.2f} +0.20/0   {spacing:.2f} mm C-C  TOL +/- 0.15")
    y = -height / 2 - 28
    for line in notes:
        ents.append({"kind": "TEXT", "layer": "TITLE", "color": 3, "x": -width / 2, "y": y, "h": 3.2, "text": line})
        y -= 5.5
    return ents


def cut_list(spacing: float | None) -> str:
    area = BLANK_WIDTH_MM * BLANK_HEIGHT_MM
    mass = area * THICKNESS_MM * 7.85e-6
    hole_line = (
        "Knuckle holes are not in the file. Measure the two bracket-bolt centers and rerun."
        if spacing is None
        else f"Knuckle holes: 2 x {KNUCKLE_HOLE_MM:.2f} mm, {spacing:.2f} mm apart, on the long centerline."
    )
    lines = [
        f"CUT LIST  LX-SRT-BREMBO  REV {DRAWING_REV}",
        "",
        "Locating blank. Four per car: two front, two rear. Left and right match until the studs go in.",
        f"Material: ASTM A572 Grade 50, {THICKNESS_MM:.3f} mm (5/8 in).",
        f"Finished profile: {BLANK_WIDTH_MM:.0f} x {BLANK_HEIGHT_MM:.0f} mm, corner radius {BLANK_CORNER_R_MM:.0f} mm.",
        "Order size per plate: 7 x 10 in (178 x 254 mm).",
        f"Approximate mass, square blank before the corner relief: {mass:.2f} kg each, {4 * mass:.2f} kg for four.",
        hole_line,
        "",
        "Hub template, one: 460 mm diameter, 3 mm 5052 or 6061. Bolt pattern 5 x 115 mm. Template bore 73 mm.",
        "Hub bore on the car is 71.5 mm.",
        "",
        "Primary caliper: 2015-2020 Charger, Challenger, or 300 SRT six-piston Brembo.",
        "Primary rotor: 390 x 34 mm, ten bolts in the hat, 5 x 115 mm. This rotor fits the hub.",
        "Do not buy the 400 mm twelve-bolt rotor. Same caliper, different knuckle offset.",
        "",
        "Alternate caliper: Jeep Grand Cherokee SRT or Durango SRT six-piston.",
        "Ear spacing used on the Ram package for that caliper: 139.7 mm. Confirm it on the caliper in hand.",
        "The Jeep rotor is 380 x 34 mm and 5 x 127 mm. It will not bolt on. Have a 380 x 34 mm rotor made on 5 x 115 mm with a 71.5 mm bore.",
        "",
        "Rear caliper, either donor: four-piston, 350 x 28 mm rotor, 5 x 115 mm if it is the Charger SRT rotor.",
        "The rear knuckle mount is not the front mount. Measure it separately. The parking-brake drum has to stay iron.",
        "",
        "Studs, after the mock-up: M12x1.75 class 10.9, four per axle, unless the ear hole measures about 15 mm. Then the stud is M14.",
        "Knuckle bolts: the stock bracket bolts. Bring the next longer length. The stack is thicker than stock.",
        "",
        "AWD and the 2024-and-later Charger are not this kit.",
        "",
    ]
    return "\n".join(lines) + "\n"


def report(spacing: float | None) -> str:
    lines = [
        "Charger, Challenger, 300, and Magnum brackets for a Mopar SRT Brembo",
        "",
        "Cars: 2005-2023 non-SRT, RWD, five lug, 5 x 115 mm, hub bore 71.5 mm.",
        "Challenger starts in 2008. Magnum ends in 2008. Charger starts in 2006. The 300 starts in 2005.",
        "2005-2011 uses the spindle knuckle. 2012-2023 uses the hub knuckle. A 2011 or 2012 can be either. Look at the bearing.",
        "The 2024 Charger is a different car. This plate does not fit it.",
        "",
        "Primary caliper: 2015-2020 SRT six-piston. Rotor 390 x 34 mm (15.4 in), already 5 x 115 mm.",
        "Alternate caliper: Jeep Grand Cherokee or Durango SRT six-piston. Rotor 380 x 34 mm, but the Jeep rotor is 5 x 127 mm and does not fit.",
        "On an SRT8 car that already has the SRT knuckle, the 2015 six-piston bolts to that knuckle with the 390 mm rotor and this plate is not the part you need.",
        "",
        "Knuckle hole spacing is not published for the non-SRT knuckle. It is not the Ram 1500's 145.85 mm.",
        "Stud holes are not in the blank.",
        "",
    ]
    if spacing is None:
        lines.append("This run has no knuckle spacing. The plate has no holes.")
    else:
        lines.append(f"Knuckle holes in this run: {spacing:.2f} mm apart, {KNUCKLE_HOLE_MM:.2f} mm diameter.")
        lines.append("Cut these holes only if you measured them on this knuckle.")
    lines.append("")
    return "\n".join(lines)


def generate(data: dict, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    raw = (data.get("knuckle_spacing_mm"))
    spacing = None if raw in (None, "", 0) else float(raw)
    if spacing is not None and not 80 <= spacing <= 200:
        raise ValueError(f"knuckle spacing {spacing} mm is outside 80 to 200")

    ram.write_dxf(out_dir / "hub-template.dxf", hub_template_entities())
    ram.write_dxf(out_dir / "locating-blank.dxf", blank_entities(spacing))
    ram.write_dxf(out_dir / "locating-blank-drawing.dxf", drawing_entities(spacing))
    tris = ram.plate_mesh(
        BLANK_WIDTH_MM, BLANK_HEIGHT_MM, BLANK_CORNER_R_MM,
        spacing or 0, THICKNESS_MM, KNUCKLE_HOLE_MM if spacing else 0,
    )
    ram.write_step(
        out_dir / "locating-blank.step",
        tris,
        THICKNESS_MM,
        part_id="LX-SRT-BREMBO-BLANK",
        file_name="locating-blank.step",
        description="LX non-SRT locating blank for a Mopar SRT Brembo, stud holes not included",
    )
    (out_dir / "CUTLIST.txt").write_text(cut_list(spacing), encoding="utf-8")
    rear = dict(data.get("rear") or {})
    rear.setdefault("stock_rotor_od_mm", 320.0)
    rear.setdefault("rotor_od_mm", rear.get("rotor_od_mm") or 350.0)
    # Front knuckle spacing is not the rear adapter spacing. Prefer rear.knuckle_spacing_mm.
    if rear.get("knuckle_spacing_mm") in (None, "", 0) and spacing is not None:
        # Leave rear undrilled unless rear spacing was measured separately.
        pass
    common = HERE.parent / "common"
    if str(common) not in sys.path:
        sys.path.insert(0, str(common))
    from rear_adapter_plates import write_rear_plates

    rear_out = write_rear_plates(
        out_dir,
        rear,
        prefix="LX",
        vehicle_title="Charger Challenger 300 Magnum rear adapter",
    )
    report_text = report(spacing)
    report_text += (
        "Rear plates: round single (stock clock) and dual 3/9 replace the stock rear adapter.\n"
        "Radial distance follows rotor OD against stock_rotor_od_mm.\n"
        "Measure rear.knuckle_spacing_mm on the stock rear adapter. It is not the front spacing.\n\n"
    )
    (out_dir / "REPORT.txt").write_text(report_text, encoding="utf-8")
    return {
        "knuckle_spacing_mm": spacing,
        "step_volume_mm3": round(ram.mesh_volume(tris), 1),
        "rear_plates": rear_out["plates"],
        "files": [
            "hub-template.dxf",
            "locating-blank.dxf",
            "locating-blank-drawing.dxf",
            "locating-blank.step",
            "CUTLIST.txt",
            "REPORT.txt",
            *rear_out["files"],
        ],
    }


def self_test() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        undrilled = generate({"knuckle_spacing_mm": None}, out)
        circles = ram.parse_dxf_circles((out / "locating-blank.dxf").read_text(encoding="ascii"))
        if any(c[0] == "CUT" for c in circles):
            raise AssertionError("undrilled blank must not contain cut holes")
        template = ram.parse_dxf_circles((out / "hub-template.dxf").read_text(encoding="ascii"))
        lugs = [c for c in template if c[0] == "CUT" and abs(c[3] - LUG_HOLE_MM / 2) < 0.02]
        if len(lugs) != 5:
            raise AssertionError("template needs five lugs")
        if any(abs(math.hypot(c[1], c[2]) - BOLT_PATTERN_MM / 2) > 0.02 for c in lugs):
            raise AssertionError("lug circle is not 5 x 115")
        text = (out / "REPORT.txt").read_text(encoding="utf-8")
        if "390" not in text or "5 x 127" not in text or "71.5" not in text:
            raise AssertionError("report dropped the caliper or the hub")
        if "NO HOLES" not in (out / "locating-blank.dxf").read_text(encoding="ascii"):
            raise AssertionError("undrilled plate should say to measure")
        if undrilled["step_volume_mm3"] < 100000:
            raise AssertionError("blank solid is too small")

        drilled = generate({"knuckle_spacing_mm": 120.0}, out)
        holes = [c for c in ram.parse_dxf_circles((out / "locating-blank.dxf").read_text(encoding="ascii")) if c[0] == "CUT"]
        if len(holes) != 2:
            raise AssertionError("drilled blank should have two holes")
        gap = math.hypot(holes[0][1] - holes[1][1], holes[0][2] - holes[1][2])
        if abs(gap - 120) > 0.02:
            raise AssertionError(f"hole spacing {gap}")
        if drilled["knuckle_spacing_mm"] != 120:
            raise AssertionError("spacing was dropped")
        try:
            generate({"knuckle_spacing_mm": 20}, out)
        except ValueError:
            pass
        else:
            raise AssertionError("a 20 mm spacing should be rejected")


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--measurements", type=Path, default=HERE / "measurements.example.json")
    parser.add_argument("--out", type=Path, default=HERE / "output")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args(argv)
    if args.self_test:
        self_test()
        print("self-test passed")
        return 0
    data = json.loads(args.measurements.read_text(encoding="utf-8"))
    print(json.dumps(generate(data, args.out), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
