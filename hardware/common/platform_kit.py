#!/usr/bin/env python3
"""Shared locating-blank kit for a hub + Brembo upgrade platform.

Used by Mustang, Camaro, Corvette (and the same shape as the LX kit).
Knuckle spacing is measured on the car. Rear plates are the round single
and dual adapters from rear_adapter_plates.
"""

from __future__ import annotations

import json
import math
import sys
import tempfile
from pathlib import Path
from typing import Any

_HARDWARE = Path(__file__).resolve().parents[1]
_RAM = _HARDWARE / "ram-1500-brembo-brackets"
_COMMON = Path(__file__).resolve().parent
for path in (_RAM, _COMMON):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

import generate_brackets as ram  # noqa: E402
from rear_adapter_plates import write_rear_plates  # noqa: E402
import srt_caliper  # noqa: E402

def _rotor_size(rotor: dict) -> str:
    thick = rotor.get("thickness_mm")
    if thick:
        return f"{rotor['rotor_od_mm']:.0f} x {thick:.0f} mm" if "rotor_od_mm" in rotor else f"{rotor['od_mm']:.0f} x {thick:.0f} mm"
    od = rotor.get("rotor_od_mm", rotor.get("od_mm"))
    return f"{od:.0f} mm"


BLANK_WIDTH_MM = 150.0
BLANK_HEIGHT_MM = 240.0
BLANK_CORNER_R_MM = 18.0
KNUCKLE_HOLE_MM = 15.5
THICKNESS_MM = 15.875
DRAWING_REV = "A"
LUG_COUNT = 5
LUG_HOLE_MM = 15.0


def primary_front_rotor(cfg: dict) -> dict:
    rotors = [r for r in cfg.get("front_rotors") or [] if r.get("role") == "primary"]
    if len(rotors) != 1:
        raise ValueError(f"{cfg.get('part_prefix')} needs one primary front rotor")
    return rotors[0]


def hub_template_entities(cfg: dict) -> list[dict]:
    bolt = float(cfg["bolt_pattern_mm"])
    template_bore = float(cfg["template_bore_mm"])
    template_od = float(cfg.get("template_od_mm") or 460.0)
    ents: list[dict] = [
        {"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": 0, "r": template_od / 2},
        {"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": 0, "r": template_bore / 2},
    ]
    for i in range(LUG_COUNT):
        angle = math.pi / 2 + i * 2 * math.pi / LUG_COUNT
        ents.append({
            "kind": "CIRCLE",
            "layer": "CUT",
            "cx": (bolt / 2) * math.cos(angle),
            "cy": (bolt / 2) * math.sin(angle),
            "r": LUG_HOLE_MM / 2,
        })
    tick = template_od / 2 - 12
    ents.append({"kind": "LINE", "layer": "ETCH", "color": 1, "x1": 0, "y1": tick, "x2": 0, "y2": tick + 12})
    for rotor in cfg.get("front_rotors") or ():
        ents.append({
            "kind": "CIRCLE", "layer": "ETCH", "color": 1, "cx": 0, "cy": 0,
            "r": float(rotor["od_mm"]) / 2,
        })
    primary = primary_front_rotor(cfg)
    radius = srt_caliper.red_hole_radius_mm(primary["od_mm"])
    for x, y in ram.place_studs(math.pi / 2, radius, srt_caliper.RED_EAR_SPACING_MM):
        ents.append({"kind": "CIRCLE", "layer": "ETCH", "color": 1, "cx": x, "cy": y, "r": 3.0})
    ents.append({
        "kind": "TEXT", "layer": "ETCH", "color": 1, "x": 4, "y": radius - 6, "h": 3.2,
        "text": f"RED EARS {radius:.2f} ON {primary['od_mm']:.0f}",
    })
    return ents


def ear_gauge_entities(cfg: dict, rotor: dict) -> list[dict]:
    """Aluminum transfer gauge. Hub center is the origin. Ears at 12 o'clock.

    The two CUT holes are 6 mm pilots for a transfer punch. They are not the ear thread.
    """
    radius = srt_caliper.red_hole_radius_mm(rotor["od_mm"])
    spacing = srt_caliper.RED_EAR_SPACING_MM
    holes = ram.place_studs(math.pi / 2, radius, spacing)
    disc = radius + 18.0
    ents: list[dict] = [
        {"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": 0, "r": disc},
        {"kind": "LINE", "layer": "ETCH", "color": 1, "x1": -8, "y1": 0, "x2": 8, "y2": 0},
        {"kind": "LINE", "layer": "ETCH", "color": 1, "x1": 0, "y1": -8, "x2": 0, "y2": 8},
    ]
    for x, y in holes:
        ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": x, "cy": y, "r": srt_caliper.EAR_PILOT_MM / 2})
    notes = [
        f"{cfg['part_prefix']}-EAR-{rotor['od_mm']:.0f}  REV {DRAWING_REV}",
        f"RED SIX-PISTON ON {rotor['od_mm']:.0f} mm"
        + (f" x {rotor['thickness_mm']:.0f} mm" if rotor.get("thickness_mm") else ""),
        f"HOLE RADIUS {radius:.2f} mm FROM HUB CENTER  EARS {spacing:.2f} mm APART",
        f"PILOTS {srt_caliper.EAR_PILOT_MM:.0f} mm  TRANSFER PUNCH  NOT THE EAR THREAD",
        "CENTER CROSS ON THE HUB CENTER  12 O'CLOCK UP",
        "TAPE +/- 1/8 IN  OUTWARD ROOM ON THE 15 IN DISC IS 1/8 TO 1/4 IN",
    ]
    y = -disc - 8
    for line in notes:
        ents.append({"kind": "TEXT", "layer": "TITLE", "color": 3, "x": -disc, "y": y, "h": 3.2, "text": line})
        y -= 5.2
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
            "kind": "TEXT", "layer": "ETCH", "color": 1, "x": -70, "y": 4, "h": 4,
            "text": "NO HOLES - MEASURE KNUCKLE AND RERUN",
        })
    return ents


def drawing_entities(cfg: dict, spacing: float | None) -> list[dict]:
    ents = blank_entities(spacing)
    width, height = BLANK_WIDTH_MM, BLANK_HEIGHT_MM
    ram._dim_line(ents, -width / 2, -height / 2 - 8, width / 2, -height / 2 - 8, f"{width:.2f}", -12, -height / 2 - 16)
    ram._dim_line(ents, -width / 2 - 14, -height / 2, -width / 2 - 14, height / 2, f"{height:.2f}", -width / 2 - 36, 0)
    primary = cfg["primary_caliper"]
    notes = [
        f"{cfg['part_prefix']}-BLANK  REV {DRAWING_REV}",
        f"TITLE: LOCATING BLANK  {cfg['vehicle_title']}",
        f"MATERIAL: ASTM A572 GRADE 50  {THICKNESS_MM:.3f} mm (5/8 IN)",
        f"HUB: 5 x {cfg['bolt_pattern_mm']:.2f} mm  BORE {cfg['hub_bore_mm']:.2f} mm",
        f"PRIMARY: {primary['name']}",
        "PRIMARY ROTOR: " + _rotor_size(primary),
        "PROFILE TOL +/- 0.50 mm  CUT LAYER ONLY",
        "STUD HOLES ARE NOT IN THIS PART  USE THE EAR GAUGE",
        "EAR GAUGE IS THE RED JEEP SRT SIX-PISTON  NOT THIS CAR'S OWN CALIPER",
        "KNUCKLE SPACING IS MEASURED ON THIS SPINDLE  NOT COPIED FROM ANOTHER CAR",
    ]
    if spacing is None:
        notes.append("KNUCKLE HOLES ARE NOT IN THIS PART")
    else:
        notes.append(f"KNUCKLE HOLES 2X DIA {KNUCKLE_HOLE_MM:.2f}  {spacing:.2f} mm C-C  TOL +/- 0.15")
    y = -height / 2 - 28
    for line in notes:
        ents.append({"kind": "TEXT", "layer": "TITLE", "color": 3, "x": -width / 2, "y": y, "h": 3.2, "text": line})
        y -= 5.5
    return ents


def cut_list(cfg: dict, spacing: float | None) -> str:
    area = BLANK_WIDTH_MM * BLANK_HEIGHT_MM
    mass = area * THICKNESS_MM * 7.85e-6
    primary = cfg["primary_caliper"]
    rear = cfg["rear"]
    hole = (
        "Knuckle holes not cut. Measure the two adapter-bolt centers and rerun."
        if spacing is None
        else f"Knuckle holes: 2 x {KNUCKLE_HOLE_MM:.2f} mm, {spacing:.2f} mm apart."
    )
    lines = [
        f"CUT LIST  {cfg['part_prefix']}  REV {DRAWING_REV}",
        "",
        cfg["vehicle_title"],
        f"Material: ASTM A572 Grade 50, {THICKNESS_MM:.3f} mm (5/8 in).",
        f"Front blank: {BLANK_WIDTH_MM:.0f} x {BLANK_HEIGHT_MM:.0f} mm. Order 7 x 10 in per plate. Two fronts.",
        f"Approx mass per front blank: {mass:.2f} kg.",
        hole,
        "",
        f"Hub template: {cfg.get('template_od_mm', 460):.0f} mm OD, 3 mm aluminum, 5 x {cfg['bolt_pattern_mm']:.2f} mm,",
        f"template bore {cfg['template_bore_mm']:.2f} mm over hub {cfg['hub_bore_mm']:.2f} mm.",
        "",
        f"Caliper: {srt_caliper.RED_NAME}",
        f"Bench: ears {srt_caliper.RED_EAR_SPACING_MM:.2f} mm apart, "
        f"hole radius {srt_caliper.RED_HOLE_RADIUS_MM:.2f} mm on a {srt_caliper.RED_MEASURED_OD_MM:.1f} mm rotor.",
        "A different OD moves that radius by half the diameter change.",
        f"Primary front rotor: {primary['name']} " + _rotor_size(primary),
        f"Primary ear radius: {srt_caliper.red_hole_radius_mm(primary['rotor_od_mm']):.2f} mm",
        "",
        "Rear: round single (stock clock) and dual 3/9 replace the stock rear adapter.",
        f"This car's rear OD in the file: {rear['rotor_od_mm']:.0f} mm.",
        f"Silver ears {srt_caliper.SILVER_EAR_SPACING_MM:.2f} mm apart on a {srt_caliper.SILVER_MEASURED_OD_MM:.1f} mm rotor.",
        "Silver hole radius is 7.00 in minus the disc-edge-to-hat width. That width is not taped, so silver holes are not cut.",
        f"On this rear OD the silver holes shift {srt_caliper.silver_radius_shift_mm(rear['rotor_od_mm']):+.2f} mm from the 14.00 in bench rotor.",
        "",
        *cfg.get("cut_list_extra", []),
        "",
    ]
    return "\n".join(lines) + "\n"


def report(cfg: dict, spacing: float | None) -> str:
    primary = primary_front_rotor(cfg)
    lines = [
        cfg["vehicle_title"],
        "",
        *cfg.get("report_intro", []),
        "",
        f"Hub: 5 x {cfg['bolt_pattern_mm']:.2f} mm, bore {cfg['hub_bore_mm']:.2f} mm.",
        f"Caliper: {srt_caliper.RED_NAME}.",
        f"Bench tape: ear centers {srt_caliper.RED_EAR_SPACING_IN:.2f} in apart, "
        f"each hole {srt_caliper.RED_HOLE_RADIUS_IN:.2f} in from the hub center, "
        f"on a {srt_caliper.RED_MEASURED_OD_IN:.2f} in rotor.",
        f"From that spot the holes can move out {srt_caliper.RED_OUTWARD_MIN_IN:.3f} to "
        f"{srt_caliper.RED_OUTWARD_MAX_IN:.2f} in and the pads stay on the 15 in disc.",
        "Hole radius on another rotor = 139.70 mm + (OD - 381.00 mm) / 2.",
        "",
        "Front rotors on this hub:",
    ]
    for rotor in cfg.get("front_rotors") or []:
        radius = srt_caliper.red_hole_radius_mm(rotor["od_mm"])
        lines.append(
            f"  {rotor['role']}: {rotor['name']}  {rotor['od_mm']:.0f} mm  ear radius {radius:.2f} mm"
        )
    lines += [
        "",
        f"Primary ear gauge uses {primary['od_mm']:.0f} mm, radius {srt_caliper.red_hole_radius_mm(primary['od_mm']):.2f} mm.",
        "The gauge pilots are 6 mm. They are a transfer punch, not the ear thread.",
        "",
        "Knuckle hole spacing is not one published number across years and packages.",
        "The front blank has no knuckle holes until that spacing is measured on the spindle.",
        "",
        f"Rear caliper: {srt_caliper.SILVER_NAME}.",
        f"Ears {srt_caliper.SILVER_EAR_SPACING_IN:.2f} in apart. On a 14.00 in rotor the inner edge sits on the inner hat.",
        "Center to that hat = 7.00 in minus the width from the disc edge back to the hat.",
        "That width is not on a tape, so the rear stud holes are not cut.",
        f"This file's rear OD is {cfg['rear']['rotor_od_mm']:.0f} mm. "
        f"Silver shift from the 14.00 in rotor: {srt_caliper.silver_radius_shift_mm(cfg['rear']['rotor_od_mm']):+.2f} mm.",
        "",
        "Rear plates: rear-single-circle and rear-dual-3-9. They replace the stock rear adapter.",
        "",
    ]
    if spacing is None:
        lines.append("This run has no knuckle spacing. The front plate has no holes.")
    else:
        lines.append(f"Front knuckle holes in this run: {spacing:.2f} mm apart.")
    lines.append("")
    return "\n".join(lines)


def generate(cfg: dict, data: dict, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    raw = data.get("knuckle_spacing_mm")
    spacing = None if raw in (None, "", 0) else float(raw)
    if spacing is not None and not 80 <= spacing <= 220:
        raise ValueError(f"knuckle spacing {spacing} mm is outside 80 to 220")

    primary = primary_front_rotor(cfg)
    gauge_name = f"front-ear-gauge-{primary['od_mm']:.0f}.dxf"
    ram.write_dxf(out_dir / "hub-template.dxf", hub_template_entities(cfg))
    ram.write_dxf(out_dir / gauge_name, ear_gauge_entities(cfg, primary))
    ram.write_dxf(out_dir / "locating-blank.dxf", blank_entities(spacing))
    ram.write_dxf(out_dir / "locating-blank-drawing.dxf", drawing_entities(cfg, spacing))
    tris = ram.plate_mesh(
        BLANK_WIDTH_MM, BLANK_HEIGHT_MM, BLANK_CORNER_R_MM,
        spacing or 0, THICKNESS_MM, KNUCKLE_HOLE_MM if spacing else 0,
    )
    ram.write_step(
        out_dir / "locating-blank.step",
        tris,
        THICKNESS_MM,
        part_id=f"{cfg['part_prefix']}-BLANK",
        file_name="locating-blank.step",
        description=f"{cfg['vehicle_title']} locating blank",
    )
    (out_dir / "CUTLIST.txt").write_text(cut_list(cfg, spacing), encoding="utf-8")

    rear = dict(data.get("rear") or cfg["rear"])
    rear.setdefault("stock_rotor_od_mm", cfg["rear"]["stock_rotor_od_mm"])
    rear.setdefault("rotor_od_mm", cfg["rear"]["rotor_od_mm"])
    rear_out = write_rear_plates(
        out_dir,
        rear,
        prefix=cfg["part_prefix"],
        vehicle_title=f"{cfg['short_name']} rear adapter",
    )
    (out_dir / "REPORT.txt").write_text(report(cfg, spacing), encoding="utf-8")
    return {
        "platform": cfg["short_name"],
        "knuckle_spacing_mm": spacing,
        "primary_rotor_od_mm": primary["od_mm"],
        "primary_ear_radius_mm": round(srt_caliper.red_hole_radius_mm(primary["od_mm"]), 2),
        "step_volume_mm3": round(ram.mesh_volume(tris), 1),
        "rear_plates": rear_out["plates"],
        "files": [
            "hub-template.dxf",
            gauge_name,
            "locating-blank.dxf",
            "locating-blank-drawing.dxf",
            "locating-blank.step",
            "CUTLIST.txt",
            "REPORT.txt",
            *rear_out["files"],
        ],
    }


def self_test(cfg: dict) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        undrilled = generate(cfg, {"knuckle_spacing_mm": None}, out)
        circles = ram.parse_dxf_circles((out / "locating-blank.dxf").read_text(encoding="ascii"))
        if any(c[0] == "CUT" for c in circles):
            raise AssertionError("undrilled blank must not contain cut holes")
        template = ram.parse_dxf_circles((out / "hub-template.dxf").read_text(encoding="ascii"))
        lugs = [c for c in template if c[0] == "CUT" and abs(c[3] - LUG_HOLE_MM / 2) < 0.02]
        if len(lugs) != 5:
            raise AssertionError("template needs five lugs")
        bolt = float(cfg["bolt_pattern_mm"])
        if any(abs(math.hypot(c[1], c[2]) - bolt / 2) > 0.05 for c in lugs):
            raise AssertionError("lug circle drifted")
        if not (out / "rear-single-circle.dxf").exists() or not (out / "rear-dual-3-9.dxf").exists():
            raise AssertionError("rear plates missing")
        srt_caliper.self_test()
        primary = primary_front_rotor(cfg)
        gauge = out / f"front-ear-gauge-{primary['od_mm']:.0f}.dxf"
        pilots = [
            c for c in ram.parse_dxf_circles(gauge.read_text(encoding="ascii"))
            if c[0] == "CUT" and abs(c[3] - srt_caliper.EAR_PILOT_MM / 2) < 0.02
        ]
        if len(pilots) != 2:
            raise AssertionError("ear gauge needs two pilots")
        if abs(math.dist((pilots[0][1], pilots[0][2]), (pilots[1][1], pilots[1][2])) - srt_caliper.RED_EAR_SPACING_MM) > 0.05:
            raise AssertionError("ear spacing drifted")
        expect = srt_caliper.red_hole_radius_mm(primary["od_mm"])
        for pilot in pilots:
            if abs(math.hypot(pilot[1], pilot[2]) - expect) > 0.05:
                raise AssertionError("ear radius drifted")
        text = (out / "REPORT.txt").read_text(encoding="utf-8")
        if cfg["short_name"].split()[0] not in text and cfg["part_prefix"] not in text:
            if primary_token(cfg) not in text:
                raise AssertionError("report dropped the platform")
        drilled = generate(cfg, {"knuckle_spacing_mm": 130.0}, out)
        holes = [c for c in ram.parse_dxf_circles((out / "locating-blank.dxf").read_text(encoding="ascii")) if c[0] == "CUT"]
        if len(holes) != 2:
            raise AssertionError("drilled blank should have two holes")
        if drilled["knuckle_spacing_mm"] != 130:
            raise AssertionError("spacing dropped")
        if undrilled["step_volume_mm3"] < 100000:
            raise AssertionError("blank too small")


def primary_token(cfg: dict) -> str:
    return str(int(cfg["primary_caliper"]["rotor_od_mm"]))


def load_measurements(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def main_for(cfg: dict, argv: list[str], here: Path) -> int:
    import argparse

    parser = argparse.ArgumentParser(description=cfg["vehicle_title"])
    parser.add_argument("--measurements", type=Path, default=here / "measurements.example.json")
    parser.add_argument("--out", type=Path, default=here / "output")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args(argv)
    if args.self_test:
        self_test(cfg)
        print("self-test passed")
        return 0
    data = load_measurements(args.measurements)
    print(json.dumps(generate(cfg, data, args.out), indent=2))
    return 0
