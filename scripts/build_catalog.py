#!/usr/bin/env python3
"""Build the static parts catalog from data/parts.json.

Writes:
  parts/data/catalog.json          compact search index
  parts/<part_id>/index.html       one page per part
  sitemap.xml                      home, desk, catalog, and every part

Does not invent specs. Empty fields are omitted. Buy links are the
recorded retailer URLs; parts/affiliate.js adds tracking IDs later.
"""

from __future__ import annotations

import html
import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "parts.json"
PARTS = ROOT / "parts"
INDEX = PARTS / "data" / "catalog.json"
SITEMAP = ROOT / "sitemap.xml"
SITE = "https://blackflagtuning.com"
ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,79}$")
PRICE_RE = re.compile(r"^\d+(\.\d+)?$")
ASIN_RE = re.compile(r"^[A-Z0-9]{10}$")
DISCLOSURE = (
    "Black Flag Tuning may earn a commission if you buy through a retailer link, "
    "at no extra cost to you. Affiliate tracking IDs are blank until each program "
    "is approved, so those links open the retailer page directly. Prices are the "
    "amounts recorded in the catalog, with the date they were checked, and they can change."
)


def esc(value: str) -> str:
    return html.escape(value or "", quote=True)


def clean(value) -> str:
    if value is None:
        return ""
    return str(value).replace("\r\n", "\n").replace("\r", "\n").strip()


# One Summit row stored a truncated markdown image as the brand and an image
# embed at the front of the part name. Strip that markup for display. The
# source file data/parts.json is left unchanged.
_MD_IMG = re.compile(r"!\[[^\]]*\]\([^)]*\)")


def display_text(value) -> str:
    text = clean(value)
    stripped = _MD_IMG.sub(" ", text)
    stripped = re.sub(r"^!+\s*\[", "", stripped)
    if stripped == text:
        return text
    return re.sub(r"\s+", " ", stripped).strip()


def norm_space(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def money_string(raw: str) -> str:
    text = clean(raw)
    if not text:
        return ""
    if not PRICE_RE.fullmatch(text):
        raise SystemExit(f"price is not a plain number: {text!r}")
    whole, _, frac = text.partition(".")
    return "$" + f"{int(whole):,}" + (("." + frac) if frac else "")


def money_number(value) -> str:
    if value is None or isinstance(value, bool):
        return ""
    if isinstance(value, int):
        return f"${value:,}"
    if isinstance(value, float):
        cents = round(value * 100)
        if abs(value * 100 - cents) > 1e-4:
            raise SystemExit(f"amazon price is not a cent value: {value!r}")
        return f"${cents / 100:,.2f}"
    return ""


def bullet_list(items: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{esc(item)}</li>" for item in items) + "</ul>"


def prose(text: str) -> str:
    text = clean(text)
    if not text:
        return ""
    if " | " in text and "\n" not in text:
        items = [part.strip() for part in text.split(" | ") if part.strip()]
        return bullet_list(items)
    blocks = []
    paragraph = []

    def flush_paragraph() -> None:
        if paragraph:
            blocks.append("<p>" + "<br>".join(esc(line) for line in paragraph) + "</p>")
            paragraph.clear()

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line == "-":
            flush_paragraph()
            continue
        if line.startswith("- ") and line[2:].strip():
            flush_paragraph()
            if blocks and blocks[-1].startswith("<ul>"):
                blocks[-1] = blocks[-1][:-5] + f"<li>{esc(line[2:].strip())}</li></ul>"
            else:
                blocks.append(bullet_list([line[2:].strip()]))
            continue
        paragraph.append(line)
    flush_paragraph()
    return "".join(blocks)


def rich_value(value) -> str:
    text = clean(value)
    if not text:
        return ""
    if " | " in text and "\n" not in text:
        items = [part.strip() for part in text.split(" | ") if part.strip()]
        return bullet_list(items)
    return esc(text)


def extra_spec_lines(key_specs: str, description: str) -> str:
    key_specs = clean(key_specs)
    if not key_specs:
        return ""
    if not clean(description):
        return prose(key_specs)
    desc_norm = norm_space(description).lower()
    if " | " in key_specs and "\n" not in key_specs:
        parts = [part.strip() for part in key_specs.split(" | ") if part.strip()]
    else:
        parts = [key_specs]
    extra = [part for part in parts if norm_space(part).lower() not in desc_norm]
    if not extra:
        return ""
    if len(extra) == 1 and " | " not in extra[0] and "\n" not in extra[0]:
        return f"<p>{esc(extra[0])}</p>"
    return bullet_list(extra)


def meta_desc(text: str) -> str:
    text = norm_space(text)
    if len(text) <= 160:
        return text
    return text[:157].rstrip() + "..."


def years_note(platform: str) -> bool:
    lowered = platform.lower()
    return "unverified" in lowered or "unspecified" in lowered


def vocab(values: list[str]) -> tuple[list[str], dict[str, int]]:
    items = sorted(set(values))
    return items, {item: index for index, item in enumerate(items)}


def page_title(rec: dict) -> str:
    name = display_text(rec["part_name"])
    brand = display_text(rec["brand"])
    if brand and brand.lower() not in name.lower():
        return f"{name} | {brand} | Black Flag Tuning"
    return f"{name} | Black Flag Tuning"


def buy_pairs(rec: dict) -> list[tuple[str, str]]:
    urls = rec.get("buy_urls") or []
    retailers = rec.get("buy_url_retailers") or []
    if not isinstance(urls, list) or not isinstance(retailers, list):
        raise SystemExit(f"{rec.get('part_id')}: buy links are not lists")
    if len(urls) != len(retailers):
        raise SystemExit(f"{rec.get('part_id')}: buy url count does not match retailers")
    pairs = []
    for url, retailer in zip(urls, retailers):
        url = clean(url)
        if not url:
            continue
        if not url.startswith("https://") and not url.startswith("http://"):
            raise SystemExit(f"{rec.get('part_id')}: bad buy url {url!r}")
        pairs.append((url, clean(retailer) or "Retailer"))
    asin = clean(rec.get("amazon_asin"))
    if asin:
        if not ASIN_RE.fullmatch(asin):
            raise SystemExit(f"{rec.get('part_id')}: bad ASIN {asin!r}")
        needle = asin.lower()
        if not any(needle in url.lower() for url, _retailer in pairs):
            pairs.append((f"https://www.amazon.com/dp/{asin}", "Amazon"))
    return pairs


def query_href(depth_to_catalog: str, **params: str) -> str:
    kept = {key: value for key, value in params.items() if value}
    if not kept:
        return depth_to_catalog
    return depth_to_catalog + "?" + urlencode(kept)


def definition(rows: list[tuple[str, str]]) -> str:
    filled = [(label, rich_value(value)) for label, value in rows]
    filled = [(label, body) for label, body in filled if body]
    if not filled:
        return ""
    body = "".join(f"<dt>{esc(label)}</dt><dd>{value}</dd>" for label, value in filled)
    return f"<dl>{body}</dl>"


def section(title: str, body: str) -> str:
    if not body:
        return ""
    return f'<section class="card"><h2>{esc(title)}</h2>{body}</section>'


def header(depth: int) -> str:
    root = "../" * depth
    catalog = "../" * (depth - 1) if depth else "./"
    return f"""<header>
  <a class="mark" href="{root}">
    <i class="flag"></i>
    <div>
      <b>BLACK FLAG</b>
      <span>Tuning</span>
    </div>
  </a>
  <nav>
    <a href="{root}">Home</a>
    <a href="{catalog}" aria-current="page">Parts</a>
    <a href="{root}#prices">Prices</a>
    <a class="btn" href="{root}desk/">Open the desk</a>
  </nav>
</header>"""


def render_part(rec: dict) -> str:
    part_id = rec["part_id"]
    name = display_text(rec["part_name"])
    brand = display_text(rec["brand"])
    pn = clean(rec["mfr_part_number"])
    group = clean(rec["category_group"])
    category = clean(rec["category"])
    platform = clean(rec["platform"])
    canonical = f"{SITE}/parts/{part_id}/"
    description = clean(rec.get("description"))
    fitment = display_text(rec.get("fitment_text"))
    key_specs = clean(rec.get("key_specs"))
    blurb = description or fitment or name
    title = page_title(rec)

    callout = ""
    if years_note(platform):
        callout = (
            f'<p class="callout">Platform is recorded as “{esc(platform)}”. '
            "Shown as written. Years are not guessed.</p>"
        )

    fitment_show = "" if norm_space(fitment) == norm_space(name) else fitment
    fitment_body = definition([
        ("Make", rec.get("make")),
        ("Model", rec.get("model")),
        ("Years", rec.get("years")),
        ("Platform", platform),
        ("Engine", rec.get("engine")),
        ("Transmission", rec.get("transmission")),
        ("Fitment", fitment_show),
    ])

    power_rows = definition([
        ("Horsepower claim", rec.get("hp_gain")),
        ("Torque claim", rec.get("tq_gain")),
        ("Test conditions", rec.get("gain_test_conditions")),
        ("Boost", rec.get("boost_psi")),
    ])

    spec_bits = []
    spec_rows = definition([
        ("Materials", rec.get("materials")),
        ("Pipe diameter", rec.get("pipe_diameter")),
    ])
    if spec_rows:
        spec_bits.append(spec_rows)
    extra_specs = extra_spec_lines(key_specs, description)
    if extra_specs:
        spec_bits.append(extra_specs)
    if description:
        spec_bits.append(prose(description))

    emissions = definition([
        ("Emissions", rec.get("emissions_legality")),
        ("CARB EO", rec.get("carb_eo")),
    ])

    price = money_string(rec.get("price_usd"))
    price_block = ""
    if price:
        price_bits = ['<p class="eyebrow">Catalog price</p>', f'<p class="amt">{esc(price)}</p>']
        price_type = clean(rec.get("price_type"))
        checked = clean(rec.get("price_checked"))
        if price_type:
            price_bits.append(f'<p class="sub">{esc(price_type)}</p>')
        if checked:
            price_bits.append(f'<p class="sub">Checked {esc(checked)}</p>')
        price_block = "".join(price_bits)

    amazon_block = ""
    amazon_price = money_number(rec.get("amazon_price_usd")) if "amazon_price_usd" in rec else ""
    if amazon_price:
        prime = ' <span class="prime">Prime</span>' if rec.get("amazon_prime") is True else ""
        amazon_bits = [
            '<p class="eyebrow">Amazon price</p>',
            f'<p class="amazon-amt">{esc(amazon_price)}{prime}</p>',
        ]
        amazon_checked = clean(rec.get("amazon_price_checked"))
        if amazon_checked:
            amazon_bits.append(f'<p class="sub">Checked {esc(amazon_checked)}</p>')
        amazon_block = "".join(amazon_bits)

    buttons = []
    for url, retailer in buy_pairs(rec):
        buttons.append(
            f'<a class="btn buy" data-buy href="{esc(url)}" rel="sponsored noopener" target="_blank">Buy at {esc(retailer)}</a>'
        )
    if not buttons:
        buttons.append('<p class="sub">No retailer link is recorded for this part.</p>')

    mfr = clean(rec.get("mfr_url"))
    mfr_html = ""
    if mfr:
        if not mfr.startswith("https://") and not mfr.startswith("http://"):
            raise SystemExit(f"{part_id}: bad manufacturer url {mfr!r}")
        mfr_html = f'<p><a class="mfr" href="{esc(mfr)}" rel="noopener" target="_blank">Manufacturer page</a></p>'

    verified = clean(rec.get("buy_urls_verified"))
    verified_html = ""
    if verified:
        verified_html = f"<details><summary>How the buy links were checked</summary>{prose(verified)}</details>"

    sources = []
    for url in rec.get("source_urls") or []:
        url = clean(url)
        if not url:
            continue
        if not url.startswith("https://") and not url.startswith("http://"):
            raise SystemExit(f"{part_id}: bad source url {url!r}")
        sources.append(f'<li><a href="{esc(url)}" rel="noopener" target="_blank">{esc(url)}</a></li>')
    source_html = "<ul>" + "".join(sources) + "</ul>" if sources else ""

    pn_html = f'<p class="pn">Part number <b>{esc(pn)}</b></p>' if pn else ""
    crumb_group = query_href("../", category=group)
    crumb_brand = query_href("../", category=group, brand=brand)

    ld = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": name,
        "url": canonical,
        "brand": {"@type": "Brand", "name": brand},
    }
    if pn:
        ld["sku"] = pn
        ld["mpn"] = pn
    if category:
        ld["category"] = category
    if description or fitment:
        ld["description"] = description or fitment
    if clean(rec.get("price_usd")):
        ld["offers"] = {
            "@type": "Offer",
            "priceCurrency": "USD",
            "price": clean(rec["price_usd"]),
            "url": canonical,
        }
    ld_json = json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c")

    sections = "".join([
        section("Fitment", fitment_body),
        section("Power claims", power_rows),
        section("Specifications", "".join(spec_bits)),
        section("Emissions", emissions),
        section("Tune notes", prose(rec.get("tune_notes"))),
        section("Notes", prose(rec.get("notes"))),
        section("Sources", source_html),
    ])

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#090a0c">
<title>{esc(title)}</title>
<meta name="description" content="{esc(meta_desc(blurb))}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(meta_desc(blurb))}">
<meta property="og:url" content="{canonical}">
<meta property="og:type" content="product">
<link rel="icon" href="../../desk/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../catalog.css">
<script type="application/ld+json">{ld_json}</script>
</head>
<body>
{header(2)}
<main>
  <p class="crumb"><a href="../">Parts</a> / <a href="{esc(crumb_group)}">{esc(group)}</a> / <a href="{esc(crumb_brand)}">{esc(brand)}</a></p>
  <div class="layout">
    <article class="stack">
      <div>
        <p class="eyebrow">{esc(brand)}</p>
        <h1 class="part-title">{esc(name)}</h1>
        {pn_html}
        <p class="sub">{esc(group)} · {esc(category)}</p>
        {callout}
      </div>
      {sections}
    </article>
    <aside class="card buybox">
      {price_block}
      {amazon_block}
      {''.join(buttons)}
      {mfr_html}
      {verified_html}
      <p class="disclosure">{esc(DISCLOSURE)}</p>
    </aside>
  </div>
</main>
<footer>
  <p>{esc(DISCLOSURE)}</p>
  <p>Black Flag Tuning · <a href="{canonical}">{esc(canonical)}</a></p>
</footer>
<script src="../affiliate.js"></script>
</body>
</html>
"""


def write_index(records: list[dict]) -> None:
    brands, brand_at = vocab([display_text(rec["brand"]) for rec in records])
    groups, group_at = vocab([clean(rec["category_group"]) for rec in records])
    categories, category_at = vocab([clean(rec["category"]) for rec in records])
    platforms, platform_at = vocab([clean(rec["platform"]) for rec in records])
    makes, make_at = vocab([clean(rec["make"]) for rec in records])
    models, model_at = vocab([clean(rec["model"]) for rec in records])
    engines, engine_at = vocab([clean(rec["engine"]) for rec in records])
    rows = []
    for rec in records:
        rows.append([
            rec["part_id"],
            display_text(rec["part_name"]),
            clean(rec["mfr_part_number"]),
            brand_at[display_text(rec["brand"])],
            group_at[clean(rec["category_group"])],
            category_at[clean(rec["category"])],
            platform_at[clean(rec["platform"])],
            make_at[clean(rec["make"])],
            model_at[clean(rec["model"])],
            clean(rec["years"]),
            engine_at[clean(rec["engine"])],
            clean(rec.get("price_usd")),
            display_text(rec.get("fitment_text")),
        ])
    payload = {
        "cols": ["id", "name", "pn", "brand", "group", "category", "platform", "make", "model", "years", "engine", "price_cents", "fitment"],
        "brand": brands,
        "group": groups,
        "category": categories,
        "platform": platforms,
        "make": makes,
        "model": models,
        "engine": engines,
        "rows": rows,
    }
    INDEX.parent.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def write_sitemap(ids: list[str]) -> None:
    urls = [f"{SITE}/", f"{SITE}/desk/", f"{SITE}/parts/"]
    urls.extend(f"{SITE}/parts/{part_id}/" for part_id in ids)
    body = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url in urls:
        body.append("  <url>")
        body.append(f"    <loc>{html.escape(url)}</loc>")
        body.append("  </url>")
    body.append("</urlset>")
    SITEMAP.write_text("\n".join(body) + "\n", encoding="utf-8")


def clear_stale(ids: set[str]) -> None:
    if not PARTS.exists():
        return
    for child in PARTS.iterdir():
        if child.is_dir() and child.name not in ids and child.name != "data":
            shutil.rmtree(child)


def main() -> None:
    records = json.loads(SOURCE.read_text(encoding="utf-8"))
    if not isinstance(records, list) or not records:
        raise SystemExit("data/parts.json is empty")
    ids = []
    seen = set()
    for rec in records:
        part_id = rec.get("part_id") or ""
        if not ID_RE.fullmatch(part_id):
            raise SystemExit(f"unsafe part_id {part_id!r}")
        if part_id in seen:
            raise SystemExit(f"duplicate part_id {part_id}")
        seen.add(part_id)
        ids.append(part_id)
        if not clean(rec.get("part_name")) or not clean(rec.get("brand")):
            raise SystemExit(f"{part_id}: missing name or brand")
    clear_stale(seen)
    write_index(records)
    for rec in records:
        folder = PARTS / rec["part_id"]
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "index.html").write_text(render_part(rec), encoding="utf-8")
    write_sitemap(ids)
    print(f"wrote {len(ids)} part pages, {INDEX.relative_to(ROOT)}, sitemap.xml")


if __name__ == "__main__":
    sys.exit(main() or 0)
