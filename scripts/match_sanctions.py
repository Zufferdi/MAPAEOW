#!/usr/bin/env python3
"""
Croisement des entités AEOW avec les listes de sanctions (OpenSanctions).
=========================================================================

Pour chaque entité de data/entities.json (personne ou organisation), cherche les
cibles de sanctions dont le nom ou un alias correspond, dans la collection
« sanctions » d'OpenSanctions (UE, OFAC, Royaume-Uni, SECO, ONU, Canada…).

Principe de prudence : une correspondance de NOM n'est jamais une preuve
d'identité (homonymes !). Le script produit donc deux niveaux :

  - "confirmed" : correspondance validée à la main dans curation/sanctions_curation.json.
                  SEUL ce niveau est affiché publiquement (badge « Sanctionné »).
  - "candidate" : correspondance trouvée automatiquement, à vérifier.
                  Listée dans revue/sanctions_review.md pour l'équipe, jamais affichée.

Fichiers :
  entrée  : data/entities.json, curation/entities_curation.json (alias), curation/sanctions_curation.json
  sortie  : data/sanctions.json (consommé par /entities/index.html)
            revue/sanctions_review.md (liste des candidats à valider)
  cache   : cache/opensanctions_targets.csv (NON commité, cf. .gitignore)

Usage :
    python scripts/match_sanctions.py                       # télécharge + apparie
    python scripts/match_sanctions.py --no-download         # réutilise le CSV en cache
    python scripts/match_sanctions.py --csv chemin.csv      # CSV local (tests)
    python scripts/match_sanctions.py --entity prigozhin    # debug sur une entité
    python scripts/match_sanctions.py --threshold 88        # seuil de score (défaut 90)

Validation (curation/sanctions_curation.json) :
    {
      "evgeny prigozhin": { "confirm": ["NK-abc123"], "reject": [] },
      "ivan maslov":      { "confirm": [], "reject": ["Q12345"] }
    }
  - confirm : ids OpenSanctions validés → badge public
  - reject  : ids écartés (homonymes) → ne reviennent plus dans la revue

Données : OpenSanctions, licence CC BY-NC 4.0 (usage non commercial,
attribution obligatoire). https://www.opensanctions.org/licensing/
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import unicodedata
from collections import defaultdict
from datetime import date
from pathlib import Path

import requests
from rapidfuzz import fuzz

ENTITIES_FILE = Path("data/entities.json")
ENTITY_CURATION_FILE = Path("curation/entities_curation.json")
CURATION_FILE = Path("curation/sanctions_curation.json")
OUTPUT_FILE = Path("data/sanctions.json")
REVIEW_FILE = Path("revue/sanctions_review.md")
HISTORY_FILE = Path("data/sanctions_history.json")   # évolutions constatées, run après run
CACHE_CSV = Path("cache/opensanctions_targets.csv")

SOURCE_URL = "https://data.opensanctions.org/datasets/latest/sanctions/targets.simple.csv"
ENTITY_URL = "https://www.opensanctions.org/entities/{id}/"

# Listes de contre-sanctions (un État visant des Occidentaux, ONG, journalistes…) :
# y figurer ne signifie pas être sanctionné au sens où l'entend la page. Ignorées.
COUNTER_SANCTION_LISTS = (
    "Russia Personal Sanctions",      # liste russe visant des citoyens américains, etc.
    "Russia Ministry of Foreign Affairs",
    "Iran Sanctions List",
    "China Sanctions Research",
    "Belarus Counter",
)

# Schémas OpenSanctions compatibles avec nos types spaCy
SCHEMAS = {
    "PERSON": {"Person"},
    "ORG": {"Organization", "Company", "LegalEntity", "PublicBody"},
}

# Formes juridiques / mots vides retirés des noms d'organisations
ORG_STOPWORDS = {
    "llc", "ltd", "limited", "inc", "sarl", "sarlu", "sa", "sas", "suarl", "sau", "jsc", "pjsc",
    "ojsc", "cjsc", "ooo", "ao", "pao", "oao", "zao", "fzco", "fze", "gmbh",
    "co", "company", "the", "of", "and", "de", "la", "le", "les", "du", "des",
}
PERSON_STOPWORDS = {"al", "el", "bin", "ben", "ibn", "de", "da", "van", "von"}

# Translittération cyrillique → latin (simple, suffisante pour comparer)
CYR = dict(zip(
    "абвгдеёжзийклмнопрстуфхцчшщъыьэюяіїєґў",
    ["a", "b", "v", "g", "d", "e", "e", "zh", "z", "i", "y", "k", "l", "m", "n",
     "o", "p", "r", "s", "t", "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y",
     "", "e", "yu", "ya", "i", "yi", "ye", "g", "u"],
))

# Variantes de translittération fréquentes, ramenées à une forme unique
VARIANTS = [
    (r"^(yevgeniy|yevgeny|evgeniy|evgenii|evgeny|evgueni|evgeni|yevgeni)$", "evgeny"),
    (r"^(aleksandr|alexandre|aleksander)$", "alexander"),
    (r"^(aleksey|alexei|alexey|aleksei)$", "alexey"),
    (r"^(dmitriy|dmitrii|dimitri|dmitri)$", "dmitry"),
    (r"^(sergei|sergey|serguei|sergii|serhiy)$", "sergey"),
    (r"^(yuriy|yuri|iouri|yury)$", "yury"),
    (r"^(andrei|andrey|andrii)$", "andrey"),
    (r"^(mikhail|mikhael|michail)$", "mikhail"),
    (r"^(maksim|maxim)$", "maxim"),
]
VARIANTS = [(re.compile(p), r) for p, r in VARIANTS]


def norm_tokens(name: str, kind: str) -> list[str]:
    """Nom → liste de tokens normalisés (minuscules, sans accents, latin)."""
    s = name.lower()
    s = "".join(CYR.get(c, c) for c in s)
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"['’`]s\b", "", s)          # possessifs anglais
    s = re.sub(r"[^a-z0-9]+", " ", s)
    stop = ORG_STOPWORDS if kind == "ORG" else PERSON_STOPWORDS
    out = []
    for t in s.split():
        if t in stop:
            continue
        for rx, rep in VARIANTS:
            if rx.match(t):
                t = rep
                break
        out.append(t)
    return out


def score_person(local: list[str], cand: list[str]) -> float:
    """
    Personnes : chaque token local doit trouver un token proche chez le candidat
    (patronymes tolérés : le candidat peut avoir 1 token de plus).
    Le nom de famille (dernier token local) doit correspondre fortement.
    """
    if len(local) < 2 or not cand:
        return 0.0
    if len(cand) > len(local) + 1:
        return 0.0
    best = [max(fuzz.ratio(t, c) for c in cand) for t in local]
    if best[-1] < 90:  # nom de famille
        return 0.0
    if min(best) < 80:
        return 0.0
    return sum(best) / len(best)


def score_org(local: list[str], cand: list[str]) -> float:
    """
    Organisations : égalité stricte pour les noms d'un seul mot (sigles :
    GRU, FSB…), sinon token_sort_ratio.
    """
    if not local or not cand:
        return 0.0
    if len(local) == 1 or len(cand) == 1:
        return 100.0 if local == cand and len(local[0]) >= 3 else 0.0
    return float(fuzz.token_sort_ratio(" ".join(local), " ".join(cand)))


def download(dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"↓ Téléchargement {SOURCE_URL}")
    tmp = dest.with_suffix(".part")
    with requests.get(SOURCE_URL, stream=True, timeout=120) as r:
        r.raise_for_status()
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
    tmp.replace(dest)
    print(f"  {dest.stat().st_size / 1e6:.1f} Mo")


def split_multi(value: str | None) -> list[str]:
    return [v.strip() for v in (value or "").split(";") if v.strip()]


def load_targets(path: Path):
    """Charge le CSV OpenSanctions et construit un index par token."""
    csv.field_size_limit(sys.maxsize)
    targets = []
    index = {"PERSON": defaultdict(set), "ORG": defaultdict(set)}
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            schema = row.get("schema", "")
            kind = next((k for k, s in SCHEMAS.items() if schema in s), None)
            if not kind:
                continue
            datasets = split_multi(row.get("dataset") or row.get("datasets"))
            real = [d for d in datasets if not any(c.lower() in d.lower() for c in COUNTER_SANCTION_LISTS)]
            if datasets and not real:
                continue
            names = [row.get("name", "")] + split_multi(row.get("aliases"))
            variants = []
            for n in names:
                toks = norm_tokens(n, kind)
                if toks and toks not in variants:
                    variants.append(toks)
            if not variants:
                continue
            i = len(targets)
            targets.append({
                "id": row.get("id", ""),
                "name": row.get("name", ""),
                "schema": schema,
                "kind": kind,
                "variants": variants,
                "countries": split_multi(row.get("countries")),
                "birth_date": row.get("birth_date", "") or "",
                "datasets": real,
                "sanctions": split_multi(row.get("sanctions"))[:5],
            })
            for toks in variants:
                for t in toks:
                    if len(t) >= 3:
                        index[kind][t].add(i)
    return targets, index


def local_names(ent: dict, curation: dict) -> list[list[str]]:
    kind = ent["type"]
    names = [ent.get("name", ""), ent.get("name_en", ""), ent.get("key", "")]
    cur = curation.get(ent["key"]) or {}
    if isinstance(cur, dict):
        names += [cur.get("canonical_name") or ""] + list(cur.get("aliases") or [])
    out = []
    for n in names:
        toks = norm_tokens(n, kind)
        if toks and toks not in out:
            out.append(toks)
    return out


def match_entity(ent, curation, targets, index, threshold):
    kind = ent["type"]
    if kind not in SCHEMAS:
        return []
    scorer = score_person if kind == "PERSON" else score_org
    found = {}
    for local in local_names(ent, curation):
        # Blocage : uniquement les cibles qui partagent un token « rare »
        keys = [t for t in local if len(t) >= 3]
        if kind == "PERSON":
            keys = keys[-1:]  # nom de famille
        pool = set()
        for t in keys:
            pool |= index[kind].get(t, set())
        for i in pool:
            tg = targets[i]
            s = max(scorer(local, v) for v in tg["variants"])
            if s >= threshold and s > found.get(i, 0):
                found[i] = s
    res = sorted(found.items(), key=lambda kv: -kv[1])
    return [(targets[i], round(s, 1)) for i, s in res]


def public_match(tg: dict, score: float | None) -> dict:
    return {
        "os_id": tg["id"],
        "name": tg["name"],
        "schema": tg["schema"],
        "score": score,
        "countries": tg["countries"],
        "birth_date": tg["birth_date"],
        "datasets": tg["datasets"],
        "sanctions": tg["sanctions"],
        "url": ENTITY_URL.format(id=tg["id"]),
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("--csv", type=Path, help="CSV local (sinon cache/ ou téléchargement)")
    ap.add_argument("--no-download", action="store_true")
    ap.add_argument("--threshold", type=float, default=90.0)
    ap.add_argument("--entity", help="debug : sous-chaîne d'une clé d'entité")
    args = ap.parse_args()

    src = args.csv or CACHE_CSV
    if not args.csv and not args.no_download:
        download(CACHE_CSV)
    if not src.exists():
        print(f"✗ {src} introuvable", file=sys.stderr)
        return 1

    entities = json.loads(ENTITIES_FILE.read_text(encoding="utf-8"))["entities"]
    ent_cur = json.loads(ENTITY_CURATION_FILE.read_text(encoding="utf-8")) \
        if ENTITY_CURATION_FILE.exists() else {}
    cur = json.loads(CURATION_FILE.read_text(encoding="utf-8")) \
        if CURATION_FILE.exists() else {}

    targets, index = load_targets(src)
    by_id = {t["id"]: t for t in targets}
    print(f"✓ {len(targets)} cibles chargées, {len(entities)} entités à apparier")

    if args.entity:
        entities = [e for e in entities if args.entity.lower() in e["key"]]

    # Vérification précédente : pour repérer levées de sanctions et listes ajoutées/retirées
    prev_ents, prev_count = {}, 0
    if OUTPUT_FILE.exists():
        try:
            prev_doc = json.loads(OUTPUT_FILE.read_text(encoding="utf-8"))
            prev_ents = prev_doc.get("entities", {})
            prev_count = int(prev_doc.get("_meta", {}).get("targets_count") or 0)
        except Exception:
            prev_ents = {}
    # Garde-fou : un fichier OpenSanctions tronqué ferait croire à des dizaines de levées
    if prev_count and len(targets) < 0.7 * prev_count and not args.csv:
        print(f"✗ OpenSanctions : {len(targets)} cibles contre {prev_count} la fois précédente "
              f"(téléchargement incomplet ?). Rien n'est modifié.", file=sys.stderr)
        return 1
    today = date.today().isoformat()
    changes = []

    out, review = {}, []
    stats = {"confirmed": 0, "candidate": 0, "unknown_confirmed_ids": 0, "delisted": 0}
    for ent in entities:
        key = ent["key"]
        c = cur.get(key) or {}
        confirm = set(c.get("confirm") or [])
        reject = set(c.get("reject") or [])
        matches = match_entity(ent, ent_cur, targets, index, args.threshold)
        scores = {tg["id"]: s for tg, s in matches}

        prev = prev_ents.get(key) or {}
        prev_by_id = {m.get("os_id"): m for m in prev.get("matches", [])}
        confirmed, missing = [], []
        for os_id in sorted(confirm):
            tg = by_id.get(os_id)
            if tg is None:
                # Id validé mais absent du jeu courant : sanction levée (ou fiche fusionnée/renommée)
                stats["unknown_confirmed_ids"] += 1
                print(f"⚠ {key}: id confirmé {os_id} absent du jeu OpenSanctions actuel")
                missing.append(os_id)
                continue
            m = public_match(tg, scores.get(os_id))
            confirmed.append(m)
            # Listes ajoutées / retirées depuis la vérification précédente
            if prev.get("status") == "confirmed" and os_id in prev_by_id:
                old, new = set(prev_by_id[os_id].get("datasets", [])), set(m["datasets"])
                if new - old:
                    changes.append({"type": "lists_added", "key": key, "name": ent["name"], "os_id": os_id,
                                    "lists": sorted(new - old)})
                if old - new:
                    changes.append({"type": "lists_removed", "key": key, "name": ent["name"], "os_id": os_id,
                                    "lists": sorted(old - new)})
            elif prev.get("status") != "confirmed":
                changes.append({"type": "confirmed", "key": key, "name": ent["name"], "os_id": os_id,
                                "lists": m["datasets"]})
        for os_id in missing:
            if prev.get("status") == "confirmed" and os_id in prev_by_id:
                changes.append({"type": "delisted", "key": key, "name": ent["name"], "os_id": os_id,
                                "lists": prev_by_id[os_id].get("datasets", [])})
        candidates = [public_match(tg, s) for tg, s in matches
                      if tg["id"] not in confirm and tg["id"] not in reject]

        if confirmed:
            out[key] = {"status": "confirmed", "matches": confirmed}
            # Précision éditoriale affichée sous la sanction (ex. fiche OpenSanctions partagée)
            if c.get("note_public"):
                out[key]["note_public"] = c["note_public"]
            stats["confirmed"] += 1
        elif missing:
            # Plus aucune sanction en vigueur : « anciennement sanctionné », avec les dernières listes connues
            since = prev.get("since") if prev.get("status") == "delisted" else today
            last = [prev_by_id[i] for i in missing if i in prev_by_id] or \
                   [{"os_id": i, "url": f"https://www.opensanctions.org/entities/{i}/", "name": ent["name"],
                     "datasets": []} for i in missing]
            out[key] = {"status": "delisted", "since": since, "matches": last}
            stats["delisted"] += 1
        elif candidates:
            out[key] = {"status": "candidate", "matches": candidates[:5]}
            stats["candidate"] += 1
        if candidates:
            review.append((ent, candidates[:5]))

        if args.entity:
            print(json.dumps({key: out.get(key)}, ensure_ascii=False, indent=2))

    if args.entity:
        return 0

    payload = {
        "_meta": {
            "generated": date.today().isoformat(),
            "source": SOURCE_URL,
            "license": "OpenSanctions, CC BY-NC 4.0",
            "threshold": args.threshold,
            "targets_count": len(targets),
            "entities_count": len(entities),
            **stats,
            "to_review": len(review),
            "changes": changes,
            "_doc": "status=confirmed : validé dans curation/sanctions_curation.json (affiché). "
                    "status=candidate : correspondance de nom NON vérifiée (jamais affichée).",
        },
        "entities": out,
    }
    OUTPUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    # Historique des évolutions (une entrée par run qui a constaté un changement)
    if changes:
        hist = json.loads(HISTORY_FILE.read_text(encoding="utf-8")) if HISTORY_FILE.exists() else []
        hist.append({"date": today, "changes": changes})
        HISTORY_FILE.write_text(json.dumps(hist, ensure_ascii=False, indent=1), encoding="utf-8")
        for c in changes:
            print(f"  ↺ {c['type']} · {c['name']} · {', '.join(c['lists'][:3])}")
    write_review(review)
    print(f"✓ {OUTPUT_FILE} : {stats['confirmed']} confirmées, {stats['delisted']} levées, "
          f"{stats['candidate']} candidates à vérifier → {REVIEW_FILE}")
    return 0


def write_review(review) -> None:
    review.sort(key=lambda r: -r[0].get("count", 0))
    lines = [
        "# Revue des correspondances sanctions",
        "",
        f"_Généré le {date.today().isoformat()} par `scripts/match_sanctions.py`._",
        "",
        "Correspondances de **nom** trouvées automatiquement : à vérifier "
        "(date de naissance, pays, fonctions) avant de les ajouter à "
        "`curation/sanctions_curation.json` → `confirm` (ou `reject` pour un homonyme).",
        "",
    ]
    for ent, cands in review:
        lines.append(f"## {ent['name']} (`{ent['key']}`, {ent['type']}, {ent.get('count', 0)} mentions)")
        if ent.get("notes"):
            lines.append(f"> {ent['notes']}")
        lines.append("")
        lines.append("| id | nom OpenSanctions | score | pays | naissance | listes |")
        lines.append("|---|---|---|---|---|---|")
        for m in cands:
            lists = ", ".join(m["datasets"][:4]) + ("…" if len(m["datasets"]) > 4 else "")
            lines.append(
                f"| [`{m['os_id']}`]({m['url']}) | {m['name']} | {m['score']} | "
                f"{', '.join(m['countries'])} | {m['birth_date']} | {lists} |"
            )
        lines.append("")
    if not review:
        lines.append("Aucune correspondance en attente de revue.")
    REVIEW_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
