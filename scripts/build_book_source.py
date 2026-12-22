"""Prépare le livre « La Méthode Wagner » comme source de la carte, sans publier son texte.

Le livre n'est pas en ligne (droits de l'éditeur). Ce script lit le PDF sur l'ordinateur
de l'équipe et n'écrit dans le dépôt que des données dérivées, chapitre par chapitre :
- les lieux cités (déjà sur la carte, ou relus et retenus dans PLACES_KEEP) ;
- les personnes et organisations citées qui figurent dans l'index ou dans la curation ;
- le nombre de mentions de chaque lieu (pour « Au cœur »).
Aucune phrase du livre n'est écrite ici. Les relations tirées du livre, avec leur page,
vont dans curation/relations.json comme les autres (préfixe mw).

    python scripts/build_book_source.py chemin/vers/La_Methode_Wagner.pdf

Le PDF n'est jamais déposé dans le dépôt. Relancer ce script après une modification de la
curation (nouvelle entité, alias) pour mettre à jour sources/la-methode-wagner.json.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

OUT = ROOT / "sources" / "la-methode-wagner.json"

BOOK = {
    "id": "la-methode-wagner",
    "title": "La Méthode Wagner",
    "authors": ["Lou Osborn", "Dimitri Zufferey"],
    "publisher": "Éditions du Faubourg",
    "edition": "Collection Poche, version mise à jour de « Wagner. Enquête au cœur du système Prigojine » (2023)",
    "date": "2025-01-09",
    "url": "https://www.editionsdufaubourg.fr/",
    "lang": "fr",
    "category": "Livre",
}

# (première page, partie, titre, résumé écrit pour la carte : pas un extrait du livre)
CHAPTERS = [
    (19, "Introduction", "Des sources ouvertes comme matériel d'enquête",
     "Comment l'enquête en sources ouvertes et la société civile ont permis de documenter les armées de l'ombre de Poutine."),
    (28, "Partie 1", "La marque Wagner ou le lancement d'une franchise russe",
     "La naissance de la marque Wagner et des sociétés militaires privées russes concurrentes."),
    (31, "Partie 1", "I. La fabrique du « mercenaire » russe",
     "Les précurseurs de Wagner : Antiterror, Moran Security Group, Slavonic Corps, et l'idéologie qui les porte."),
    (60, "Partie 1", "II. De « cuisinier » à condottiere, l'étrange destin de M. Prigojine",
     "Le parcours d'Evgueni Prigojine, de la restauration à la tête d'une armée privée."),
    (72, "Partie 1", "III. La triade wagnérienne",
     "Dmitri Outkine et les hommes qui incarnent Wagner, leurs visages et leur esthétique."),
    (88, "Partie 1", "IV. Colonne vertébrale d'une nébuleuse",
     "Les liens de Wagner avec le GRU, la toile des sociétés de Prigojine et leurs failles numériques."),
    (99, "Partie 1", "V. 2014 : répétition générale pour les troupes dans le Donbass",
     "Le Donbass comme terrain d'essai : Debaltseve, la Task Force Rusich, les troupes de choc."),
    (115, "Partie 1", "VI. Les mages de Prigojine",
     "L'usine à trolls, la manipulation des élections et la production culturelle au service de l'influence."),
    (127, "Partie 1", "VII. Mad Men à la conquête de l'Afrique",
     "Les opérations d'influence en Afrique : affaire libyenne, AFRIC, panafricanisme, campagnes électorales."),
    (151, "Partie 2", "I. Un concept à vendre",
     "La Syrie, premier marché de Wagner, et le modèle exporté ensuite vers d'autres pays."),
    (161, "Partie 2", "II. Le mirage russe à Tripoli",
     "Le soutien au maréchal Haftar et les déploiements de Wagner en Libye."),
    (171, "Partie 2", "III. Des lingots de Khartoum",
     "Le Soudan : or, Meroe Gold et soutien aux pouvoirs successifs."),
    (176, "Partie 2", "IV. Le laboratoire centrafricain",
     "La Centrafrique, laboratoire de Wagner auprès du président Touadéra."),
    (185, "Partie 2", "V. Maputo, histoire d'un fiasco",
     "L'échec de Wagner au Mozambique face à l'insurrection du Cabo Delgado."),
    (191, "Partie 2", "VI. Lorgner sur le pré carré malien",
     "L'arrivée de Wagner au Mali et son prix."),
    (201, "Partie 2", "VII. Vers la fin de la France",
     "Burkina Faso, Tchad et Niger : la progression russe au Sahel."),
    (213, "Partie 3", "I. L'hydre s'en met plein les poches",
     "La prédation économique : mines, forêts, industrie centrafricaine, paiements en ressources."),
    (233, "Partie 3", "II. L'ours et l'hydre se battent en Ukraine",
     "Wagner en Ukraine, de Bakhmout au recrutement des prisonniers."),
    (249, "Partie 3", "III. Un modèle qui s'exporte : les armées privées russes",
     "Les autres armées privées russes, de l'Ukraine à l'Amérique latine."),
    (255, "Partie 3", "IV. D'exaction en exaction, les maux sont nombreux",
     "Journalistes assassinés, crimes en Syrie, en Centrafrique et massacres au Mali."),
    (268, "Partie 3", "V. La chute de l'hydre",
     "La mutinerie de juin 2023 et la mort de Prigojine."),
    (279, "Partie 3", "VI. Wagner est mort, vive Wagner",
     "La reprise en main par les services russes : Africa Corps, SVR, héritiers de Wagner."),
]
LAST_PAGE = 289

# Lieux relus à la main : cités par le livre, absents de la carte, et bien identifiés.
# Valeur : nom à utiliser (celui de la carte s'il y figure sous une autre graphie).
PLACES_KEEP = {
    "Crimée": "Crimée", "Palmyre": "Palmyre", "Donetsk": "Donetsk", "Lougansk": "Louhansk",
    "Debaltseve": "Debaltseve", "Deir ez-Zor": "Deir ez-Zor", "Khartoum": "Khartoum",
    "Kharkiv": "Kharkiv", "Lattaquié": "Lattaquié", "Slaviansk": "Sloviansk", "Tchétchénie": "Tchétchénie",
    "Soledar": "Soledar", "Gossi": "Gossi", "Maputo": "Maputo", "Hmeimim": "Hmeimim", "Fezzan": "Fezzan",
    "Darfour": "Darfour", "Diabali": "Diabali", "Vakaga": "Vakaga", "Bambari": "Bambari", "Orel": "Orel",
    "Odessa": "Odessa", "Bataïsk": "Bataïsk", "Pskov": "Pskov", "Belgrade": "Belgrade", "Serbie": "Serbie",
    "Rwanda": "Rwanda", "Lagos": "Lagos", "Kherson": "Kherson", "Kaboul": "Kaboul", "Comores": "Comores",
    "Gabon": "Gabon", "Pretoria": "Pretoria", "Sotchi": "Sochi", "Hama": "Hama", "Sebha": "Sebha",
    "Syrte": "Syrte", "Cyrénaïque": "Cyrénaïque", "Atbara": "Atbara", "Omdurman": "Omdurman",
    "Port-Soudan": "Port-Soudan", "Cabo Delgado": "Cabo Delgado", "Nacala": "Nacala", "Aguelhoc": "Aguelhok",
    "Intahaka": "Intahaka", "Koulikoro": "Koulikoro", "Meneka": "Ménaka", "Sikasso": "Sikasso",
    "Tin Zaouatine": "Tin Zaouatine", "Agadez": "Agadez", "Bamingui-Bangoran": "Bamingui-Bangoran",
    "Bobo-Dioulasso": "Bobo-Dioulasso", "Haute-Kotto": "Haute-Kotto", "Tibesti": "Tibesti",
    "Mbaïki": "Mbaïki", "Ouaka": "Ouaka", "Ndélé": "Ndélé", "Paoua": "Paoua", "Grimari": "Grimari",
    "Bakhmout": "Bakhmout", "Kramatorsk": "Kramatorsk", "Popasna": "Popasna", "Rostov-sur-le-Don": "Rostov",
    "Boutcha": "Boutcha", "Novorossiïsk": "Novorossiisk", "Guelendjik": "Guelendjik", "Caracas": "Caracas",
    "Transnistrie": "Transnistrie", "Ossétie du Sud": "Ossétie du Sud", "Kosovo": "Kosovo", "Minsk": "Minsk",
    "Bichkek": "Bishkek", "Olgino": "Olgino", "Moçambique": "Mozambique", "Guinée Equatoriale": "Guinée équatoriale",
    "SaintPétersbourg": "Saint-Pétersbourg", "Palma": "Palma",
}


def page_texts(pdf: str) -> dict[int, str]:
    out = {}
    for p in range(CHAPTERS[0][0], LAST_PAGE + 1):
        out[p] = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), pdf, "-"],
                                capture_output=True, text=True).stdout
    return out


def main() -> int:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    import os
    os.chdir(ROOT)
    import pipeline as P  # modèles spaCy et règles de la carte

    pages = page_texts(sys.argv[1])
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
    chapters = []
    bounds = [c[0] for c in CHAPTERS] + [LAST_PAGE + 1]
    for n, ((start, part, title, summary), end) in enumerate(zip(CHAPTERS, bounds[1:]), 1):
        text = re.sub(r"\s+", " ", " ".join(pages[p] for p in range(start, end)))
        art = P.Article(id=f"ch{n}", title=title, url="", date=BOOK["date"], category="Livre",
                        lang="fr", excerpt="", text=text)
        places, hits = P.extract_places_and_entities(art, ner, place_blacklist, aliases, True)
        kept_places = sorted({PLACES_KEEP.get(p, p) for p in places if p in map_names or p in PLACES_KEEP})
        counts = Counter()
        for p in kept_places:
            counts[p] = len(re.findall(r"(?<!\w)" + re.escape(p) + r"(?!\w)", text))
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
        chapters.append({
            "id": f"{BOOK['id']}-ch{n:02d}", "part": part, "title": title, "summary": summary,
            "pages": [start, end - 1], "places": kept_places,
            "core_places": sorted(p for p, c in counts.items() if c >= 5),
            "entities": sorted(ents),
        })
        print(f"ch{n:02d} p.{start}-{end - 1} : {len(kept_places)} lieux, {len(ents)} entités — {title}")

    reviewed = sorted({v for v in PLACES_KEEP.values()} & {p for ch in chapters for p in ch["places"]})
    OUT.write_text(json.dumps({"book": BOOK, "reviewed_places": reviewed, "chapters": chapters}, ensure_ascii=False, indent=2) + "\n", "utf-8")
    print(f"✓ {OUT.relative_to(ROOT)} écrit ({len(chapters)} chapitres)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
