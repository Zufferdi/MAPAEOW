"""Relie chaque enquête à ses traductions (FR / EN / RU).

Le site publie souvent une même enquête en plusieurs langues, sans indiquer
dans l'API quels articles sont des traductions. On les relie avec des indices
sûrs, dans l'ordre :

1. une image ou un PDF Google Drive commun, à 3 jours près ;
2. un lien de l'un vers l'autre, à 3 jours près ;
3. le même jour, s'il n'y a qu'un article dans chaque langue ce jour-là ;
4. le même jour (ou à un jour près), un nom propre rare commun aux deux titres.

Un oubli ne fait qu'afficher les deux versions ; un faux lien cacherait une
enquête. Les règles restent donc prudentes, et curation/translations.json permet de
corriger à la main :

    {"pairs": [["slug-fr", "slug-en"]], "separate": [["slug-a", "slug-b"]],
     "duplicates": [["slug-original", "slug-republie"]]}   # même langue, publié deux fois
"""
from __future__ import annotations

import datetime as dt
import json
import re
import unicodedata
from pathlib import Path

OVERRIDES_FILE = Path(__file__).resolve().parent.parent / "curation" / "translations.json"
MAX_DAYS = 3

# Mots trop courants dans les titres pour servir d'indice
COMMON = {
    "wagner", "russie", "russia", "russian", "russe", "russes", "afrique", "africa",
    "african", "africain", "africaine", "group", "groupe", "corps", "the", "les",
    "dans", "from", "with", "pour", "entre", "after", "apres", "comment", "how",
    "moscow", "moscou", "kremlin", "putin", "poutine", "prigozhin", "prigojine",
    "chapter", "chapitre", "report", "rapport", "status", "point", "bilan",
}
CYR = str.maketrans("абвгдеёжзийклмнопрстуфхцчшщыэюя",
                    "abvgdeejziiklmnoprstufhccss_eua")


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower().translate(CYR))
    return "".join(c for c in s if not unicodedata.combining(c))


def _title_tokens(title: str) -> set[str]:
    # Les apostrophes séparent les mots : « l’Ukraine » donne « ukraine »
    words = re.findall(r"\w+", re.sub(r"&#?\w+;", " ", title))
    out = set()
    for w in words:
        n = _norm(w).strip("’'")
        if len(n) >= 5 and n not in COMMON:
            out.add(n)
    return out


def _assets(html: str) -> set[str]:
    s = set(re.findall(r"drive\.google\.com/(?:file/d/|open\?id=)([\w-]{20,})", html))
    s |= {u.split("?")[0] for u in re.findall(r'src="([^"]+?\.(?:jpe?g|png|webp))', html)}
    return s


def load_overrides() -> dict:
    if OVERRIDES_FILE.exists():
        return json.loads(OVERRIDES_FILE.read_text("utf-8"))
    return {}


def group_translations(items: list[dict], overrides: dict | None = None) -> dict[str, str]:
    """items : [{"id", "lang", "date", "title", "html"}]. Retourne id → id de groupe
    (le plus ancien id du groupe, par ordre alphabétique en cas d'égalité)."""
    overrides = overrides if overrides is not None else load_overrides()
    separate = {frozenset(p) for p in overrides.get("separate", [])}
    by_id = {it["id"]: it for it in items}
    parent = {i: i for i in by_id}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def langs_of(root):
        return {by_id[i]["lang"] for i in by_id if find(i) == root}

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra == rb:
            return
        # Jamais deux articles de la même langue dans un groupe
        if langs_of(ra) & langs_of(rb):
            return
        parent[rb] = ra

    day = {i: dt.date.fromisoformat(it["date"][:10]) for i, it in by_id.items()}
    assets = {i: _assets(it.get("html", "")) for i, it in by_id.items()}
    toks = {i: _title_tokens(it.get("title", "")) for i, it in by_id.items()}
    per_day_lang: dict[tuple, int] = {}
    for i, it in by_id.items():
        k = (day[i], it["lang"])
        per_day_lang[k] = per_day_lang.get(k, 0) + 1

    ids = sorted(by_id)
    candidates = []
    for x, a in enumerate(ids):
        for b in ids[x + 1:]:
            A, B = by_id[a], by_id[b]
            if not A["lang"] or not B["lang"] or A["lang"] == B["lang"]:
                continue
            if frozenset((a, b)) in separate:
                continue
            dd = abs((day[a] - day[b]).days)
            if dd > MAX_DAYS:
                continue
            if assets[a] & assets[b]:
                rank = 0
            elif a in B.get("html", "") or b in A.get("html", ""):
                rank = 1
            elif dd == 0 and per_day_lang[(day[a], A["lang"])] == 1 and per_day_lang[(day[b], B["lang"])] == 1:
                rank = 2
            elif dd <= 1 and toks[a] & toks[b]:
                rank = 3
            else:
                continue
            candidates.append((rank, dd, a, b))

    for a, b in overrides.get("pairs", []):
        if a in parent and b in parent:
            union(a, b)
    # Republications dans la même langue (même enquête publiée deux fois) : même groupe
    for a, b in overrides.get("duplicates", []):
        if a in parent and b in parent:
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[rb] = ra
    for _, _, a, b in sorted(candidates):
        union(a, b)

    groups: dict[str, list[str]] = {}
    for i in by_id:
        groups.setdefault(find(i), []).append(i)
    out = {}
    for members in groups.values():
        gid = min(members, key=lambda i: (by_id[i]["date"], i))
        for i in members:
            out[i] = gid
    return out
