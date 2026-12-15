#!/usr/bin/env python3
"""Hub templates and fitment reports for same-make Brembo swaps.

The big-brake caliper made for the performance model is the part to use.
On these three cars that caliper bolts to the base knuckle, or it does not.
A steel plate is written only when both hole groups are known. A plate with
guessed holes would put the caliper in the wrong place.
"""

from __future__ import annotations

import json
import math
import sys
import tempfile
from pathlib import Path

_HARDWARE = Path(__file__).resolve().parents[1]
_RAM = _HARDWARE / "ram-1500-brembo-brackets"
_COMMON = Path(__file__).resolve().parent
for path in (_RAM, _COMMON):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

import generate_brackets as ram  # noqa: E402

DRAWING_REV = "A"
LUG_COUNT = 5
LUG_HOLE_MM = 15.0


def _rotor_size(rotor: dict) -> str:
    thick = rotor.get("thickness_mm")
    od = rotor["od_mm"]
    if thick:
        return f"{od:.0f} x {thick:.0f} mm"
    return f"{od:.0f} mm"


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
    return ents


def cut_list(cfg: dict) -> str:
    lines = [
        f"CUT LIST  {cfg['part_prefix']}  REV {DRAWING_REV}",
        "",
        cfg["vehicle_title"],
        "",
        f"Hub template: {cfg.get('template_od_mm', 460):.0f} mm OD, 3 mm aluminum,",
        f"5 x {cfg['bolt_pattern_mm']:.2f} mm, template bore {cfg['template_bore_mm']:.2f} mm",
        f"over hub {cfg['hub_bore_mm']:.2f} mm.",
        "",
        "No steel adapter plate is in this package.",
        cfg["fitment"],
        "",
        *cfg.get("cut_list_extra", []),
        "",
    ]
    return "\n".join(lines) + "\n"


def report(cfg: dict) -> str:
    lines = [
        cfg["vehicle_title"],
        "",
        *cfg.get("report_intro", []),
        "",
        f"Hub: 5 x {cfg['bolt_pattern_mm']:.2f} mm, bore {cfg['hub_bore_mm']:.2f} mm.",
        "",
        "Front rotors on this hub:",
    ]
    for rotor in cfg.get("front_rotors") or ():
        lines.append(f"  {rotor['role']}: {rotor['name']}  {_rotor_size(rotor)}")
    lines += ["", cfg["fitment"], ""]
    adapter = cfg.get("adapter") or {}
    if adapter:
        lines.append(f"Adapter case: {adapter['name']}.")
        lines.append(adapter["notes"])
        spacing = adapter.get("caliper_spacing_mm")
        radius = adapter.get("caliper_hole_radius_mm")
        knuckle = adapter.get("knuckle_spacing_mm")
        if spacing:
            lines.append(f"Caliper bolt centers: {float(spacing):.2f} mm. Bolt: {adapter.get('bolt', 'confirm')}.")
        if radius is None or knuckle is None:
            lines.append("The plate is not cut. One of the two hole groups is not a published dimension.")
        lines.append("")
    return "\n".join(lines)


def generate(cfg: dict, _data: dict, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    ram.write_dxf(out_dir / "hub-template.dxf", hub_template_entities(cfg))
    (out_dir / "CUTLIST.txt").write_text(cut_list(cfg), encoding="utf-8")
    (out_dir / "REPORT.txt").write_text(report(cfg), encoding="utf-8")
    return {
        "platform": cfg["short_name"],
        "adapter_plate": False,
        "files": ["hub-template.dxf", "CUTLIST.txt", "REPORT.txt"],
    }


def self_test(cfg: dict) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        summary = generate(cfg, {}, out)
        if summary["adapter_plate"]:
            raise AssertionError("this package must not ship a guessed adapter plate")
        if (out / "locating-blank.dxf").exists():
            raise AssertionError("locating blank does not belong in this package")
        template = ram.parse_dxf_circles((out / "hub-template.dxf").read_text(encoding="ascii"))
        lugs = [c for c in template if c[0] == "CUT" and abs(c[3] - LUG_HOLE_MM / 2) < 0.02]
        if len(lugs) != 5:
            raise AssertionError("template needs five lugs")
        bolt = float(cfg["bolt_pattern_mm"])
        if any(abs(math.hypot(c[1], c[2]) - bolt / 2) > 0.05 for c in lugs):
            raise AssertionError("lug circle drifted")
        bore = [c for c in template if c[0] == "CUT" and abs(c[3] - float(cfg["template_bore_mm"]) / 2) < 0.05]
        if len(bore) != 1:
            raise AssertionError("template bore missing")
        text = (out / "REPORT.txt").read_text(encoding="utf-8")
        if cfg["short_name"].split()[0] not in text:
            raise AssertionError("report dropped the platform")
        if "No steel adapter" not in (out / "CUTLIST.txt").read_text(encoding="utf-8") and "not cut" not in text.lower():
            raise AssertionError("report must say why there is no plate")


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
