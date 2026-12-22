#!/usr/bin/env python3
"""Pages d'aperçu de partage, une par lieu : partage/<id>.html

Quand on envoie le lien d'un lieu (WhatsApp, Signal, Slack, X, LinkedIn…), l'aperçu
affiche le nom du lieu et le nombre d'enquêtes, au lieu du titre générique de la carte.
Chaque page renvoie aussitôt vers la carte ouverte sur ce lieu (../#place=<id>).

Les réseaux ne lisent pas le fragment « #place=… » d'une adresse, d'où une page par lieu.
Le bouton « Copier le lien » de la carte donne l'adresse de ces pages.

Usage (depuis la racine du dépôt) : python scripts/build_share_pages.py
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "data.json"
OUT = ROOT / "partage"
SITE = "https://zufferdi.github.io/MAPAEOW/"
SAFE_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")


def n_investigations(place, by_id):
    keys = set()
    for aid in dict.fromkeys(place.get("articles", [])):
        a = by_id.get(aid)
        if not a:
            continue
        src = a.get("source") or {}
        keys.add(src.get("book") or a.get("group") or a["id"])
    return len(keys)


def page(place, n):
    pid = place["id"]
    name_fr, name_en = place["name"], place.get("name_en") or place["name"]
    country = place.get("country") or ""
    title = f"{name_fr} — {n} enquête{'s' if n > 1 else ''}"
    desc_fr = (f"{name_fr}{', ' + country if country and country != name_fr else ''} : "
               f"{n} enquête{'s' if n > 1 else ''} d'All Eyes On Wagner / INPACT sur l'influence russe, "
               "sur la carte des enquêtes.")
    desc_en = f"{name_en}: {n} investigation{'s' if n > 1 else ''} by All Eyes On Wagner / INPACT."
    target = f"../#place={pid}"
    url = f"{SITE}partage/{pid}.html"
    e = html.escape
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{e(title)} · Carte AEOW</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="description" content="{e(desc_fr)}">
<link rel="canonical" href="{e(SITE)}#place={e(pid)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="INPACT · All Eyes On Wagner">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc_fr + ' ' + desc_en)}">
<meta property="og:url" content="{e(url)}">
<meta property="og:image" content="{e(SITE)}assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc_fr)}">
<meta name="twitter:image" content="{e(SITE)}assets/og-image.png">
<meta http-equiv="refresh" content="0; url={e(target)}">
<script>location.replace({json.dumps(target)} + (location.search || ''));</script>
<style>body{{background:#0b0d10;color:#e8e6e1;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0}}a{{color:#ff7a3d}}</style>
</head>
<body>
<p><a href="{e(target)}">{e(title)} — ouvrir la carte</a></p>
</body>
</html>
"""


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    by_id = {a["id"]: a for a in data["articles"]}
    OUT.mkdir(exist_ok=True)
    wanted = set()
    for p in data["places"]:
        if not SAFE_ID.match(p["id"]):
            continue
        n = n_investigations(p, by_id)
        if not n:
            continue
        name = f"{p['id']}.html"
        wanted.add(name)
        content = page(p, n)
        f = OUT / name
        if not f.exists() or f.read_text(encoding="utf-8") != content:
            f.write_text(content, encoding="utf-8")
    # Lieux disparus : on retire leur page
    for f in OUT.glob("*.html"):
        if f.name not in wanted:
            f.unlink()
    print(f"partage/ : {len(wanted)} pages")


if __name__ == "__main__":
    main()
