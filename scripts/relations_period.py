"""Lecture de la période d'une relation : texte libre → dates de début et de fin.

Le champ « period » de curation/relations.json reste du texte libre, tel qu'on l'écrit
(« depuis déc. 2023 », « 2021–2025 », « jusqu'en 2023 », « mars 2026 »…).
parse_period() en tire deux dates partielles, AAAA ou AAAA-MM :

    start : début connu (ou None)
    end   : fin connue (ou None)
    ongoing : True si la relation est présentée comme toujours en cours (« depuis »)

Une date seule (« 2024 », « mars 2026 ») signifie « constaté à cette date » :
start = end = cette date. Les champs « start » et « end » écrits à la main dans
curation/relations.json priment sur ce qui est lu dans le texte.

    python scripts/relations_period.py   # teste le parseur sur les périodes de curation/relations.json
"""
from __future__ import annotations

import re

MONTHS = {
    "janv": 1, "jan": 1, "janvier": 1, "january": 1,
    "févr": 2, "fevr": 2, "fév": 2, "fev": 2, "février": 2, "fevrier": 2, "feb": 2, "february": 2,
    "mars": 3, "mar": 3, "march": 3,
    "avr": 4, "avril": 4, "apr": 4, "april": 4,
    "mai": 5, "may": 5,
    "juin": 6, "jun": 6, "june": 6,
    "juil": 7, "juillet": 7, "jul": 7, "july": 7,
    "août": 8, "aout": 8, "aug": 8, "august": 8,
    "sept": 9, "sep": 9, "septembre": 9, "september": 9,
    "oct": 10, "octobre": 10, "october": 10,
    "nov": 11, "novembre": 11, "november": 11,
    "déc": 12, "dec": 12, "décembre": 12, "decembre": 12, "december": 12,
}
_MONTH_RX = "|".join(sorted(map(re.escape, MONTHS), key=len, reverse=True))
DATE_RX = re.compile(rf"(?:\b(?P<m>{_MONTH_RX})\.?\s+)?(?P<y>(?:19|20)\d\d)\b", re.I)
PARTIAL_RX = re.compile(r"^(19|20)\d\d(-(0[1-9]|1[0-2]))?$")

SINCE = re.compile(r"\b(depuis|since|à partir de|a partir de|dès|from|après|apres|after)\b", re.I)
UNTIL = re.compile(r"\b(jusqu'?(?:en|à|a|au)?|until|till|avant|before)\b", re.I)


def _dates(text: str) -> list[str]:
    out = []
    for m in DATE_RX.finditer(text):
        y = m.group("y")
        mon = MONTHS.get((m.group("m") or "").lower())
        out.append(f"{y}-{mon:02d}" if mon else y)
    return out


def parse_period(text: str | None) -> dict:
    """Retourne {"start", "end", "ongoing"} ; start/end valent None si inconnus."""
    res = {"start": None, "end": None, "ongoing": False}
    t = (text or "").strip()
    if not t:
        return res
    dates = _dates(t)
    if not dates:
        return res
    first = t[: DATE_RX.search(t).start()]
    if len(dates) >= 2:
        res["start"], res["end"] = dates[0], dates[-1]
        if UNTIL.search(first) and not SINCE.search(first):  # « jusqu'en 2023, puis 2024 » : rare
            res["start"] = None
        return res
    d = dates[0]
    if SINCE.search(first):
        res["start"], res["ongoing"] = d, bool(re.search(r"\b(depuis|since)\b", first, re.I))
    elif UNTIL.search(first):
        res["end"] = d
    else:
        res["start"] = res["end"] = d
    return res


def relation_dates(rel: dict) -> dict:
    """Période structurée d'une relation : champs start/end manuels, sinon lus dans period."""
    res = parse_period(rel.get("period"))
    for k in ("start", "end"):
        v = rel.get(k)
        if v:
            res[k] = str(v)
    if rel.get("end"):
        res["ongoing"] = False
    return res


def covers_year(dates: dict, year: int) -> bool:
    """La relation est-elle attestée l'année donnée ? (sans date : non)"""
    s, e = dates.get("start"), dates.get("end")
    if not s and not e:
        return False
    lo = int(s[:4]) if s else -10**9
    hi = int(e[:4]) if e else (10**9 if dates.get("ongoing") or s else lo)
    return lo <= year <= hi


def is_partial_date(v) -> bool:
    return isinstance(v, str) and bool(PARTIAL_RX.match(v))


if __name__ == "__main__":
    import json
    from collections import Counter
    rels = json.load(open("curation/relations.json", encoding="utf-8"))["relations"]
    seen = Counter(r.get("period", "") for r in rels if r.get("period"))
    unread = []
    for p, n in seen.most_common():
        d = parse_period(p)
        mark = "  " if (d["start"] or d["end"]) else "??"
        if mark == "??":
            unread.append(p)
        print(f"{mark} {p!r:32} → début {d['start']}, fin {d['end']}{' (en cours)' if d['ongoing'] else ''}  ×{n}")
    print(f"\n{len(unread)} période(s) sans date lisible : {unread}")
