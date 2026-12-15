#!/usr/bin/env python3
"""Steel caliper brackets: 2016 Ram 1500 knuckles to Grand Cherokee / Durango SRT Brembos.

The front rotor in this package is the 2004-2006 Ram SRT-10 rotor (Raybestos 780217):
380 mm, 35.5 mm thick, 5 x 139.7 mm, 78.5 mm bore, 76.5 mm overall height. The calipers
are the WK2 SRT Brembos, which were designed around a 34 mm rotor.

Estimate mode writes a hub template, a front locating blank, a dimensioned drawing,
a STEP solid of that blank, and a cut list. Stud holes are not in that blank.
Measured mode places the studs from hub-center coordinates and the caliper's
pad-to-bolt dimension, then writes a finished plate DXF.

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
# Raybestos 780217 nominal thickness is 35.5 mm (1.398 in). EBC lists 36 mm.
# The drawing uses 35.5. Measure the rotor in hand before the caliper is assembled.
FRONT_ROTOR_THICKNESS_MM = 35.5
FRONT_ROTOR_HEIGHT_MM = 76.5  # overall height, hub face to outboard disc face
FRONT_ROTOR_BORE_MM = 78.5
CALIPER_ROTOR_THICKNESS_MM = 34.0  # thickness the SRT Brembo was designed around
REAR_ROTOR_OD_MM = 350.0
REAR_ROTOR_THICKNESS_MM = 28.0
PAD_INSET_MM = 1.0
BLANK_WIDTH_MM = 140.0
BLANK_CORNER_R_MM = 18.0
DRAWING_REV = "A"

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


def _dedupe_ring(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    ring = []
    for point in points:
        if not ring or dist(ring[-1], point) > 1e-6:
            ring.append(point)
    if len(ring) > 1 and dist(ring[0], ring[-1]) < 1e-6:
        ring.pop()
    return ring


def _ring_area(ring: list[tuple[float, float]]) -> float:
    total = 0.0
    for i, (x1, y1) in enumerate(ring):
        x2, y2 = ring[(i + 1) % len(ring)]
        total += x1 * y2 - x2 * y1
    return total / 2


def _point_in_tri(a, b, c, p, eps: float = 1e-8) -> bool:
    def cross(u, v, w):
        return (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])

    c1, c2, c3 = cross(a, b, p), cross(b, c, p), cross(c, a, p)
    if abs(c1) < eps or abs(c2) < eps or abs(c3) < eps:
        return False
    return (c1 > 0 and c2 > 0 and c3 > 0) or (c1 < 0 and c2 < 0 and c3 < 0)


def _ear_clip(poly: list[tuple[float, float]]) -> list[tuple]:
    if _ring_area(poly) < 0:
        poly = list(reversed(poly))
    idx = list(range(len(poly)))
    tris = []
    guard = 0
    while len(idx) > 3:
        guard += 1
        if guard > len(poly) * len(poly):
            raise RuntimeError("plate outline did not triangulate")
        n = len(idx)
        clipped = False
        for i in range(n):
            i0, i1, i2 = idx[(i - 1) % n], idx[i], idx[(i + 1) % n]
            a, b, c = poly[i0], poly[i1], poly[i2]
            cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if cross <= 1e-9:
                continue
            if any(_point_in_tri(a, b, c, poly[j]) for j in idx if j not in (i0, i1, i2)):
                continue
            tris.append((a, b, c))
            del idx[i]
            clipped = True
            break
        if not clipped:
            raise RuntimeError("plate outline has no ear")
    tris.append((poly[idx[0]], poly[idx[1]], poly[idx[2]]))
    return tris


def _bridge_hole(outer: list[tuple[float, float]], hole: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Join a clockwise hole into a counterclockwise outline along a +X ray."""
    hi = max(range(len(hole)), key=lambda i: (hole[i][0], hole[i][1]))
    hx, hy = hole[hi]
    hit = None
    n = len(outer)
    for i in range(n):
        x1, y1 = outer[i]
        x2, y2 = outer[(i + 1) % n]
        if (y1 <= hy < y2) or (y2 <= hy < y1):
            if abs(y2 - y1) < 1e-12:
                continue
            t = (hy - y1) / (y2 - y1)
            x = x1 + t * (x2 - x1)
            if x > hx + 1e-6 and (hit is None or x < hit[0]):
                hit = (x, i)
    if hit is None:
        raise RuntimeError("hole is outside the plate")
    bridge = (hit[0], hy)
    merged = outer[: hit[1] + 1] + [bridge, *hole[hi:], *hole[: hi + 1], bridge] + outer[hit[1] + 1 :]
    return merged


def _tri_area(a, b, c) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def plate_mesh(width: float, height: float, radius: float, spacing: float, thickness: float, hole_d: float):
    """Closed triangle mesh of the locating blank. Normals point outward.

    hole_d of 0 builds the plate with no holes.
    """
    outer = _dedupe_ring(rounded_rect(width, height, radius))
    if _ring_area(outer) < 0:
        outer.reverse()
    holes = []
    if hole_d > 0:
        half = spacing / 2
        hole_r = hole_d / 2
        for cy in (half, -half):
            # Clockwise, so the bridge leaves material on the left.
            holes.append([
                (hole_r * math.cos(-2 * math.pi * i / 24), cy + hole_r * math.sin(-2 * math.pi * i / 24))
                for i in range(24)
            ])
    poly = outer
    for hole in holes:
        poly = _bridge_hole(poly, hole)
    top = [tri for tri in _ear_clip(poly) if abs(_tri_area(*tri)) > 1e-6]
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
    # Each boundary edge is the top-face walk. The same walk extruded downward
    # puts the wall normal out of the material for both the outside and the holes.
    for (x1, y1), (x2, y2) in boundary:
        p1, p2 = (x1, y1, 0.0), (x2, y2, 0.0)
        q2, q1 = (x2, y2, thickness), (x1, y1, thickness)
        tris.append((p1, p2, q2))
        tris.append((p1, q2, q1))
    return tris


def mesh_volume(tris) -> float:
    volume = 0.0
    for (ax, ay, az), (bx, by, bz), (cx, cy, cz) in tris:
        volume += ax * (by * cz - bz * cy) + bx * (cy * az - cz * ay) + cx * (ay * bz - az * by)
    return volume / 6.0


def _step_id_block(thickness: float, part_id: str, file_name: str, description: str) -> str:
    return f"""ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('{description}'),'2;1');
FILE_NAME('{file_name}','2026-12-12T06:00:00',('generate_brackets.py'),(''),'generate_brackets.py','','');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));
ENDSEC;
DATA;
#1=APPLICATION_CONTEXT('automotive design');
#2=MECHANICAL_CONTEXT('',#1,'mechanical');
#3=PRODUCT('{part_id}','Front locating blank, ASTM A572 Grade 50, {thickness:.3f} mm','',(#2));
#4=PRODUCT_DEFINITION_FORMATION('{DRAWING_REV}','',#3);
#5=PRODUCT_DEFINITION_CONTEXT('part definition',#1,'design');
#6=PRODUCT_DEFINITION('design','',#4,#5);
#7=PRODUCT_DEFINITION_SHAPE('','',#6);
#8=SHAPE_DEFINITION_REPRESENTATION(#7,#9);
#10=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));
#11=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));
#12=(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT());
#13=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-4),#10,'','');
#14=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#13))GLOBAL_UNIT_ASSIGNED_CONTEXT((#10,#11,#12))REPRESENTATION_CONTEXT('','3D'));
"""


def write_step(
    path: Path,
    tris,
    thickness: float,
    part_id: str = "RAM1500-SRT-BREMBO-FRONT-BLANK",
    file_name: str = "front-locating-blank.step",
    description: str = "2016 Ram 1500 front locating blank, stud holes not included",
) -> None:
    """Faceted STEP, millimetres. The DXF CUT layer is the profile the laser uses."""
    if mesh_volume(tris) < 0:
        tris = [(c, b, a) for a, b, c in tris]
    points: list[tuple[float, float, float]] = []
    point_id: dict[tuple, int] = {}

    def pid(p) -> int:
        key = tuple(round(v, 4) for v in p)
        if key not in point_id:
            point_id[key] = len(points)
            points.append(key)
        return point_id[key]

    faces = []
    for tri in tris:
        faces.append(tuple(pid(p) for p in tri))

    lines = [_step_id_block(thickness, part_id, file_name, description)]
    # Point entities start at 100 so the header block stays stable.
    next_id = 100
    cart = {}
    for i, (x, y, z) in enumerate(points):
        cart[i] = next_id
        lines.append(f"#{next_id}=CARTESIAN_POINT('',({x:.4f},{y:.4f},{z:.4f}));")
        next_id += 1

    face_ids = []
    for a, b, c in faces:
        loop_pts = []
        for u, v in ((a, b), (b, c), (c, a)):
            # POLY_LOOP stores points in walk order. Shared coordinates are enough
            # for a faceted shell; the DXF remains the machining profile.
            loop_pts.append(f"#{cart[u]}")
        poly = next_id
        lines.append(f"#{poly}=POLY_LOOP('',({','.join(loop_pts)}));")
        next_id += 1
        bound = next_id
        lines.append(f"#{bound}=FACE_OUTER_BOUND('',#{poly},.T.);")
        next_id += 1
        face = next_id
        lines.append(f"#{face}=FACE('',(#{bound}));")
        next_id += 1
        face_ids.append(f"#{face}")

    shell = next_id
    lines.append(f"#{shell}=CLOSED_SHELL('',({','.join(face_ids)}));")
    next_id += 1
    solid = next_id
    lines.append(f"#{solid}=FACETED_BREP('',#{shell});")
    next_id += 1
    lines.append(f"#9=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#{solid}),#14);")
    # edge_dir is retained so a broken mesh fails the closed-edge test below.
    lines.append("ENDSEC;")
    lines.append("END-ISO-10303-21;")
    path.write_text("\n".join(lines) + "\n", encoding="ascii")
    _closed_edges(faces)


def _closed_edges(faces) -> None:
    uses: dict[tuple[int, int], int] = {}
    for a, b, c in faces:
        for u, v in ((a, b), (b, c), (c, a)):
            key = (u, v) if u < v else (v, u)
            uses[key] = uses.get(key, 0) + 1
    bad = [count for count in uses.values() if count != 2]
    if bad:
        raise RuntimeError(f"plate mesh is not closed, {len(bad)} edges are not shared by two faces")


def _dim_line(ents, x1, y1, x2, y2, text, tx, ty):
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": x1, "y1": y1, "x2": x2, "y2": y2})
    ents.append({"kind": "TEXT", "layer": "DIM", "color": 5, "x": tx, "y": ty, "h": 3.5, "text": text})


def blank_drawing_entities(spacing: float, thickness: float) -> list[dict]:
    height = blank_height(spacing)
    width = BLANK_WIDTH_MM
    half = spacing / 2
    ents: list[dict] = []
    ents.extend(blank_entities(spacing))
    # Overall width, below the plate.
    _dim_line(ents, -width / 2, -height / 2 - 8, width / 2, -height / 2 - 8, f"{width:.2f}", -12, -height / 2 - 16)
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": -width / 2, "y1": -height / 2, "x2": -width / 2, "y2": -height / 2 - 12})
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": width / 2, "y1": -height / 2, "x2": width / 2, "y2": -height / 2 - 12})
    # Overall height, left of the plate.
    _dim_line(ents, -width / 2 - 14, -height / 2, -width / 2 - 14, height / 2, f"{height:.2f}", -width / 2 - 36, 0)
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": -width / 2, "y1": height / 2, "x2": -width / 2 - 18, "y2": height / 2})
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": -width / 2, "y1": -height / 2, "x2": -width / 2 - 18, "y2": -height / 2})
    # Hole spacing.
    _dim_line(ents, 16, -half, 16, half, f"{spacing:.2f} c-c", 20, 0)
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": 0, "y1": half, "x2": 20, "y2": half})
    ents.append({"kind": "LINE", "layer": "DIM", "color": 5, "x1": 0, "y1": -half, "x2": 20, "y2": -half})
    # Hole diameter and corner.
    ents.append({
        "kind": "TEXT", "layer": "DIM", "color": 5, "x": 10, "y": half + 6, "h": 3.2,
        "text": f"2X DIA {KNUCKLE_HOLE_MM:.2f}  +0.20/0  M14 CLEAR",
    })
    ents.append({
        "kind": "TEXT", "layer": "DIM", "color": 5, "x": width / 2 - 28, "y": height / 2 - 8, "h": 3.2,
        "text": f"R{BLANK_CORNER_R_MM:.0f} 4X",
    })
    notes = [
        f"RAM1500-SRT-BREMBO-FRONT-BLANK  REV {DRAWING_REV}",
        "TITLE: FRONT LOCATING BLANK  QTY 2 PER VEHICLE  LEFT AND RIGHT IDENTICAL",
        f"MATERIAL: ASTM A572 GRADE 50 PLATE  {thickness:.3f} mm (5/8 IN)  DO NOT FACE THE STOCK",
        "PROFILE: LASER OR WATERJET THE CUT LAYER  CORNER R18",
        "HOLES: ON THE VERTICAL CENTERLINE  DATUM IS THE PLATE CENTER",
        f"HOLE POSITION: {spacing:.2f} mm CENTER TO CENTER  TOL +/- 0.15 mm",
        "OVERALL PROFILE TOL +/- 0.50 mm  LASER KERF ON THE CUT LINE",
        "DEBURR ALL EDGES  KNUCKLE FACE FLAT AFTER ANY LATER WELD",
        "STUD HOLES ARE NOT IN THIS PART  DRILL THEM AFTER THE CALIPER MOCK-UP",
        "UNITS mm  THIRD ANGLE  REMOVE ALL BURRS",
    ]
    y = -height / 2 - 28
    for line in notes:
        ents.append({"kind": "TEXT", "layer": "TITLE", "color": 3, "x": -width / 2, "y": y, "h": 3.2, "text": line})
        y -= 5.5
    return ents


def disc_midplane_mm(overall_height: float, thickness: float) -> float:
    """Distance from the rotor hub face to the disc midplane, outboard positive."""
    return overall_height - thickness / 2


def cut_list_lines(spacing: float, thickness: float) -> list[str]:
    height = blank_height(spacing)
    width = BLANK_WIDTH_MM
    # Carbon steel 7.85 g/cm^3. Plate area ignores the corner relief; the note says so.
    area = width * height
    mass_kg = area * thickness * 7.85e-6
    margin_w = math.ceil((width + 12) / 25.4)
    margin_h = math.ceil((height + 12) / 25.4)
    mid = disc_midplane_mm(FRONT_ROTOR_HEIGHT_MM, FRONT_ROTOR_THICKNESS_MM)
    return [
        "CUT LIST  RAM1500-SRT-BREMBO  REV " + DRAWING_REV,
        "",
        "Front locating blank. Two per truck. Left and right are the same plate until the studs go in.",
        f"Material: ASTM A572 Grade 50, {thickness:.3f} mm (5/8 in) plate.",
        f"Finished profile: {width:.1f} x {height:.1f} mm, corner radius {BLANK_CORNER_R_MM:.0f} mm.",
        f"Order size per plate: {margin_w:.0f} x {margin_h:.0f} in "
        f"({margin_w * 25.4:.0f} x {margin_h * 25.4:.0f} mm), which leaves about 6 mm of stock around the profile.",
        f"Or one bar for the pair: {margin_w:.0f} x {margin_h * 2:.0f} in.",
        f"Approximate mass, square blank before the corner relief and the holes: {mass_kg:.2f} kg each, {2 * mass_kg:.2f} kg the pair.",
        f"Knuckle holes: 2 x {KNUCKLE_HOLE_MM:.2f} mm diameter, {spacing:.2f} mm apart, on the long centerline.",
        "",
        "Hub template, one: 430 mm diameter, 3 mm 5052 or 6061 aluminum. Cut hub-template.dxf.",
        "Front studs, after the mock-up, not in this blank: 4 x M12x1.75 x 80 mm class 10.9 fully threaded.",
        "Front knuckle bolts: 4 x M14x2.0 class 10.9, bring 60 mm and 70 mm lengths. Torque 176 N.m.",
        "",
        "Front rotor this package is drawn around: Raybestos 780217, 2004-2006 Ram SRT-10.",
        f"  {FRONT_ROTOR_OD_MM:.1f} mm diameter, {FRONT_ROTOR_THICKNESS_MM:.1f} mm nominal thickness, discard 33.9 mm.",
        f"  5 x {BOLT_PATTERN_MM:.1f} mm, center bore {FRONT_ROTOR_BORE_MM:.1f} mm, overall height {FRONT_ROTOR_HEIGHT_MM:.1f} mm.",
        f"  Disc midplane is {mid:.2f} mm outboard of that rotor's own hub face.",
        f"  The SRT Brembo was designed around a {CALIPER_ROTOR_THICKNESS_MM:.0f} mm rotor. "
        f"This rotor is {FRONT_ROTOR_THICKNESS_MM - CALIPER_ROTOR_THICKNESS_MM:.1f} mm thicker.",
        "  Do not machine a spacer from a hat-height comparison. Measure knuckle face to hub flange on this truck.",
        "",
        "Files a shop cuts from:",
        "  front-locating-blank.dxf       CUT layer is the profile and the two holes",
        "  front-blank-drawing.dxf        dimensions, tolerances, material",
        "  front-locating-blank.step      same solid, millimetres, faceted",
        "The DXF CUT layer is the profile authority. The STEP is the same shape for a CAM preview.",
        "",
    ]


def write_report(path: Path, extra: list[str]) -> None:
    force = brake_force_n()
    mid = disc_midplane_mm(FRONT_ROTOR_HEIGHT_MM, FRONT_ROTOR_THICKNESS_MM)
    lines = [
        "Ram 1500 to Grand Cherokee / Durango SRT Brembo brackets",
        "",
        f"Front rotor used for this design: Ram SRT-10, {FRONT_ROTOR_OD_MM:.0f} mm (15.0 in) x {FRONT_ROTOR_THICKNESS_MM:.1f} mm.",
        f"Published source: Raybestos 780217. Overall height {FRONT_ROTOR_HEIGHT_MM:.1f} mm. Center bore {FRONT_ROTOR_BORE_MM:.1f} mm. Bolt pattern 5 x {BOLT_PATTERN_MM:.1f} mm.",
        f"Disc midplane: {mid:.2f} mm outboard of the rotor hub face. Overall height is to the outboard disc face, not a hat recess.",
        f"The SRT caliper was designed around a {CALIPER_ROTOR_THICKNESS_MM:.0f} mm rotor. This one is {FRONT_ROTOR_THICKNESS_MM - CALIPER_ROTOR_THICKNESS_MM:.1f} mm thicker.",
        "Rear rotor used for this design: 350 mm (13.78 in) x 28 mm.",
        "A 2016 Ram 1500 service spec lists the stock rear rotor as 350 x 22 mm.",
        "That is 13.8 inches across, not 15. The rear Brembo is the same diameter and thicker.",
        "The 15-inch rotor is the front one. Stock front on that truck is 336 x 28 mm (13.2 in).",
        "",
        "Wheel bolt pattern for the SRT-10 rotor and the template: 5 x 139.7 mm.",
        "Hub bore used for the template clearance hole: 77.8 mm pilot, 79.0 mm template hole.",
        f"The SRT-10 rotor bore is {FRONT_ROTOR_BORE_MM:.1f} mm, so the hub pilot has clearance. Center it on the studs and check runout.",
        "A Grand Cherokee or Durango SRT rotor is 5 x 127 mm and does not bolt to this hub. This package does not use that rotor.",
        "",
        f"Screening tangential force at one front caliper mount: {force:.0f} N.",
        "That number is a beam-sizing check (loaded truck, 1 g, assumed CG and tire radius).",
        "It is not a certification, and it is not a substitute for a mock-up.",
        "",
        "Cut only the CUT layer. The DIM and TITLE layers are the drawing. The ETCH layer is marks.",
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
        write_dxf(out_dir / "front-blank-drawing.dxf", blank_drawing_entities(spacing, PLATE_THICKNESSES_MM[0]))
        blank_tris = plate_mesh(
            BLANK_WIDTH_MM, blank_height(spacing), BLANK_CORNER_R_MM,
            spacing, PLATE_THICKNESSES_MM[0], KNUCKLE_HOLE_MM,
        )
        write_step(out_dir / "front-locating-blank.step", blank_tris, PLATE_THICKNESSES_MM[0])
        (out_dir / "CUTLIST.txt").write_text("\n".join(cut_list_lines(spacing, PLATE_THICKNESSES_MM[0])) + "\n", encoding="utf-8")
        write_blank_svg(
            out_dir / "front-locating-blank.svg",
            spacing,
            "Front locating blank. Confirm the 145.85 mm spacing on the knuckle before cutting.",
        )
        summary["files"] += [
            "front-locating-blank.dxf",
            "front-locating-blank.svg",
            "front-blank-drawing.dxf",
            "front-locating-blank.step",
            "CUTLIST.txt",
        ]
        summary["front_blank"] = {
            "width_mm": BLANK_WIDTH_MM,
            "height_mm": blank_height(spacing),
            "thickness_mm": PLATE_THICKNESSES_MM[0],
            "knuckle_spacing_mm": spacing,
            "knuckle_hole_mm": KNUCKLE_HOLE_MM,
            "material": "ASTM A572 Grade 50",
            "step_volume_mm3": round(mesh_volume(blank_tris), 1),
        }
        notes = [
            f"Front knuckle hole spacing in the blank: {spacing:.2f} mm.",
            "Measure this on the truck before you cut steel. If it is off by more than 0.4 mm, change front.knuckle_spacing_mm and rerun.",
        ]
        if abs(spacing - FRONT_KNUCKLE_SPACING_MM) > 0.4:
            notes.append(
                "This front spacing is not the published 145.85 mm. Cut only if you measured it."
            )
        rear = dict(measurement.get("rear") or {})
        rear.setdefault("stock_rotor_od_mm", REAR_ROTOR_OD_MM)
        rear.setdefault("rotor_od_mm", rear.get("rotor_od_mm") or REAR_ROTOR_OD_MM)
        common = HERE.parent / "common"
        if str(common) not in sys.path:
            sys.path.insert(0, str(common))
        from rear_adapter_plates import write_rear_plates  # noqa: E402

        rear_out = write_rear_plates(
            out_dir,
            rear,
            prefix="RAM1500",
            vehicle_title="2016 Ram 1500 rear adapter",
        )
        summary["files"] += rear_out["files"]
        summary["rear_plates"] = rear_out["plates"]
        if rear.get("knuckle_spacing_mm"):
            notes.append(
                f"Rear plates: single circle (stock clock) and dual 3/9. "
                f"Knuckle spacing {float(rear['knuckle_spacing_mm']):.2f} mm."
            )
        else:
            notes.append(
                "Rear plates: round single and dual blanks written without knuckle holes. "
                "Measure the two rear M14 adapter-bolt centers, set rear.knuckle_spacing_mm, and rerun."
            )
        notes.append(
            "Rear radial distance follows the rotor OD. Stock 350 mm keeps the stock distance. "
            "A bigger OD moves the caliper out by half the increase."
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
        if "15.0" not in report or "13.78" not in report or "35.5" not in report or "76.5" not in report:
            raise AssertionError("report dropped the rotor sizes")
        drawing = (out / "front-blank-drawing.dxf").read_text(encoding="ascii")
        if "A572" not in drawing or "145.85" not in drawing or "RAM1500-SRT-BREMBO-FRONT-BLANK" not in drawing:
            raise AssertionError("drawing is missing the material or the hole spacing")
        step = (out / "front-locating-blank.step").read_text(encoding="ascii")
        if "SI_UNIT(.MILLI.,.METRE.)" not in step or "FACETED_BREP" not in step:
            raise AssertionError("step is missing millimetre units or the solid")
        cutlist = (out / "CUTLIST.txt").read_text(encoding="utf-8")
        if "A572" not in cutlist or "780217" not in cutlist:
            raise AssertionError("cut list is missing the material or the rotor")
        volume = mesh_volume(plate_mesh(BLANK_WIDTH_MM, blank_height(FRONT_KNUCKLE_SPACING_MM), BLANK_CORNER_R_MM, FRONT_KNUCKLE_SPACING_MM, 15.875, KNUCKLE_HOLE_MM))
        square = (140 * 210 - 2 * math.pi * (KNUCKLE_HOLE_MM / 2) ** 2) * 15.875
        # Corner relief removes a little less than (4 - pi) * r^2 * thickness.
        if not (square * 0.90 < volume < square):
            raise AssertionError(f"blank volume {volume} is not near {square}")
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
            "rear": {"knuckle_spacing_mm": 160.0, "stock_rotor_od_mm": 350, "rotor_od_mm": 350},
        }, out)
        for rear_name in ("rear-single-circle.dxf", "rear-dual-3-9.dxf"):
            rear_holes = [
                c for c in parse_dxf_circles((out / rear_name).read_text(encoding="ascii"))
                if c[0] == "CUT" and abs(c[3] - KNUCKLE_HOLE_MM / 2) < 0.05
            ]
            if len(rear_holes) != 2:
                raise AssertionError(f"{rear_name} knuckle hole count {len(rear_holes)}")
            if abs(dist((rear_holes[0][1], rear_holes[0][2]), (rear_holes[1][1], rear_holes[1][2])) - 160) > 0.02:
                raise AssertionError(f"{rear_name} knuckle spacing")
        common = HERE.parent / "common"
        if str(common) not in sys.path:
            sys.path.insert(0, str(common))
        from rear_adapter_plates import self_test as rear_self_test

        rear_self_test()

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
