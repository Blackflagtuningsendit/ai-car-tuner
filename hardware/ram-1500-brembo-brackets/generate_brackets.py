#!/usr/bin/env python3
"""Steel caliper brackets: 2016 Ram 1500 knuckles to Grand Cherokee / Durango SRT Brembos.

Estimate mode writes a hub template and a front locating blank. Stud holes are not
in that blank. Measured mode places the studs from hub-center coordinates and the
caliper's pad-to-bolt dimension, then writes a finished plate DXF.

Run:
  python3 generate_brackets.py
  python3 generate_brackets.py --self-test
  python3 generate_brackets.py --measurements measured.json --out output
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Published geometry. Confirmed sources are named in README.md.
FRONT_KNUCKLE_SPACING_MM = 145.85  # Cardone 14-1247 / Mopar 5080566 mount holes
FRONT_CALIPER_SPACING_MM = 139.7  # 5.50 in, WK2 six-piston vs WK1
FRONT_ROTOR_OD_MM = 380.0
FRONT_ROTOR_THICKNESS_MM = 34.0
REAR_ROTOR_OD_MM = 350.0
REAR_ROTOR_THICKNESS_MM = 28.0
PAD_INSET_MM = 1.0

HUB_BORE_MM = 77.8
TEMPLATE_BORE_MM = 79.0
BOLT_PATTERN_MM = 139.7
LUG_COUNT = 5
LUG_HOLE_MM = 15.0
TEMPLATE_OD_MM = 430.0

KNUCKLE_HOLE_MM = 15.5  # clearance for M14x2.0
STUD_HOLE_MM = 12.5  # M12 clearance, Method B in the stud drawing
EDGE_MARGIN_MM = 14.0
MIN_LIGAMENT_MM = 8.0
MAX_CLOCK_DEG = 20.0

PLATE_THICKNESSES_MM = (15.875, 19.05, 25.4)
YIELD_MPA = 345.0  # ASTM A572 Grade 50
MIN_SF = 3.0

# Screening load. Labeled assumptions, not a road test.
MASS_KG = 2800.0
DECEL_G = 1.0
CG_HEIGHT_M = 0.75
WHEELBASE_M = 3.569  # 140.5 in
FRONT_WEIGHT_FRACTION = 0.56
TIRE_RADIUS_M = 0.40
FRONT_EFFECTIVE_RADIUS_M = 0.159  # 380 mm rotor, ~62 mm annulus


def dist(a, b) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def fmt(value: float) -> str:
    return f"{value:.3f}"


def convex_hull(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    pts = sorted(set((round(p[0], 4), round(p[1], 4)) for p in points))
    if len(pts) <= 2:
        return pts

    def cross(o, a, b) -> float:
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower: list[tuple[float, float]] = []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    upper: list[tuple[float, float]] = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def circle_samples(center, radius: float, count: int = 48) -> list[tuple[float, float]]:
    cx, cy = center
    return [
        (cx + radius * math.cos(2 * math.pi * i / count), cy + radius * math.sin(2 * math.pi * i / count))
        for i in range(count)
    ]


def rounded_rect(width: float, height: float, radius: float, segments: int = 8) -> list[tuple[float, float]]:
    hw, hh = width / 2, height / 2
    radius = min(radius, hw, hh)
    corners = [
        (hw - radius, hh - radius, 0),
        (-hw + radius, hh - radius, math.pi / 2),
        (-hw + radius, -hh + radius, math.pi),
        (hw - radius, -hh + radius, 3 * math.pi / 2),
    ]
    pts: list[tuple[float, float]] = []
    for cx, cy, a0 in corners:
        for i in range(segments + 1):
            a = a0 + math.pi / 2 * i / segments
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return pts


def write_dxf(path: Path, entities: list[dict]) -> None:
    out = [
        "0", "SECTION", "2", "HEADER",
        "9", "$INSUNITS", "70", "4",
        "9", "$ACADVER", "1", "AC1009",
        "0", "ENDSEC",
        "0", "SECTION", "2", "ENTITIES",
    ]
    for ent in entities:
        kind = ent["kind"]
        layer = ent.get("layer", "CUT")
        color = ent.get("color", 7 if layer == "CUT" else 1)
        if kind == "LINE":
            out += [
                "0", "LINE", "8", layer, "62", str(color),
                "10", fmt(ent["x1"]), "20", fmt(ent["y1"]), "30", "0",
                "11", fmt(ent["x2"]), "21", fmt(ent["y2"]), "31", "0",
            ]
        elif kind == "CIRCLE":
            out += [
                "0", "CIRCLE", "8", layer, "62", str(color),
                "10", fmt(ent["cx"]), "20", fmt(ent["cy"]), "30", "0",
                "40", fmt(ent["r"]),
            ]
        elif kind == "LWPOLYLINE":
            pts = ent["points"]
            out += ["0", "LWPOLYLINE", "8", layer, "62", str(color), "90", str(len(pts)), "70", "1"]
            for x, y in pts:
                out += ["10", fmt(x), "20", fmt(y)]
        elif kind == "TEXT":
            out += [
                "0", "TEXT", "8", layer, "62", str(color),
                "10", fmt(ent["x"]), "20", fmt(ent["y"]), "30", "0",
                "40", fmt(ent.get("h", 4)),
                "1", ent["text"],
            ]
        else:
            raise ValueError(kind)
    out += ["0", "ENDSEC", "0", "EOF", ""]
    path.write_text("\n".join(out), encoding="ascii")


def parse_dxf_circles(text: str) -> list[tuple[str, float, float, float]]:
    lines = text.splitlines()
    circles = []
    i = 0
    while i < len(lines) - 1:
        if lines[i] == "0" and lines[i + 1] == "CIRCLE":
            layer, cx, cy, r = "0", 0.0, 0.0, 0.0
            i += 2
            while i < len(lines) - 1 and lines[i] != "0":
                code, value = lines[i], lines[i + 1]
                if code == "8":
                    layer = value
                elif code == "10":
                    cx = float(value)
                elif code == "20":
                    cy = float(value)
                elif code == "40":
                    r = float(value)
                i += 2
            circles.append((layer, cx, cy, r))
        else:
            i += 1
    return circles


def svg_start(width_mm: float, height_mm: float) -> list[str]:
    return [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width_mm:.1f} {height_mm:.1f}" '
        f'width="{width_mm:.0f}mm" height="{height_mm:.0f}mm">',
        "<style>text{font-family:Arial,sans-serif;fill:#111} .cut{fill:none;stroke:#111;stroke-width:0.4} "
        ".etch{fill:none;stroke:#b00;stroke-width:0.25} .dim{fill:none;stroke:#06c;stroke-width:0.2} "
        ".plate{fill:#d9dde2;stroke:#111;stroke-width:0.5}</style>",
    ]


def svg_circle(parts, cx, cy, r, cls) -> None:
    parts.append(f'<circle class="{cls}" cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}"/>')


def brake_force_n(axle: str = "front") -> float:
    weight = MASS_KG * 9.81
    transfer = MASS_KG * 9.81 * DECEL_G * CG_HEIGHT_M / WHEELBASE_M
    if axle == "rear":
        normal = weight * (1 - FRONT_WEIGHT_FRACTION) - transfer
        effective = 0.150
    else:
        normal = weight * FRONT_WEIGHT_FRACTION + transfer
        effective = FRONT_EFFECTIVE_RADIUS_M
    tire_force = max(normal, 0) / 2 * DECEL_G
    return tire_force * TIRE_RADIUS_M / effective


def bending_sf(force_n: float, arm_m: float, width_m: float, thickness_m: float) -> tuple[float, float]:
    moment = force_n * arm_m
    inertia = width_m * thickness_m**3 / 12
    bending = moment * (thickness_m / 2) / inertia
    shear = force_n / (width_m * thickness_m)
    von_mises = math.sqrt(bending**2 + 3 * shear**2)
    return von_mises / 1e6, YIELD_MPA / (von_mises / 1e6)


def choose_thickness(force_n: float, arm_m: float, width_m: float) -> tuple[float, float, float]:
    chosen = PLATE_THICKNESSES_MM[-1]
    stress, sf = bending_sf(force_n, arm_m, width_m, chosen / 1000)
    for thickness in PLATE_THICKNESSES_MM:
        stress, sf = bending_sf(force_n, arm_m, width_m, thickness / 1000)
        if sf >= MIN_SF:
            chosen = thickness
            break
    return chosen, stress, sf


def place_studs(angle: float, radius: float, spacing: float) -> list[tuple[float, float]]:
    half = spacing / 2
    if radius <= half:
        raise ValueError("caliper bolt spacing does not fit inside the rotor")
    mid = math.sqrt(radius**2 - half**2)
    cx, cy = mid * math.cos(angle), mid * math.sin(angle)
    px, py = -math.sin(angle), math.cos(angle)
    return [(cx + px * half, cy + py * half), (cx - px * half, cy - py * half)]


def stud_radius(rotor_od: float, bolt_line_to_pad_outer: float, spacing: float, inset: float = PAD_INSET_MM) -> float:
    """Both studs sit on one circle. The pad outer edge is `bolt_line_to_pad_outer` mm
    outboard of the line through the studs, and  `inset` mm inside the rotor OD.
    """
    mid = rotor_od / 2 - inset - bolt_line_to_pad_outer
    if mid <= 0:
        raise ValueError("pad measurement puts the bolts past the hub center")
    return math.sqrt(mid**2 + (spacing / 2) ** 2)


def clock_studs(knuckle_holes, radius: float, spacing: float) -> tuple[list[tuple[float, float]], float]:
    mx = sum(p[0] for p in knuckle_holes) / 2
    my = sum(p[1] for p in knuckle_holes) / 2
    base = math.atan2(my, mx)
    kr = KNUCKLE_HOLE_MM / 2
    sr = STUD_HOLE_MM / 2

    def ligament(studs) -> float:
        gaps = [dist(s, k) - sr - kr for s in studs for k in knuckle_holes]
        gaps.append(dist(studs[0], studs[1]) - 2 * sr)
        return min(gaps)

    best = None
    for step in range(0, int(MAX_CLOCK_DEG) + 1):
        signs = (0,) if step == 0 else (1, -1)
        for sign in signs:
            angle = base + sign * math.radians(step)
            studs = place_studs(angle, radius, spacing)
            gap = ligament(studs)
            if gap < MIN_LIGAMENT_MM:
                continue
            # Prefer no rotation. Otherwise prefer moving the caliper upward.
            upward = max(p[1] for p in studs)
            rank = (step, 0 if sign >= 0 else 1, -upward)
            if best is None or rank < best[0]:
                best = (rank, studs, math.degrees(angle - base))
    if best is None:
        raise ValueError(
            "stud holes collide with the knuckle holes inside "
            f"{MAX_CLOCK_DEG:.0f} degrees of the stock caliper position"
        )
    return best[1], best[2]


def to_plate_frame(knuckle_holes, studs) -> tuple[list, list]:
    """Put the knuckle-hole pair on Y and the hub on the -X side."""
    (x1, y1), (x2, y2) = knuckle_holes
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    pair = math.atan2(y2 - y1, x2 - x1)
    rot = math.pi / 2 - pair
    c, s = math.cos(rot), math.sin(rot)

    def xf(p):
        x, y = p[0] - mx, p[1] - my
        return (x * c - y * s, x * s + y * c)

    holes = [xf(p) for p in knuckle_holes]
    moved = [xf(p) for p in studs]
    hub = xf((0.0, 0.0))
    if hub[0] > 0:
        holes = [(-x, y) for x, y in holes]
        moved = [(-x, y) for x, y in moved]
    holes = sorted(holes, key=lambda p: -p[1])
    return holes, moved


def plate_outline(holes_with_r: list[tuple[float, float, float]], margin: float) -> list[tuple[float, float]]:
    cloud = []
    for x, y, r in holes_with_r:
        cloud.extend(circle_samples((x, y), r + margin))
    return convex_hull(cloud)


def neck_width(outline, y0: float, y1: float) -> float:
    """Minimum horizontal width of a convex outline between two Y stations."""
    y_lo, y_hi = sorted((y0, y1))
    samples = [y_lo + (y_hi - y_lo) * i / 20 for i in range(21)]
    widths = []
    for y in samples:
        hits = []
        n = len(outline)
        for i in range(n):
            x1, y1 = outline[i]
            x2, y2 = outline[(i + 1) % n]
            if (y1 <= y <= y2) or (y2 <= y <= y1):
                if abs(y2 - y1) < 1e-9:
                    hits.extend((x1, x2))
                else:
                    t = (y - y1) / (y2 - y1)
                    hits.append(x1 + t * (x2 - x1))
        if len(hits) >= 2:
            widths.append(max(hits) - min(hits))
    if not widths:
        return 0.0
    return min(widths)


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
    # Index tick points up in the file. Other ticks are etch-only.
    ents.append({"kind": "LINE", "layer": "ETCH", "color": 1, "x1": 0, "y1": 198, "x2": 0, "y2": 210})
    for deg in range(0, 360, 30):
        if deg == 90:
            continue
        a = math.radians(deg)
        ents.append({
            "kind": "LINE",
            "layer": "ETCH",
            "color": 1,
            "x1": 200 * math.cos(a),
            "y1": 200 * math.sin(a),
            "x2": 208 * math.cos(a),
            "y2": 208 * math.sin(a),
        })
    return ents


def blank_height(spacing: float) -> float:
    return max(210.0, spacing + KNUCKLE_HOLE_MM + 2 * EDGE_MARGIN_MM)


def blank_entities(spacing: float) -> list[dict]:
    height = blank_height(spacing)
    half = spacing / 2
    outline = rounded_rect(140, height, 18)
    ents = [{"kind": "LWPOLYLINE", "layer": "CUT", "points": outline}]
    for y in (half, -half):
        ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": 0, "cy": y, "r": KNUCKLE_HOLE_MM / 2})
    ents.append({
        "kind": "TEXT",
        "layer": "ETCH",
        "color": 1,
        "x": -68,
        "y": height / 2 + 12,
        "h": 3.5,
        "text": "LOCATING BLANK - CUT LAYER ONLY - STUD HOLES NOT IN THIS FILE",
    })
    return ents


def finished_plate_entities(outline, knuckle_holes, studs) -> list[dict]:
    ents = [{"kind": "LWPOLYLINE", "layer": "CUT", "points": outline}]
    for x, y in knuckle_holes:
        ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": x, "cy": y, "r": KNUCKLE_HOLE_MM / 2})
    for x, y in studs:
        ents.append({"kind": "CIRCLE", "layer": "CUT", "cx": x, "cy": y, "r": STUD_HOLE_MM / 2})
    return ents


def write_template_svg(path: Path) -> None:
    span = TEMPLATE_OD_MM + 40
    parts = svg_start(span, span)
    ox = oy = span / 2
    parts.append(f'<g transform="translate({ox:.1f},{oy:.1f}) scale(1,-1)">')
    svg_circle(parts, 0, 0, TEMPLATE_OD_MM / 2, "cut")
    svg_circle(parts, 0, 0, TEMPLATE_BORE_MM / 2, "cut")
    for i in range(LUG_COUNT):
        angle = math.pi / 2 + i * 2 * math.pi / LUG_COUNT
        svg_circle(parts, (BOLT_PATTERN_MM / 2) * math.cos(angle), (BOLT_PATTERN_MM / 2) * math.sin(angle), LUG_HOLE_MM / 2, "cut")
    for radius, label in ((168, "168 stock front"), (175, "175 rear"), (190, "190 front Brembo")):
        svg_circle(parts, 0, 0, radius, "etch")
        parts.append(f'<text transform="scale(1,-1)" x="4" y="{-radius + 4:.1f}" font-size="3.2">{label}</text>')
    parts.append('<line class="etch" x1="0" y1="198" x2="0" y2="210"/>')
    parts.append("</g>")
    parts.append(
        f'<text x="8" y="12" font-size="5">Hub template, 3 mm aluminum, 5 x {BOLT_PATTERN_MM} mm, '
        f"bore {TEMPLATE_BORE_MM} mm. Scratch the red circles with a compass. Do not laser-cut them.</text>"
    )
    parts.append("</svg>")
    path.write_text("\n".join(parts), encoding="utf-8")


def write_blank_svg(path: Path, spacing: float, title: str) -> None:
    height = blank_height(spacing)
    parts = svg_start(220, height + 70)
    parts.append('<g transform="translate(40,16)">')
    outline = rounded_rect(140, height, 18)
    pts = " ".join(f"{x + 70:.2f},{height / 2 - y:.2f}" for x, y in outline)
    parts.append(f'<polygon class="plate" points="{pts}"/>')
    half = spacing / 2
    hole_ys = []
    for y in (half, -half):
        cy = height / 2 - y
        hole_ys.append(cy)
        svg_circle(parts, 70, cy, KNUCKLE_HOLE_MM / 2, "cut")
    top, bottom = min(hole_ys), max(hole_ys)
    parts.append(f'<line class="dim" x1="148" y1="{top:.2f}" x2="148" y2="{bottom:.2f}"/>')
    parts.append(f'<text x="152" y="{(top + bottom) / 2:.1f}" font-size="4">{spacing:.2f} mm</text>')
    parts.append("</g>")
    parts.append(f'<text x="8" y="{height + 40:.0f}" font-size="4">{title}</text>')
    parts.append(
        f'<text x="8" y="{height + 50:.0f}" font-size="3.5">'
        f"140 x {height:.0f} mm. Holes are 15.5 mm. Stud holes are not in this file.</text>"
    )
    parts.append("</svg>")
    path.write_text("\n".join(parts), encoding="utf-8")


def write_stud_svg(path: Path) -> None:
    """Section through one stud. Knuckle face is on the left. Scale: 2 px per mm, plus labels."""
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 220" width="420" height="220">',
        "<style>text{font-family:Arial,sans-serif;font-size:11px;fill:#111} .s{fill:none;stroke:#111;stroke-width:1.2} "
        ".w{fill:#c9a227;stroke:#111} .p{fill:#c5ccd3;stroke:#111} .n{fill:#888;stroke:#111}</style>",
        "<text x=\"12\" y=\"18\">Stud section. Knuckle face is the left face of the plate. Weld stays below that face.</text>",
    ]
    # Plate from x=80 to 80+15.88*3 = 127.6, vertical center 110, plate height shown as 70px (not to scale vertically beyond the hole)
    s = 3.0
    x0 = 90
    plate_t = 15.88 * s
    mid_y = 120
    # plate
    parts.append(f'<rect class="p" x="{x0}" y="{mid_y - 55}" width="{plate_t:.1f}" height="110"/>')
    # counterbore on left face, 24 dia x 6 deep
    cb_d = 6 * s
    cb_r = 12 * s
    parts.append(f'<rect class="p" x="{x0}" y="{mid_y - cb_r}" width="{cb_d:.1f}" height="{cb_r * 2:.1f}" fill="#fff"/>')
    # hole through
    hole_r = 6.25 * s
    parts.append(f'<rect x="{x0}" y="{mid_y - hole_r:.1f}" width="{plate_t:.1f}" height="{hole_r * 2:.1f}" fill="#fff" stroke="#111"/>')
    # stud head in counterbore
    head_t = 4.5 * s
    head_r = 11 * s
    parts.append(f'<rect class="w" x="{x0 + (6 - 4.5) * s:.1f}" y="{mid_y - head_r:.1f}" width="{head_t:.1f}" height="{head_r * 2:.1f}"/>')
    # shank out the caliper side
    shank = 36 * s
    parts.append(f'<rect class="w" x="{x0 + plate_t:.1f}" y="{mid_y - 6 * s:.1f}" width="{shank:.1f}" height="{12 * s:.1f}"/>')
    # washer and nut
    nut_x = x0 + plate_t + 24 * s
    parts.append(f'<rect class="n" x="{nut_x:.1f}" y="{mid_y - 12 * s:.1f}" width="{3 * s:.1f}" height="{24 * s:.1f}"/>')
    parts.append(f'<rect class="n" x="{nut_x + 3 * s:.1f}" y="{mid_y - 9 * s:.1f}" width="{10 * s:.1f}" height="{18 * s:.1f}"/>')
    parts.append(f'<text x="{x0}" y="210">Plate 15.88 mm (5/8 in). Counterbore 24 mm x 6 mm. Head 22 x 4.5 sits 1.5 mm below the face.</text>')
    parts.append('<text x="12" y="40">M12x1.75 class 10.9, fully threaded. All-metal lock nut and a hardened washer. Not a nylock.</text>')
    parts.append("</svg>")
    path.write_text("\n".join(parts), encoding="utf-8")


def write_report(path: Path, extra: list[str]) -> None:
    force = brake_force_n()
    lines = [
        "Ram 1500 to Grand Cherokee / Durango SRT Brembo brackets",
        "",
        "Front rotor used for this design: 380 mm (15.0 in) x 34 mm.",
        "Rear rotor used for this design: 350 mm (13.78 in) x 28 mm.",
        "A 2016 Ram 1500 service spec lists the stock rear rotor as 350 x 22 mm.",
        "That is 13.8 inches across, not 15. The rear Brembo is the same diameter and thicker.",
        "The 15-inch rotor is the front one. Stock front on that truck is 336 x 28 mm (13.2 in).",
        "",
        "Wheel bolt pattern for the rotors and the template: 5 x 139.7 mm.",
        "Hub bore used for the template clearance hole: 77.8 mm pilot, 79.0 mm template hole.",
        "Jeep and Durango SRT rotors are 5 x 127 mm and do not bolt to this hub.",
        "",
        f"Screening tangential force at one front caliper mount: {force:.0f} N.",
        "That number is a beam-sizing check (loaded truck, 1 g, assumed CG and tire radius).",
        "It is not a certification, and it is not a substitute for a mock-up.",
        "",
        "Cut only the CUT layer. The ETCH layer is marks and notes.",
        "Stud holes are not in the locating blank.",
        "",
        *extra,
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")


def generate(measurement: dict, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    summary = {"mode": measurement.get("source", "estimate"), "files": []}

    template = hub_template_entities()
    write_dxf(out_dir / "hub-template.dxf", template)
    write_template_svg(out_dir / "hub-template.svg")
    summary["files"] += ["hub-template.dxf", "hub-template.svg"]

    write_stud_svg(out_dir / "stud-section.svg")
    summary["files"].append("stud-section.svg")

    front = measurement.get("front") or {}
    spacing = float(front.get("knuckle_spacing_mm") or FRONT_KNUCKLE_SPACING_MM)

    if measurement.get("source") != "measured":
        write_dxf(out_dir / "front-locating-blank.dxf", blank_entities(spacing))
        write_blank_svg(
            out_dir / "front-locating-blank.svg",
            spacing,
            "Front locating blank. Confirm the 145.85 mm spacing on the knuckle before cutting.",
        )
        summary["files"] += ["front-locating-blank.dxf", "front-locating-blank.svg"]
        notes = [
            f"Front knuckle hole spacing in the blank: {spacing:.2f} mm.",
            "Measure this on the truck before you cut steel. If it is off by more than 0.4 mm, change front.knuckle_spacing_mm and rerun.",
        ]
        if abs(spacing - FRONT_KNUCKLE_SPACING_MM) > 0.4:
            notes.append(
                "This front spacing is not the published 145.85 mm. Cut only if you measured it."
            )
        rear_spacing = (measurement.get("rear") or {}).get("knuckle_spacing_mm")
        if rear_spacing:
            rear_spacing = float(rear_spacing)
            write_dxf(out_dir / "rear-locating-blank.dxf", blank_entities(rear_spacing))
            write_blank_svg(
                out_dir / "rear-locating-blank.svg",
                rear_spacing,
                "Rear locating blank. Spacing is the measured rear adapter-bolt centers.",
            )
            summary["files"] += ["rear-locating-blank.dxf", "rear-locating-blank.svg"]
            notes.append(f"Rear knuckle hole spacing in the blank: {rear_spacing:.2f} mm.")
        else:
            notes.append(
                "Rear blank was not written. Measure the two rear M14 hole centers, "
                "put that spacing in rear.knuckle_spacing_mm, and run the script again."
            )
        write_report(out_dir / "REPORT.txt", notes)
        summary["files"].append("REPORT.txt")
        return summary

    measured_items = measurement["measured"]
    if isinstance(measured_items, dict):
        measured_items = [measured_items]
    plate_notes = []
    for measured in measured_items:
        note = _write_finished_plate(measured, out_dir, summary)
        plate_notes.append(note)
    write_report(out_dir / "REPORT.txt", plate_notes)
    summary["files"].append("REPORT.txt")
    return summary


def _write_finished_plate(measured: dict, out_dir: Path, summary: dict) -> str:
    axle = measured["axle"]
    holes = [tuple(p) for p in measured["knuckle_holes_mm"]]
    if len(holes) != 2:
        raise ValueError("knuckle_holes_mm needs two [x, y] points in millimetres from the hub center")
    if dist(holes[0], holes[1]) < 50:
        raise ValueError(f"{axle} knuckle holes are not filled in")
    caliper_spacing = float(measured["caliper_spacing_mm"])
    bolt_to_pad = float(measured["bolt_line_to_pad_outer_mm"])
    if bolt_to_pad <= 5 or caliper_spacing < 50:
        raise ValueError(f"{axle} caliper measurements are not filled in")
    rotor_od = float(measured["rotor_od_mm"])
    radius = stud_radius(rotor_od, bolt_to_pad, caliper_spacing)
    studs, clock = clock_studs(holes, radius, caliper_spacing)
    local_holes, local_studs = to_plate_frame(holes, studs)
    outline = plate_outline(
        [(x, y, KNUCKLE_HOLE_MM / 2) for x, y in local_holes] + [(x, y, STUD_HOLE_MM / 2) for x, y in local_studs],
        EDGE_MARGIN_MM,
    )
    # Width available to bend, between the two fastener groups.
    hole_y = [p[1] for p in local_holes + local_studs]
    width = neck_width(outline, min(hole_y), max(hole_y))
    arm = abs(
        sum(p[0] for p in local_studs) / 2 - sum(p[0] for p in local_holes) / 2
    )
    force = brake_force_n(axle)
    thickness, stress, sf = choose_thickness(force, arm / 1000, max(width, 1) / 1000)
    name = f"{axle}-bracket.dxf"
    write_dxf(out_dir / name, finished_plate_entities(outline, local_holes, local_studs))
    summary["files"].append(name)
    summary.setdefault("plates", []).append({
        "axle": axle,
        "clock_deg": clock,
        "stud_radius_mm": radius,
        "thickness_mm": thickness,
        "stress_mpa": stress,
        "safety_factor": sf,
        "neck_width_mm": width,
        "radial_arm_mm": arm,
    })
    return (
        f"{axle}: stud radius {radius:.2f} mm, clocked {clock:.1f} deg, "
        f"hole-group offset {arm:.2f} mm, neck {width:.1f} mm, "
        f"cut plate at {thickness:.3f} mm (screening {stress:.0f} MPa, factor {sf:.2f} on {YIELD_MPA:.0f} MPa). "
        "Confirm knuckle thread depth before ordering longer M14x2.0 bolts."
    )


def build_measured_example() -> dict:
    """Synthetic geometry for the self-test. These coordinates are not a Ram knuckle."""
    spacing = FRONT_KNUCKLE_SPACING_MM
    half = spacing / 2
    mid = 130.0
    return {
        "source": "measured",
        "measured": {
            "axle": "front",
            "knuckle_holes_mm": [[mid, half], [mid, -half]],
            "caliper_spacing_mm": FRONT_CALIPER_SPACING_MM,
            "bolt_line_to_pad_outer_mm": 45.0,
            "rotor_od_mm": FRONT_ROTOR_OD_MM,
        },
    }


def self_test() -> None:
    force = brake_force_n()
    if not (20000 < force < 40000):
        raise AssertionError(f"front force {force} is outside the expected screening band")
    stress_thin, sf_thin = bending_sf(force, 0.020, 0.12, 0.015875)
    stress_thick, sf_thick = bending_sf(force, 0.020, 0.12, 0.0254)
    if sf_thick <= sf_thin:
        raise AssertionError("thicker plate should raise the screening factor")
    if sf_thin < MIN_SF:
        raise AssertionError("20 mm arm on a 120 mm wide 5/8 plate should clear the screening factor")
    _, sf_long = choose_thickness(force, 0.045, 0.08)[1:]
    thick = choose_thickness(force, 0.045, 0.08)[0]
    if thick <= 15.875 and sf_long >= MIN_SF:
        raise AssertionError("a long arm on a narrow neck should not stay at 5/8")

    radius = stud_radius(380, 45, 139.7)
    expect_mid = 190 - 1 - 45
    expect_r = math.sqrt(expect_mid**2 + (139.7 / 2) ** 2)
    if abs(radius - expect_r) > 1e-6:
        raise AssertionError("stud radius formula drifted")

    sample = build_measured_example()
    holes = [tuple(p) for p in sample["measured"]["knuckle_holes_mm"]]
    studs, clock = clock_studs(holes, radius, 139.7)
    for stud in studs:
        if abs(math.hypot(*stud) - radius) > 0.05:
            raise AssertionError(f"stud {stud} left the bolt circle")
    if abs(dist(studs[0], studs[1]) - 139.7) > 0.05:
        raise AssertionError("stud spacing drifted")
    gap = min(dist(s, k) - STUD_HOLE_MM / 2 - KNUCKLE_HOLE_MM / 2 for s in studs for k in holes)
    if gap < MIN_LIGAMENT_MM:
        raise AssertionError(f"ligament {gap}")
    if abs(clock) < 1:
        raise AssertionError("this synthetic case should need a clocking move so the holes clear")

    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        estimate = {
            "source": "estimate",
            "front": {"knuckle_spacing_mm": FRONT_KNUCKLE_SPACING_MM},
        }
        generate(estimate, out)
        circles = parse_dxf_circles((out / "front-locating-blank.dxf").read_text(encoding="ascii"))
        cut = [c for c in circles if c[0] == "CUT"]
        if len(cut) != 2:
            raise AssertionError(f"blank should have two cut holes, found {len(cut)}")
        if any(abs(c[3] - STUD_HOLE_MM / 2) < 0.2 for c in cut):
            raise AssertionError("blank must not contain stud holes")
        spacing = dist((cut[0][1], cut[0][2]), (cut[1][1], cut[1][2]))
        if abs(spacing - FRONT_KNUCKLE_SPACING_MM) > 0.02:
            raise AssertionError(f"blank spacing {spacing}")

        template = parse_dxf_circles((out / "hub-template.dxf").read_text(encoding="ascii"))
        lugs = [c for c in template if c[0] == "CUT" and abs(c[3] - LUG_HOLE_MM / 2) < 0.02]
        if len(lugs) != 5:
            raise AssertionError(f"template lug count {len(lugs)}")
        radii = [math.hypot(c[1], c[2]) for c in lugs]
        if any(abs(r - BOLT_PATTERN_MM / 2) > 0.02 for r in radii):
            raise AssertionError(f"lug radius {radii}")
        bore = [c for c in template if c[0] == "CUT" and abs(c[3] - TEMPLATE_BORE_MM / 2) < 0.02]
        if len(bore) != 1:
            raise AssertionError("template bore missing")

        generate(sample, out)
        report = (out / "REPORT.txt").read_text(encoding="utf-8")
        if "15.0" not in report or "13.78" not in report:
            raise AssertionError("report dropped the rotor sizes")
        try:
            generate({
                "source": "measured",
                "measured": {
                    "axle": "rear",
                    "knuckle_holes_mm": [[0, 0], [0, 0]],
                    "caliper_spacing_mm": 1,
                    "bolt_line_to_pad_outer_mm": 1,
                    "rotor_od_mm": 350,
                },
            }, out)
        except ValueError:
            pass
        else:
            raise AssertionError("empty measurements should fail")

        generate({
            "source": "estimate",
            "front": {"knuckle_spacing_mm": FRONT_KNUCKLE_SPACING_MM},
            "rear": {"knuckle_spacing_mm": 160.0},
        }, out)
        rear_holes = [c for c in parse_dxf_circles((out / "rear-locating-blank.dxf").read_text(encoding="ascii")) if c[0] == "CUT"]
        if len(rear_holes) != 2 or abs(dist((rear_holes[0][1], rear_holes[0][2]), (rear_holes[1][1], rear_holes[1][2])) - 160) > 0.02:
            raise AssertionError("rear blank spacing")

        finished = parse_dxf_circles((out / "front-bracket.dxf").read_text(encoding="ascii"))
        stud_holes = [c for c in finished if c[0] == "CUT" and abs(c[3] - STUD_HOLE_MM / 2) < 0.02]
        knuckle_holes = [c for c in finished if c[0] == "CUT" and abs(c[3] - KNUCKLE_HOLE_MM / 2) < 0.02]
        if len(stud_holes) != 2 or len(knuckle_holes) != 2:
            raise AssertionError("finished plate hole count")
        if abs(dist((stud_holes[0][1], stud_holes[0][2]), (stud_holes[1][1], stud_holes[1][2])) - 139.7) > 0.05:
            raise AssertionError("finished stud spacing")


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
    summary = generate(data, args.out)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
