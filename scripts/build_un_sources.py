#!/usr/bin/env python3
"""Rapports des groupes d'experts de l'ONU comme sources de la carte.

Pour chaque rapport de curation/onu_rapports.json qui n'a pas encore son fichier
sources/onu-<symbole>.json : télécharge la version française (documents.un.org), lit le
texte page par page et n'écrit dans le dépôt que des données dérivées :
- les lieux cités qui figurent déjà sur la carte, avec les pages où ils apparaissent ;
- les personnes et organisations de l'index citées, avec leurs pages.
Le PDF reste dans cache/onu/ (non commité) ; le lien public pointe vers documents.un.org.

Ces rapports complètent les enquêtes : ils figurent dans la liste d'un lieu (catégorie
« ONU ») mais ne comptent pas comme des enquêtes d'AEOW (taille des points, classements).

    python scripts/build_un_sources.py            # rapports manquants
    python scripts/build_un_sources.py --force    # tout relire (après une modification de la curation)
    python scripts/build_un_sources.py --only S/2021/229
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

LIST_FILE = ROOT / "curation" / "onu_rapports.json"
OUT_DIR = ROOT / "sources"
PDF_DIR = ROOT / "cache" / "onu"
PDF_URL = "https://documents.un.org/api/symbol/access?s={symbol}&l=fr&t=pdf"
UA = "MAPAEOW/1.0 (https://github.com/Zufferdi/MAPAEOW)"
MAX_PAGES_LISTED = 8

PANELS = {
    "Centrafrique": "Groupe d'experts sur la République centrafricaine",
    "Libye": "Groupe d'experts sur la Libye",
    "Mali": "Groupe d'experts sur le Mali",
    "Soudan": "Groupe d'experts sur le Soudan",
}
PANELS_EN = {
    "Centrafrique": "Panel of Experts on the Central African Republic",
    "Libye": "Panel of Experts on Libya",
    "Mali": "Panel of Experts on Mali",
    "Soudan": "Panel of Experts on the Sudan",
}


def slug(symbol: str) -> str:
    return "onu-" + re.sub(r"[^a-z0-9]+", "-", symbol.lower()).strip("-")


def fetch_pdf(symbol: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 10_000:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    r = requests.get(PDF_URL.format(symbol=symbol), headers={"User-Agent": UA}, timeout=180, allow_redirects=True)
    r.raise_for_status()
    if not r.content.startswith(b"%PDF"):
        raise ValueError(f"{symbol} : la réponse n'est pas un PDF ({r.headers.get('content-type')})")
    dest.write_bytes(r.content)
    time.sleep(2)


def pdf_pages(pdf: Path) -> list[str]:
    """Texte de chaque page (pdftotext ; les pages sont séparées par un saut de page)."""
    txt = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
    return [re.sub(r"\s+", " ", p) for p in txt.split("\f")]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--max", type=int, default=0, help="nombre de rapports lus par run (0 = tous)")
    ap.add_argument("--pdf", type=Path, help="test : PDF local à la place du téléchargement (avec --only)")
    args = ap.parse_args()

    import os
    os.chdir(ROOT)
    reports = json.loads(LIST_FILE.read_text("utf-8"))["rapports"]
    if args.only:
        reports = [r for r in reports if r["symbol"] == args.only]
    todo = [r for r in reports if args.force or not (OUT_DIR / f"{slug(r['symbol'])}.json").exists()]
    if args.max:
        todo = todo[:args.max]
    if not todo:
        print("[onu] rien à faire")
        return 0

    import pipeline as P
    data = json.loads(Path("data/data.json").read_text("utf-8"))
    map_names = {p["name"] for p in data["places"]}
    index_keys = {e["key"] for e in json.loads(Path("data/entities.json").read_text("utf-8"))["entities"]}
    curation = P.load_entities_curation()
    alias_to_key = {}
    for key, info in curation.items():
        if isinstance(info, dict):
            for a in [*(info.get("aliases") or []), info.get("canonical_name") or ""]:
                if a:
                    alias_to_key[P.normalize_entity_key(a)] = key
    blacklist = {P.normalize_entity_key(x) for x in curation.get("_blacklist", [])}
    detect = {k: [re.compile(r"(?<!\w)" + re.escape(n) + r"(?!\w)", re.I) for n in v["detect"] if len(n) >= 3]
              for k, v in curation.items() if isinstance(v, dict) and v.get("keep") is not False and v.get("detect")}
    ner = P.NERModels()
    aliases, place_blacklist, _ = P.load_aliases_and_blacklist()

    failed = 0
    for rep in todo:
        sym = rep["symbol"]
        pdf = args.pdf if args.pdf else PDF_DIR / f"{slug(sym)}.pdf"
        try:
            if not args.pdf:
                fetch_pdf(sym, pdf)
            pages = pdf_pages(pdf)
        except Exception as ex:                      # un rapport indisponible n'arrête pas les autres
            print(f"⚠ {sym} : {ex}")
            failed += 1
            continue
        place_pages: dict[str, list[int]] = {}
        entity_pages: dict[str, list[int]] = {}
        for n, text in enumerate(pages, 1):
            if len(text) < 80:
                continue
            art = P.Article(id=f"{slug(sym)}-p{n}", title="", url="", date=rep["date"], category="ONU",
                            lang="fr", excerpt="", text=text)
            places, hits = P.extract_places_and_entities(art, ner, place_blacklist, aliases, True)
            for p in places:
                if p in map_names:
                    place_pages.setdefault(p, []).append(n)
            ents = set()
            for name, _ in hits:
                k = P.normalize_entity_key(name)
                k = alias_to_key.get(k, k)
                info = curation.get(k)
                if k in blacklist or (isinstance(info, dict) and info.get("keep") is False):
                    continue
                if k in index_keys or isinstance(info, dict):
                    ents.add(k)
            for k, pats in detect.items():
                if any(pt.search(text) for pt in pats):
                    ents.add(k)
            for k in ents:
                entity_pages.setdefault(k, []).append(n)

        panel = PANELS.get(rep["pays"], f"Groupe d'experts ({rep['pays']})")
        year = rep["date"][:4]
        doc = {
            "book": {
                "id": slug(sym), "type": "onu", "symbol": sym,
                "title": f"Rapport final du {panel} ({sym})",
                "title_en": f"Final report of the {PANELS_EN.get(rep['pays'], 'Panel of Experts')} ({sym})",
                "authors": [f"{panel}, Conseil de sécurité des Nations unies"],
                "publisher": "Nations unies", "date": rep["date"],
                "url": f"https://docs.un.org/fr/{sym}", "pdf": PDF_URL.format(symbol=sym),
                "lang": "fr", "category": "ONU", "pays": rep["pays"],
            },
            "reviewed_places": [],
            "chapters": [{
                "id": slug(sym), "part": rep["pays"], "title": f"Rapport final {year} ({sym})",
                "summary": f"Rapport final du {panel}, publié par le Conseil de sécurité ({year}).",
                "pages": [1, len(pages)],
                "places": sorted(place_pages),
                "core_places": [],                    # un rapport de l'ONU ne « porte » pas sur un lieu de la carte
                "entities": sorted(entity_pages),
                "place_pages": {p: v[:MAX_PAGES_LISTED] for p, v in sorted(place_pages.items())},
                "entity_pages": {k: v[:MAX_PAGES_LISTED] for k, v in sorted(entity_pages.items())},
            }],
        }
        out = OUT_DIR / f"{slug(sym)}.json"
        out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", "utf-8")
        print(f"✓ {sym} ({rep['pays']}) : {len(pages)} pages, {len(place_pages)} lieux, {len(entity_pages)} entités")
    return 0 if not failed else 0   # non bloquant : les rapports manquants seront retentés


if __name__ == "__main__":
    raise SystemExit(main())
