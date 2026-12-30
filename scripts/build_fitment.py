#!/usr/bin/env python3
"""Build static fitment JSON for the desk vehicle picker.

Reads the EPA-derived vehicle table and the sourced tuning-platform table.
Writes:
  desk/data/ymm/index.json          years and source note (first load)
  desk/data/ymm/<year>.json         make > base model > engine for one year
  desk/data/tuning_platforms.json   platform generations, blank fields kept blank

Does not invent horsepower, torque, ECU names, or part numbers.
"""

from __future__ import annotations

import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "fitment"
VEHICLES = SOURCE / "vehicles_1996plus.csv.gz"
PLATFORMS = SOURCE / "tuning_platforms.csv"
OUT_YMM = ROOT / "desk" / "data" / "ymm"
OUT_PLATFORMS = ROOT / "desk" / "data" / "tuning_platforms.json"

CAT_RANK = {
    "american_muscle": 1,
    "sport_compact": 2,
    "euro_performance": 3,
    "other": 4,
}


def cat_rank(cat: str) -> int:
    return CAT_RANK.get(cat or "other", 4)


def better_cat(current: str, incoming: str) -> str:
    if not current:
        return incoming or "other"
    if cat_rank(incoming) < cat_rank(current):
        return incoming
    return current


def open_vehicles():
    if VEHICLES.exists():
        return gzip.open(VEHICLES, "rt", newline="")
    plain = SOURCE / "vehicles_1996plus.csv"
    if plain.exists():
        return plain.open(newline="")
    raise SystemExit(f"missing vehicle table: {VEHICLES}")


def write_json(path: Path, payload) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=True, separators=(",", ":"))
    path.write_text(text + "\n", encoding="utf-8")
    return path.stat().st_size


def build_ymm() -> dict:
    years: dict[str, dict] = {}
    with open_vehicles() as handle:
        for row in csv.DictReader(handle):
            year = str(row["year"]).strip()
            make_slug = row["make_slug"].strip()
            model_slug = row["base_model_slug"].strip()
            engine = row["engine_label"].strip()
            if not year or not make_slug or not model_slug or not engine:
                continue
            cat = (row.get("performance_category") or "other").strip() or "other"
            year_bucket = years.setdefault(year, {})
            make_bucket = year_bucket.setdefault(
                make_slug,
                {"name": row["make"].strip(), "cat": cat, "models": {}},
            )
            make_bucket["cat"] = better_cat(make_bucket["cat"], cat)
            model_bucket = make_bucket["models"].setdefault(
                model_slug,
                {"name": row["base_model"].strip(), "cat": cat, "engines": []},
            )
            model_bucket["cat"] = better_cat(model_bucket["cat"], cat)
            if engine not in model_bucket["engines"]:
                model_bucket["engines"].append(engine)

    OUT_YMM.mkdir(parents=True, exist_ok=True)
    year_list = sorted(years, reverse=True)
    sizes = {}
    for year in year_list:
        makes_out = []
        make_items = list(years[year].items())
        make_items.sort(key=lambda item: (cat_rank(item[1]["cat"]), item[1]["name"].lower()))
        for slug, make in make_items:
            models_out = []
            model_items = list(make["models"].items())
            model_items.sort(key=lambda item: (cat_rank(item[1]["cat"]), item[1]["name"].lower()))
            for model_slug, model in model_items:
                models_out.append(
                    {
                        "slug": model_slug,
                        "name": model["name"],
                        "cat": model["cat"],
                        "engines": model["engines"],
                    }
                )
            makes_out.append(
                {
                    "slug": slug,
                    "name": make["name"],
                    "cat": make["cat"],
                    "models": models_out,
                }
            )
        sizes[year] = write_json(OUT_YMM / f"{year}.json", {"year": int(year), "makes": makes_out})

    index = {
        "years": [int(y) for y in year_list],
        "source": "EPA fueleconomy.gov vehicles.csv",
        "note": "US-market model years 1996-2027. Heavy-duty trucks, vans, and chassis cabs are largely absent because EPA does not rate them.",
        "priority": ["american_muscle", "sport_compact", "euro_performance", "other"],
    }
    sizes["index"] = write_json(OUT_YMM / "index.json", index)
    return sizes


def blank(value: str) -> str:
    return (value or "").strip()


def build_platforms() -> int:
    rows = []
    with PLATFORMS.open(newline="") as handle:
        for row in csv.DictReader(handle):
            rows.append(
                {
                    "id": blank(row["id"]),
                    "priority_tier": blank(row["priority_tier"]),
                    "performance_category": blank(row["performance_category"]),
                    "year_start": int(row["year_start"]),
                    "year_end": int(row["year_end"]),
                    "make": blank(row["make"]),
                    "model": blank(row["model"]),
                    "trims": blank(row["trims"]),
                    "engine_code": blank(row["engine_code"]),
                    "displacement_l": blank(row["displacement_l"]),
                    "induction": blank(row["induction"]),
                    "stock_hp": blank(row["stock_hp"]),
                    "stock_torque_lbft": blank(row["stock_torque_lbft"]),
                    "ecu_pcm": blank(row["ecu_pcm"]),
                    "tuning_software": blank(row["tuning_software"]),
                    "source_urls": blank(row["source_urls"]),
                    "notes": blank(row["notes"]),
                }
            )
    return write_json(OUT_PLATFORMS, {"platforms": rows, "count": len(rows)})


def main() -> None:
    ymm_sizes = build_ymm()
    platform_size = build_platforms()
    year_bytes = sum(size for key, size in ymm_sizes.items() if key != "index")
    print(f"index.json {ymm_sizes['index']} bytes")
    print(f"year files {len(ymm_sizes) - 1} totaling {year_bytes} bytes")
    print(f"largest year file {max(size for key, size in ymm_sizes.items() if key != 'index')} bytes")
    print(f"tuning_platforms.json {platform_size} bytes")


if __name__ == "__main__":
    main()
