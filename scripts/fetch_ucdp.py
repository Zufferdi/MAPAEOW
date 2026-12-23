"""Incidents armés UCDP (Uppsala) impliquant Wagner, l'Africa Corps ou des forces russes.

Interroge l'API UCDP (GED annuel + Candidate mensuel, plus récent) pour les pays où
l'écosystème Wagner opère, garde les événements dont un camp, la dyade ou le titre de la
source cite Wagner, l'Africa Corps ou des forces russes, et écrit data/ucdp.json (couche
« Incidents » de la carte, filtrée par la frise).

Ne publie que des données d'événement (date, lieu, camps, nombre de morts estimé, type de
violence) et le lien vers UCDP : pas de texte des sources.

Jeton gratuit à demander à UCDP, à mettre dans le secret UCDP_TOKEN du dépôt.

    UCDP_TOKEN=… python scripts/fetch_ucdp.py [--since 2017-01-01]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from datetime import date
from pathlib import Path

import requests

API = "https://ucdpapi.pcr.uu.se/api/gedevents/{version}"
OUT = Path("data/ucdp.json")
VERSIONS_CACHE = Path("cache/ucdp_versions.json")

# Pays (codes Gleditsch-Ward utilisés par UCDP) où opère l'écosystème Wagner / Africa Corps
COUNTRIES = {
    432: "Mali", 482: "République centrafricaine", 620: "Libye", 625: "Soudan",
    439: "Burkina Faso", 436: "Niger", 541: "Mozambique", 483: "Tchad", 435: "Mauritanie",
    652: "Syrie",
}
COUNTRY_EN = {432: "Mali", 482: "Central African Republic", 620: "Libya", 625: "Sudan",
              439: "Burkina Faso", 436: "Niger", 541: "Mozambique", 483: "Chad", 435: "Mauritania",
              652: "Syria"}

# Un camp, la dyade ou le titre de la source cite Wagner, l'Africa Corps ou des forces russes
ACTOR_RE = re.compile(r"wagner|africa corps|africa korps|russian (forces|troops|soldiers|mercenar|instructor|"
                      r"military|paramilitar|fighters|pmc)|russian-backed|mercenaires? russes?|"
                      r"\bPMC\b|private military", re.I)
VIOLENCE = {1: "state", 2: "nonstate", 3: "onesided"}


def get(session, version, params, token):
    time.sleep(1.0)
    r = session.get(API.format(version=version), params=params, timeout=60,
                    headers={"x-ucdp-access-token": token})
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()


def candidate_versions(today: date):
    """Versions mensuelles « Candidate » possibles, de la plus récente à la plus ancienne (AA.0.M)."""
    for yy in (today.year % 100, today.year % 100 - 1):
        for m in range(12, 0, -1):
            yield f"{yy}.0.{m}"


def find_versions(session, token):
    """Dernière version annuelle (GED) et dernière version mensuelle (Candidate) disponibles."""
    cached = {}
    try:
        cached = json.loads(VERSIONS_CACHE.read_text("utf-8"))
    except (FileNotFoundError, ValueError):
        pass
    today = date.today()
    ged = None
    for v in [f"{today.year % 100}.1", f"{today.year % 100 - 1}.1", cached.get("ged", "")]:
        if v and get(session, v, {"pagesize": 1}, token):
            ged = v
            break
    cand = None
    # Dernière version connue d'abord (évite de tout réessayer), puis les plus récentes
    order = list(candidate_versions(today))
    if cached.get("candidate") in order:
        i = order.index(cached["candidate"])
        order = order[:i + 1][::-1][:1] + order[:i] + order[i + 1:]
    for v in order:
        if get(session, v, {"pagesize": 1}, token):
            cand = v
            break
    VERSIONS_CACHE.parent.mkdir(exist_ok=True)
    VERSIONS_CACHE.write_text(json.dumps({"ged": ged, "candidate": cand}), "utf-8")
    return ged, cand


def fetch_all(session, version, token, country, since):
    out, page = [], 0
    while True:
        data = get(session, version, {"pagesize": 1000, "page": page, "Country": country, "StartDate": since}, token)
        if not data:
            break
        out += data.get("Result") or []
        if page + 1 >= (data.get("TotalPages") or 1):
            break
        page += 1
    return out


def keep(ev) -> bool:
    text = " ".join(str(ev.get(k) or "") for k in ("side_a", "side_b", "dyad_name", "source_headline"))
    return bool(ACTOR_RE.search(text))


def public(ev, version, kind):
    lat, lng = ev.get("latitude"), ev.get("longitude")
    return {
        "id": str(ev.get("id")),
        "date": (ev.get("date_start") or "")[:10],
        "date_end": (ev.get("date_end") or "")[:10],
        "lat": round(float(lat), 4) if lat is not None else None,
        "lng": round(float(lng), 4) if lng is not None else None,
        "where": ev.get("where_coordinates") or ev.get("adm_2") or ev.get("adm_1") or "",
        "precision": ev.get("where_prec"),           # 1 = lieu exact … 7 = pays
        "country_id": ev.get("country_id"),
        "type": VIOLENCE.get(ev.get("type_of_violence"), ""),
        "side_a": ev.get("side_a") or "",
        "side_b": ev.get("side_b") or "",
        "deaths": ev.get("best") or 0,
        "deaths_civilians": ev.get("deaths_civilians") or 0,
        "source": kind,                               # « ged » (annuel, vérifié) ou « candidate » (mensuel)
        "version": version,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", default="2017-01-01", help="date de début (AAAA-MM-JJ)")
    args = ap.parse_args()
    token = os.environ.get("UCDP_TOKEN", "").strip()
    if not token:
        print("UCDP_TOKEN absent : couche Incidents non mise à jour")
        return 0
    s = requests.Session()
    s.headers["User-Agent"] = "MAPAEOW/1.0 (https://github.com/Zufferdi/MAPAEOW)"
    try:
        ged, cand = find_versions(s, token)
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else "?"
        print(f"⚠ UCDP a refusé la requête ({code}) : jeton invalide ?")
        return 0
    print(f"[ucdp] versions : GED {ged}, Candidate {cand}")
    events, seen = [], set()
    for cid in COUNTRIES:
        # Annuel (vérifié) d'abord, puis le mensuel pour la période qu'il ne couvre pas encore
        rows = [(e, ged, "ged") for e in (fetch_all(s, ged, token, cid, args.since) if ged else [])]
        last_ged = max((e.get("date_start", "")[:10] for e, _, _ in rows), default=args.since)
        if cand:
            rows += [(e, cand, "candidate") for e in fetch_all(s, cand, token, cid, last_ged)]
        n = 0
        for e, v, kind in rows:
            if not keep(e):
                continue
            p = public(e, v, kind)
            if p["lat"] is None or p["id"] in seen:
                continue
            seen.add(p["id"])
            events.append(p)
            n += 1
        print(f"  {COUNTRIES[cid]} : {len(rows)} événements, {n} retenus")
    events.sort(key=lambda x: x["date"])
    if not events and OUT.exists():
        print("⚠ aucun événement retenu : data/ucdp.json conservé tel quel")
        return 0
    doc = {
        "_meta": {
            "generated": date.today().isoformat(), "ged_version": ged, "candidate_version": cand,
            "since": args.since, "countries": {str(k): [COUNTRIES[k], COUNTRY_EN[k]] for k in COUNTRIES},
            "filter": "camp, dyade ou titre de source citant Wagner, l'Africa Corps ou des forces russes",
            "source": "UCDP Georeferenced Event Dataset (Sundberg & Melander 2013), Uppsala University",
        },
        "events": events,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=1), "utf-8")
    print(f"✓ {OUT} : {len(events)} événements")
    return 0


if __name__ == "__main__":
    sys.exit(main())
