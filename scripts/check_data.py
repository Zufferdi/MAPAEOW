#!/usr/bin/env python3
"""Contrôles de cohérence de la base : revue/controles.md.

Lancé à chaque run, après la reconstruction. Rien n'est bloquant : la liste dit ce qui
mérite un coup d'œil. Contrôles :
- relations validées dont une extrémité n'est plus dans l'index, ou sans passage source ;
- relations en double (même paire, même type) ;
- lieux sans coordonnées plausibles, lieux sans enquête ;
- entités sans enquête, sanctions confirmées sur une entité absente ;
- sources (livre, ONU) qui citent un lieu ou un acteur inconnu ;
- pages générées manquantes (aperçu de partage par lieu, pages par pays) ;
- visites guidées dont une étape n'est plus sur la carte.

    python scripts/check_data.py
"""
from __future__ import annotations

import json
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(rel, default):
    try:
        return json.loads((ROOT / rel).read_text("utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def main() -> int:
    data = load("data/data.json", {"articles": [], "places": []})
    ents = {e["key"]: e for e in load("data/entities.json", {"entities": []})["entities"]}
    rels = load("curation/relations.json", {"relations": []})["relations"]
    sanc = load("data/sanctions.json", {"entities": {}}).get("entities", {})
    visites = load("curation/visites.json", {"visites": []}).get("visites", [])
    pays = load("data/pays.json", {"pays": {}}).get("pays", {})
    place_ids = {p["id"] for p in data["places"]}
    place_names = {p["name"] for p in data["places"]}
    art_ids = {a["id"] for a in data["articles"]}

    issues: dict[str, list[str]] = {}

    def add(section, line):
        lst = issues.setdefault(section, [])
        if line not in lst:
            lst.append(line)

    validated = [r for r in rels if r.get("status") == "validated"]
    for r in validated:
        for side in ("source", "target"):
            if r.get(side) not in ents:
                add("Relations validées : acteur absent de l'index", f"`{r['id']}` : « {r.get(side)} »")
        if not r.get("evidence"):
            add("Relations validées sans passage source", f"`{r['id']}` {r.get('source')} → {r.get('target')}")
        if r.get("article") and r["article"] not in art_ids:
            add("Relations validées : enquête source introuvable", f"`{r['id']}` : {r['article']}")
    dup = Counter((r.get("source"), r.get("target"), r.get("type")) for r in validated)
    for (s, t, ty), n in dup.items():
        if n > 1:
            add("Relations en double", f"{s} → {t} ({ty}) : {n} fois")

    for p in data["places"]:
        if not (-90 <= p.get("lat", 999) <= 90 and -180 <= p.get("lng", 999) <= 180) or (p.get("lat") == 0 and p.get("lng") == 0):
            add("Lieux sans coordonnées plausibles", f"{p['name']} ({p.get('lat')}, {p.get('lng')})")
        if not p.get("articles"):
            add("Lieux sans enquête", p["name"])
        if not (ROOT / "partage" / f"{p['id']}.html").exists():
            add("Lieux sans page d'aperçu de partage", p["id"])

    for k, e in ents.items():
        if not e.get("articles"):
            add("Entités sans enquête", e.get("name", k))
    for k, v in sanc.items():
        if v.get("status") == "confirmed" and k not in ents:
            add("Sanctions confirmées sur une entité absente de l'index", k)

    for f in sorted((ROOT / "sources").glob("*.json")):
        doc = load(f"sources/{f.name}", {})
        for ch in doc.get("chapters", []):
            for p in ch.get("places", []):
                if p not in place_names:
                    add(f"Sources : lieu absent de la carte ({f.name})", p)
            for k in ch.get("entities", []):
                if k not in ents:
                    add(f"Sources : acteur absent de l'index ({f.name})", k)

    for v in visites:
        for s in v.get("etapes", []):
            if s.get("place") not in place_ids:
                add("Visites guidées : étape absente de la carte", f"{v.get('id')} → {s.get('place')}")
    for c, slug in pays.items():
        for suffix in ("", ".en"):
            if not (ROOT / "pays" / f"{slug}{suffix}.html").exists():
                add("Pages par pays manquantes", f"{c} ({slug}{suffix}.html)")

    total = sum(len(v) for v in issues.values())
    lines = ["# Contrôles de cohérence", "", f"_Généré le {date.today().isoformat()} par `scripts/check_data.py`. "
             f"{total} point(s) à regarder._", ""]
    for section, items in sorted(issues.items()):
        lines += [f"## {section} ({len(items)})", ""]
        lines += [f"- {x}" for x in items[:60]]
        if len(items) > 60:
            lines.append(f"- … et {len(items) - 60} autres")
        lines.append("")
    if not issues:
        lines.append("Rien à signaler.")
    (ROOT / "revue" / "controles.md").write_text("\n".join(lines) + "\n", "utf-8")
    print(f"controles : {total} point(s) — revue/controles.md")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
