#!/usr/bin/env python3
"""Flux d'or (UN Comtrade) : data/or.json, couche « Or » de la carte.

Or non monétaire (code SH 7108), en valeur (dollars courants) et en poids, par année,
au départ des pays où opèrent Wagner et l'Africa Corps. Deux points de vue :
- ce que les pays acheteurs déclarent avoir importé de ces pays (« miroir ») : c'est le
  plus complet, car beaucoup de pays d'origine déclarent peu ou pas ;
- ce que les pays d'origine déclarent avoir exporté, quand ils le font.
Pour chaque couple origine → destination et chaque année, on garde la plus forte des deux
valeurs, en notant qui l'a déclarée. L'écart entre les deux est souvent le signe d'un or
qui sort sans être déclaré.

Source : UN Comtrade, API publique (sans clé, 500 lignes par requête). Citer
« UN Comtrade Database ». La Russie ne publie plus ses données commerciales depuis 2022 :
seules ses importations déclarées avant, et ce que les autres déclarent, apparaissent.

    python scripts/fetch_gold.py
"""
from __future__ import annotations

import json
import sys
import time
from datetime import date
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "or.json"
API = "https://comtradeapi.un.org/public/v1/preview/C/A/HS"
UA = "MAPAEOW/1.0 (https://github.com/Zufferdi/MAPAEOW)"
HS = "7108"
FIRST_YEAR = 2017

# Pays d'origine : code M49 Comtrade → (ISO3, nom FR, nom EN, lat, lng)
ORIGINS = {
    140: ("CAF", "Centrafrique", "Central African Republic", 6.6, 20.9),
    466: ("MLI", "Mali", "Mali", 17.0, -4.0),
    729: ("SDN", "Soudan", "Sudan", 15.6, 30.2),
    854: ("BFA", "Burkina Faso", "Burkina Faso", 12.3, -1.6),
    562: ("NER", "Niger", "Niger", 17.6, 8.1),
    434: ("LBY", "Libye", "Libya", 27.0, 17.0),
    450: ("MDG", "Madagascar", "Madagascar", -19.0, 46.7),
}
# Grands acheteurs d'or africain (déclarants) : code M49 → (ISO3, nom FR, nom EN, lat, lng)
BUYERS = {
    784: ("ARE", "Émirats arabes unis", "United Arab Emirates", 24.4, 54.4),
    757: ("CHE", "Suisse", "Switzerland", 46.9, 7.4),
    643: ("RUS", "Russie", "Russia", 55.8, 37.6),
    156: ("CHN", "Chine", "China", 39.9, 116.4),
    344: ("HKG", "Hong Kong", "Hong Kong", 22.3, 114.2),
    699: ("IND", "Inde", "India", 28.6, 77.2),
    792: ("TUR", "Turquie", "Türkiye", 39.9, 32.9),
    376: ("ISR", "Israël", "Israel", 31.8, 35.2),
    818: ("EGY", "Égypte", "Egypt", 30.0, 31.2),
    682: ("SAU", "Arabie saoudite", "Saudi Arabia", 24.7, 46.7),
    826: ("GBR", "Royaume-Uni", "United Kingdom", 51.5, -0.1),
    768: ("TGO", "Togo", "Togo", 6.1, 1.2),
    710: ("ZAF", "Afrique du Sud", "South Africa", -25.7, 28.2),
    56: ("BEL", "Belgique", "Belgium", 50.8, 4.4),
    76: ("BRA", "Brésil", "Brazil", -15.8, -47.9),
}


def get(params: dict) -> list[dict]:
    for attempt in range(3):
        r = requests.get(API, params=params, headers={"User-Agent": UA}, timeout=60)
        if r.status_code == 429:
            time.sleep(10 * (attempt + 1))
            continue
        r.raise_for_status()
        time.sleep(1.5)
        return (r.json() or {}).get("data") or []
    return []


def main() -> int:
    years = list(range(FIRST_YEAR, date.today().year))
    origin_codes = ",".join(map(str, ORIGINS))
    flows: dict[tuple, dict] = {}
    countries = {}

    def add(o, d, year, value, kg, by):
        if not value or value < 1:
            return
        key = (o, d, year)
        cur = flows.get(key)
        if cur is None or value > cur["usd"]:
            flows[key] = {"from": o, "to": d, "year": year, "usd": round(value), "kg": round(kg or 0), "reported_by": by}

    # L'API publique n'accepte qu'une année par requête, mais plusieurs déclarants à la fois :
    # deux requêtes par année.
    buyer_codes = ",".join(map(str, BUYERS))
    buyer_by_code = dict(BUYERS)
    for year in years:
        # 1. Miroir : importations déclarées par les acheteurs, en provenance des pays d'origine
        for row in get({"reporterCode": buyer_codes, "partnerCode": origin_codes, "period": year,
                        "cmdCode": HS, "flowCode": "M"}):
            r, p = row.get("reporterCode"), row.get("partnerCode")
            if r in BUYERS and p in ORIGINS and row.get("partner2Code") in (0, None) \
                    and row.get("customsCode") in ("C00", None) and row.get("motCode") in (0, None):
                add(ORIGINS[p][0], BUYERS[r][0], int(row["period"]), row.get("primaryValue"), row.get("netWgt"), "importer")
                countries[ORIGINS[p][0]] = ORIGINS[p]
                countries[BUYERS[r][0]] = BUYERS[r]
        # 2. Déclarations des pays d'origine eux-mêmes (exportations vers les acheteurs)
        for row in get({"reporterCode": origin_codes, "partnerCode": buyer_codes, "period": year,
                        "cmdCode": HS, "flowCode": "X"}):
            r, p = row.get("reporterCode"), row.get("partnerCode")
            if r in ORIGINS and p in buyer_by_code and row.get("partner2Code") in (0, None) \
                    and row.get("customsCode") in ("C00", None) and row.get("motCode") in (0, None):
                add(ORIGINS[r][0], buyer_by_code[p][0], int(row["period"]), row.get("primaryValue"), row.get("netWgt"), "exporter")
                countries[ORIGINS[r][0]] = ORIGINS[r]
                countries[buyer_by_code[p][0]] = buyer_by_code[p]

    if not flows:
        print("⚠ Comtrade : aucune donnée reçue, data/or.json inchangé")
        return 0
    doc = {
        "_meta": {
            "generated": date.today().isoformat(),
            "source": "UN Comtrade Database (comtradeapi.un.org), SH 7108 « or, sous formes brutes ou mi-ouvrées »",
            "unit": "dollars US courants ; kg (poids net déclaré)",
            "note": "Valeur la plus forte entre la déclaration de l'importateur et celle de l'exportateur. "
                    "La Russie ne publie plus ses statistiques commerciales depuis 2022.",
        },
        "countries": {iso: {"fr": c[1], "en": c[2], "lat": c[3], "lng": c[4]} for iso, c in sorted(countries.items())},
        "flows": sorted(flows.values(), key=lambda f: (f["year"], -f["usd"])),
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    last = max(f["year"] for f in flows.values())
    total = sum(f["usd"] for f in flows.values() if f["year"] == last)
    print(f"✓ data/or.json : {len(flows)} flux, {last} : {total / 1e9:.1f} Md$")
    return 0


if __name__ == "__main__":
    sys.exit(main())
