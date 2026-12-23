#!/usr/bin/env python3
"""Registre russe des sociétés (EGRUL), via l'API d'OpenSanctions.

Le registre complet (29 Go) ne peut pas être téléchargé à chaque run : on interroge
l'API d'OpenSanctions (jeu « ru_egrul »), qui demande une clé. Sans la variable
d'environnement OPENSANCTIONS_API_KEY (secret GitHub du même nom), le script ne fait rien.

Deux étapes, comme pour les sanctions :
1. Pour chaque organisation de l'index, recherche de la fiche EGRUL correspondante →
   candidats dans revue/egrul_review.md ; validation dans curation/egrul_curation.json.
2. Pour chaque société confirmée : ses dirigeants et actionnaires selon le registre. On ne
   garde que ceux qui sont DÉJÀ dans l'index (jamais de particulier qui n'y figure pas) ;
   ils deviennent des relations proposées (« dirige », « actionnaire de ») dans
   revue/egrul_review.md, à reporter dans curation/relations.json après relecture.

Résultat : data/egrul.json (fiche du registre, numéro OGRN / INN, lien OpenSanctions,
dirigeants et actionnaires reconnus dans l'index). Données : OpenSanctions, CC BY-NC 4.0.

    OPENSANCTIONS_API_KEY=... python scripts/match_egrul.py
    python scripts/match_egrul.py --max 50     # entités interrogées par run (crédits)
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import date
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from match_sanctions import norm_tokens, score_org, score_person, local_names  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ENTITIES_FILE = ROOT / "data/entities.json"
ENTITY_CURATION_FILE = ROOT / "curation/entities_curation.json"
CURATION_FILE = ROOT / "curation/egrul_curation.json"
CACHE_FILE = ROOT / "cache/egrul.json"
OUTPUT_FILE = ROOT / "data/egrul.json"
REVIEW_FILE = ROOT / "revue/egrul_review.md"
API = "https://api.opensanctions.org"
DATASET = "ru_egrul"
THRESHOLD = 90.0


def load(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


class Client:
    def __init__(self, key: str):
        self.s = requests.Session()
        self.s.headers.update({"Authorization": f"ApiKey {key}", "User-Agent": "MAPAEOW/1.0"})

    scope = None   # « ru_egrul » si l'API l'accepte, sinon « default » limité à ce jeu de données

    def match(self, names: list[str]) -> list[dict]:
        q = {"queries": {"q": {"schema": "Company", "properties": {"name": names[:5], "country": ["ru"]}}}}
        tries = [self.scope] if self.scope else [(DATASET, {}), ("default", {"include_dataset": DATASET})]
        for ds, extra in tries:
            r = self.s.post(f"{API}/match/{ds}", json=q, params={"limit": 5, **extra}, timeout=60)
            if r.status_code == 404 and not self.scope:
                continue
            if not r.ok:
                # Message lisible dans le journal du relevé (clé refusée, quota épuisé…)
                print(f"⚠ OpenSanctions a répondu {r.status_code} : {r.text[:200]}")
            r.raise_for_status()
            self.scope = (ds, extra)
            break
        if not self.scope:
            print(f"⚠ OpenSanctions : jeu de données {DATASET} introuvable ({r.status_code})")
            r.raise_for_status()
        time.sleep(0.5)
        return ((r.json().get("responses") or {}).get("q") or {}).get("results") or []

    def entity(self, eid: str) -> dict:
        r = self.s.get(f"{API}/entities/{eid}", params={"nested": "true"}, timeout=60)
        r.raise_for_status()
        time.sleep(0.5)
        return r.json()


def first(props: dict, key: str) -> str:
    v = props.get(key) or []
    return v[0] if v and isinstance(v[0], str) else ""


def people_of(company: dict) -> list[dict]:
    """Dirigeants et actionnaires d'une fiche EGRUL (entité imbriquée de l'API)."""
    out = []
    props = company.get("properties") or {}
    for d in props.get("directorshipOrganization") or []:          # Directorship : director → organisation
        dp = d.get("properties") or {}
        for who in dp.get("director") or []:
            if isinstance(who, dict):
                out.append({"role": "dirige", "name": first(who.get("properties") or {}, "name"),
                            "schema": who.get("schema"), "start": first(dp, "startDate"), "end": first(dp, "endDate"),
                            "detail": first(dp, "role")})
    for o in props.get("ownershipAsset") or []:                     # Ownership : owner → asset (cette société)
        op = o.get("properties") or {}
        for who in op.get("owner") or []:
            if isinstance(who, dict):
                out.append({"role": "actionnaire_de", "name": first(who.get("properties") or {}, "name"),
                            "schema": who.get("schema"), "start": first(op, "startDate"), "end": first(op, "endDate"),
                            "detail": first(op, "percentage")})
    return [p for p in out if p["name"]]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--max", type=int, default=60, help="organisations interrogées par run")
    args = ap.parse_args()
    key = os.environ.get("OPENSANCTIONS_API_KEY", "").strip()
    if not key:
        print("[egrul] pas de clé OPENSANCTIONS_API_KEY : étape sautée")
        return 0

    ents = load(ENTITIES_FILE, {"entities": []})["entities"]
    ent_cur = load(ENTITY_CURATION_FILE, {})
    cur = load(CURATION_FILE, {})
    cache = load(CACHE_FILE, {})
    api = Client(key)

    # Index des noms de l'index, pour reconnaître dirigeants et actionnaires
    known = []
    for e in ents:
        for loc in local_names(e, ent_cur):
            known.append((e, loc))

    def in_index(name: str, schema: str):
        kind = "PERSON" if schema == "Person" else "ORG"
        toks = norm_tokens(name, kind)
        best = None
        for e, loc in known:
            if e["type"] != kind:
                continue
            s = (score_person if kind == "PERSON" else score_org)(loc, toks)
            if s >= THRESHOLD and (best is None or s > best[1]):
                best = (e, s)
        return best

    asked = 0
    out, review = {}, []
    for e in [x for x in ents if x["type"] == "ORG"]:
        k = e["key"]
        c = cur.get(k) or {}
        if k not in cache and asked < args.max:
            ec = ent_cur.get(k) if isinstance(ent_cur.get(k), dict) else {}
            names = list(dict.fromkeys([e["name"], e.get("name_en") or "", *(ec.get("aliases") or [])]))
            try:
                res = api.match([n for n in names if n])
            except requests.RequestException as ex:
                print(f"⚠ EGRUL indisponible ({ex}) : arrêt, la suite au prochain run")
                break
            asked += 1
            cache[k] = {"checked": date.today().isoformat(),
                        "results": [{"id": r["id"], "caption": r.get("caption"), "score": round(100 * (r.get("score") or 0), 1),
                                     "ogrn": first(r.get("properties") or {}, "ogrnCode"),
                                     "inn": first(r.get("properties") or {}, "innCode"),
                                     "address": first(r.get("properties") or {}, "address"),
                                     "status": first(r.get("properties") or {}, "status")}
                                    for r in res if (r.get("score") or 0) >= 0.7]}
        results = (cache.get(k) or {}).get("results") or []
        confirm, reject = set(c.get("confirm") or []), set(c.get("reject") or [])
        cands = [r for r in results if r["id"] not in confirm and r["id"] not in reject]
        if cands:
            review.append((e, cands))
        for eid in confirm:
            rec = cache.setdefault(f"entity:{eid}", {})
            if not rec.get("people"):
                try:
                    full = api.entity(eid)
                except requests.RequestException as ex:
                    print(f"⚠ {eid} : {ex}")
                    continue
                p = full.get("properties") or {}
                rec.update({"caption": full.get("caption"), "ogrn": first(p, "ogrnCode"), "inn": first(p, "innCode"),
                            "status": first(p, "status"), "people": people_of(full), "checked": date.today().isoformat()})
            linked = []
            for person in rec.get("people", []):
                hit = in_index(person["name"], person.get("schema") or "")
                if hit and hit[0]["key"] != k:
                    linked.append({**person, "key": hit[0]["key"], "index_name": hit[0]["name"]})
            out.setdefault(k, []).append({"id": eid, "caption": rec.get("caption"), "ogrn": rec.get("ogrn"),
                                          "inn": rec.get("inn"), "status": rec.get("status"),
                                          "url": f"https://www.opensanctions.org/entities/{eid}/",
                                          "linked": linked, "people_count": len(rec.get("people", []))})

    CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    OUTPUT_FILE.write_text(json.dumps({"_meta": {"generated": date.today().isoformat(), "source": f"OpenSanctions {DATASET}",
                                                 "license": "CC BY-NC 4.0", "queried_this_run": asked},
                                       "entities": out}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    lines = ["# Registre russe des sociétés (EGRUL) — à vérifier", "",
             "Fiches trouvées par le nom. Valider dans `curation/egrul_curation.json` (clé de l'entité → `confirm` / "
             "`reject` avec l'identifiant). Les dirigeants et actionnaires déjà présents dans l'index sont listés "
             "plus bas comme relations à reporter dans `curation/relations.json` après relecture.", "", "## Correspondances", ""]
    for e, cands in review:
        lines.append(f"### {e['name']} (`{e['key']}`)")
        for r in cands:
            lines.append(f"- `{r['id']}` {r.get('caption')} · score {r['score']} · OGRN {r.get('ogrn') or '—'} · "
                         f"{r.get('address') or ''} — https://www.opensanctions.org/entities/{r['id']}/")
        lines.append("")
    lines += ["## Relations proposées par le registre", ""]
    for k, recs in out.items():
        for rec in recs:
            for p in rec["linked"]:
                when = " → ".join(x for x in (p.get("start"), p.get("end")) if x)
                lines.append(f"- **{p['index_name']}** `{p['role']}` **{k}** ({rec['caption']}, OGRN {rec.get('ogrn') or '—'})"
                             f"{' · ' + when if when else ''}{' · ' + p['detail'] if p.get('detail') else ''} — {rec['url']}")
    REVIEW_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"✓ EGRUL : {asked} organisations interrogées, {len(review)} à vérifier, {len(out)} confirmées")
    return 0


if __name__ == "__main__":
    sys.exit(main())
