"""Fiches d'identité des entités (data/profiles.json), à partir de Wikidata.

Pour chaque entité reliée à une fiche Wikidata confirmée à la main (data/external.json),
récupère les éléments d'identité publics :
  personne : nom d'origine (cyrillique…), naissance (date, lieu), décès, nationalité,
             professions, fonctions occupées (avec dates), organisations ;
  organisation : nature, création, dissolution, siège, pays, site web, logo (Wikimedia
             Commons), fondateurs, dirigeants, maison mère.
Seules les personnes publiques ont une fiche Wikidata : aucune donnée n'est ajoutée pour les
autres. Les photos de personnes ne sont pas reprises (risque d'erreur d'identité).

Cache : cache/profiles_wd.json (fiches relues tous les 30 jours). 1 requête par seconde.

    python scripts/build_profiles.py [--refresh-days 30]
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import quote

import requests

API = "https://www.wikidata.org/w/api.php"
UA = "MAPAEOW/1.0 (https://github.com/Zufferdi/MAPAEOW; fiches d'identité)"
OUT = Path("data/profiles.json")
CACHE = Path("cache/profiles_wd.json")

PERSON_PROPS = {"P19": "birth_place", "P20": "death_place", "P27": "citizenship", "P106": "occupation",
                "P39": "positions", "P108": "employer", "P463": "member_of", "P102": "party"}
ORG_PROPS = {"P31": "nature", "P159": "hq", "P17": "country", "P112": "founders", "P488": "leaders",
             "P169": "leaders", "P1037": "leaders", "P749": "parent"}


def load(p, default):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except (FileNotFoundError, ValueError):
        return default


class WD:
    def __init__(self):
        self.s = requests.Session()
        self.s.headers["User-Agent"] = UA

    def get(self, **params):
        time.sleep(1.0)
        r = self.s.get(API, params={**params, "format": "json"}, timeout=60)
        r.raise_for_status()
        return r.json()

    def entities(self, ids, props, languages="fr|en|ru"):
        out = {}
        for i in range(0, len(ids), 50):
            data = self.get(action="wbgetentities", ids="|".join(ids[i:i + 50]), props=props, languages=languages)
            out.update(data.get("entities") or {})
        return out


def val(c):
    return ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value")


def wtime(v):
    if not isinstance(v, dict) or not v.get("time"):
        return ""
    t, p = v["time"].lstrip("+"), v.get("precision", 9)
    return t[:10] if p >= 11 else t[:7] if p == 10 else t[:4]


def qual_time(c, prop):
    for q in (c.get("qualifiers") or {}).get(prop, []):
        t = wtime((q.get("datavalue") or {}).get("value"))
        if t:
            return t
    return ""


def raw_profile(e):
    """Faits bruts d'une fiche Wikidata (identifiants Q à traduire ensuite)."""
    cl = e.get("claims") or {}
    labels = {l: v["value"] for l, v in (e.get("labels") or {}).items()}
    desc = {l: v["value"] for l, v in (e.get("descriptions") or {}).items()}
    human = any((val(c) or {}).get("id") == "Q5" for c in cl.get("P31", []))
    f = {"kind": "PERSON" if human else "ORG", "label": labels, "descr": {"fr": desc.get("fr", ""), "en": desc.get("en", "")}}
    ru = labels.get("ru", "")
    if ru and any("Ѐ" <= ch <= "ӿ" for ch in ru):
        f["native"] = ru
    one = lambda p: next((wtime(val(c)) for c in cl.get(p, []) if val(c)), "")
    if human:
        f["born"], f["died"] = one("P569"), one("P570")
        props = PERSON_PROPS
    else:
        f["inception"], f["dissolved"] = one("P571"), one("P576")
        site = next((val(c) for c in cl.get("P856", []) if isinstance(val(c), str)), "")
        if site:
            f["website"] = site
        logo = next((val(c) for c in cl.get("P154", []) if isinstance(val(c), str)), "")
        if logo:
            f["logo"] = f"https://commons.wikimedia.org/wiki/Special:FilePath/{quote(logo.replace(' ', '_'))}?width=240"
            f["logo_page"] = f"https://commons.wikimedia.org/wiki/File:{quote(logo.replace(' ', '_'))}"
        props = ORG_PROPS
    refs = {}
    for p, field in props.items():
        for c in cl.get(p, []):
            v = val(c)
            if not isinstance(v, dict) or not v.get("id"):
                continue
            item = {"id": v["id"]}
            if p == "P39":
                item["start"], item["end"] = qual_time(c, "P580"), qual_time(c, "P582")
            refs.setdefault(field, []).append(item)
    f["refs"] = refs
    return f


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh-days", type=int, default=30)
    args = ap.parse_args()
    ext = load("data/external.json", {}).get("entities", {})
    qmap = {}
    for k, v in ext.items():
        w = v.get("wikidata") or {}
        if w.get("status") == "confirmed" and w.get("matches"):
            qmap[k] = w["matches"][0]["id"]
    cache = load(CACHE, {"items": {}, "labels": {}})
    items, labels = cache.setdefault("items", {}), cache.setdefault("labels", {})
    limit = (date.today() - timedelta(days=args.refresh_days)).isoformat()
    todo = sorted({q for q in qmap.values() if (items.get(q) or {}).get("checked", "") < limit})
    wd = WD()
    try:
        if todo:
            for qid, e in wd.entities(todo, "labels|descriptions|claims").items():
                if "missing" in e:
                    continue
                items[qid] = {"checked": date.today().isoformat(), **raw_profile(e)}
        need = sorted({r["id"] for it in items.values() for lst in (it.get("refs") or {}).values() for r in lst}
                      - set(labels))
        if need:
            for qid, e in wd.entities(need, "labels", "fr|en").items():
                lb = e.get("labels") or {}
                labels[qid] = {"fr": (lb.get("fr") or lb.get("en") or {}).get("value", ""),
                               "en": (lb.get("en") or lb.get("fr") or {}).get("value", "")}
    except requests.RequestException as err:
        print(f"⚠ Wikidata indisponible ({err}) : fiches construites avec le cache")
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), "utf-8")

    def tr(ref):
        lb = labels.get(ref["id"]) or {}
        if not (lb.get("fr") or lb.get("en")):
            return None
        out = {"fr": lb.get("fr") or lb.get("en"), "en": lb.get("en") or lb.get("fr"), "id": ref["id"]}
        if ref.get("start") or ref.get("end"):
            out["start"], out["end"] = ref.get("start", ""), ref.get("end", "")
        return out

    profiles = {}
    for k, q in qmap.items():
        it = items.get(q)
        if not it:
            continue
        p = {kk: vv for kk, vv in it.items() if kk not in ("refs", "checked", "label") and vv}
        for field, lst in (it.get("refs") or {}).items():
            seen, vals = set(), []
            for r in lst:
                t = tr(r)
                if t and (t["fr"], t.get("start", "")) not in seen:
                    seen.add((t["fr"], t.get("start", "")))
                    vals.append(t)
            if field in ("birth_place", "death_place", "hq"):
                if vals:
                    p[field] = vals[0]
            elif vals:
                p[field] = vals[:8]
        # Fonctions : les plus récentes d'abord
        if p.get("positions"):
            p["positions"].sort(key=lambda r: r.get("start", ""), reverse=True)
        p["wikidata"] = q
        profiles[k] = p
    OUT.write_text(json.dumps({"_meta": {"generated": date.today().isoformat(), "source": "Wikidata (CC0)",
                                         "count": len(profiles)}, "profiles": profiles},
                              ensure_ascii=False, indent=1), "utf-8")
    print(f"✓ {OUT} : {len(profiles)} fiches ({len(todo)} relues sur Wikidata)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
