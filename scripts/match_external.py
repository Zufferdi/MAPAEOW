#!/usr/bin/env python3
"""
Croisement des entités de l'index avec trois bases publiques.
=============================================================

  - Wikidata (CC0) : identifiant, description, date de naissance, pages Wikipédia.
  - War & Sanctions, base du renseignement militaire ukrainien (GUR), via OpenSanctions
    (jeu « ua_war_sanctions », CC BY-NC 4.0). Recense des personnes et sociétés qui soutiennent
    la guerre, sanctionnées ou non par les pays occidentaux.
  - ICIJ Offshore Leaks (Panama, Paradise, Pandora Papers…, ODbL / CC BY-SA, citer l'ICIJ) :
    sociétés offshore, dirigeants et actionnaires.

Même prudence que pour les sanctions : une correspondance de NOM n'est jamais une preuve
d'identité. Deux niveaux par entité et par base :

  - "confirmed" : validé dans curation/external_curation.json → affiché dans l'index ;
  - "candidate" : trouvé automatiquement, à vérifier → revue/external_review.md, jamais affiché.

Seule confirmation automatique : quand l'identifiant trouvé est celui d'une sanction déjà
confirmée à la main pour la même entité (curation/sanctions_curation.json). OpenSanctions
utilise souvent l'identifiant Wikidata (Q…) comme identifiant de fiche ; c'est alors la
même personne, déjà vérifiée.

Fichiers :
  entrée  : data/entities.json, curation/entities_curation.json, curation/sanctions_curation.json,
            curation/external_curation.json
  sortie  : data/external.json (lu par l'index), revue/external_review.md
  cache   : cache/wikidata.json (commité, pour ne pas réinterroger Wikidata à chaque run),
            cache/ua_war_sanctions.csv et cache/offshoreleaks.zip (téléchargés, non commités)

Usage :
    python scripts/match_external.py                    # les trois bases
    python scripts/match_external.py --only wikidata    # une seule (wikidata, war, offshore)
    python scripts/match_external.py --apply-only       # sans téléchargement : réapplique la
                                                        # curation aux correspondances connues
    python scripts/match_external.py --entity wagner    # debug

Validation (curation/external_curation.json) :
    { "evgeny prigozhin": { "wikidata": { "confirm": ["Q20850503"], "reject": [] },
                            "offshore": { "confirm": [], "reject": ["12345678"] } } }
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import re
import sys
import time
import zipfile
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from match_sanctions import norm_tokens, score_person, score_org, local_names, split_multi  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ENTITIES_FILE = ROOT / "data/entities.json"
ENTITY_CURATION_FILE = ROOT / "curation/entities_curation.json"
SANCTIONS_CURATION_FILE = ROOT / "curation/sanctions_curation.json"
CURATION_FILE = ROOT / "curation/external_curation.json"
OUTPUT_FILE = ROOT / "data/external.json"
REVIEW_FILE = ROOT / "revue/external_review.md"
WIKIDATA_CACHE = ROOT / "cache/wikidata.json"
WAR_CSV = ROOT / "cache/ua_war_sanctions.csv"
OFFSHORE_ZIP = ROOT / "cache/offshoreleaks.zip"

WAR_URL = "https://data.opensanctions.org/datasets/latest/ua_war_sanctions/targets.simple.csv"
OFFSHORE_URL = "https://offshoreleaks-data.icij.org/offshoreleaks/csv/full-oldb.LATEST.zip"
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
UA = "MAPAEOW/1.0 (https://github.com/Zufferdi/MAPAEOW; carte des enquêtes All Eyes On Wagner)"

SOURCES = {
    "wikidata": {"label": "Wikidata", "license": "CC0"},
    "war": {"label": "War & Sanctions (GUR, Ukraine) via OpenSanctions", "license": "CC BY-NC 4.0"},
    "offshore": {"label": "ICIJ Offshore Leaks", "license": "ODbL / CC BY-SA — citer l'ICIJ"},
}
THRESHOLD = 90.0
MAX_CANDIDATES = 5

# Wikidata : « nature de l'élément » à écarter (pages d'homonymie, prénoms, noms de famille…)
WD_SKIP_P31 = {"Q4167410", "Q101352", "Q202444", "Q12308941", "Q11879590", "Q3409032",
               "Q13406463", "Q17362920", "Q21286738"}
WD_HUMAN = "Q5"


# ─── Outils ──────────────────────────────────────────────────────────────────

def load_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"↓ {url}")
    tmp = dest.with_suffix(dest.suffix + ".part")
    with requests.get(url, stream=True, timeout=300, headers={"User-Agent": UA}) as r:
        r.raise_for_status()
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
    tmp.replace(dest)
    print(f"  {dest.stat().st_size / 1e6:.1f} Mo")


def scorer_for(kind):
    return score_person if kind == "PERSON" else score_org


def best_score(kind, locals_, names) -> float:
    sc = scorer_for(kind)
    best = 0.0
    for n in names:
        toks = norm_tokens(n or "", kind)
        if not toks:
            continue
        for loc in locals_:
            best = max(best, sc(loc, toks))
    return round(best, 1)


def bkey(token: str) -> str:
    """Clé de blocage : les 5 premières lettres, pour que « petrovsky » et « petrovskiy »,
    « prigozhin » et « prigojine » tombent dans le même paquet (le score tranche ensuite)."""
    return token[:5]


def blocking_tokens(locals_, kind) -> set[str]:
    out = set()
    for loc in locals_:
        keys = [t for t in loc if len(t) >= 3]
        if kind == "PERSON":
            keys = keys[-1:]          # nom de famille
        out |= {bkey(t) for t in keys}
    return out


def row_keys(names, kind) -> set[str]:
    toks = set()
    for n in names:
        toks |= {bkey(t) for t in norm_tokens(n or "", kind) if len(t) >= 3}
    return toks


# ─── Wikidata ────────────────────────────────────────────────────────────────

class Wikidata:
    def __init__(self, session: requests.Session, cache: dict, max_new: int, refresh_days: int):
        self.s = session
        self.cache = cache
        self.max_new = max_new
        self.refresh = timedelta(days=refresh_days)
        self.fetched = 0

    def _get(self, params: dict) -> dict:
        time.sleep(1.0)                      # 1 requête par seconde : règles de Wikimedia
        r = self.s.get(WIKIDATA_API, params={**params, "format": "json"}, timeout=30)
        r.raise_for_status()
        return r.json()

    def lookup(self, ent: dict, locals_: list) -> list[dict] | None:
        """Candidats Wikidata pour une entité (avec cache). None = pas encore interrogé."""
        key = ent["key"]
        c = self.cache.get(key)
        if c and date.fromisoformat(c["checked"]) + self.refresh > date.today():
            return c["items"]
        if self.fetched >= self.max_new:
            return c["items"] if c else None
        self.fetched += 1
        ids = []
        # Nom français en français, nom anglais en anglais : deux recherches par entité
        searches = list(dict.fromkeys([(ent.get("name"), "fr"), (ent.get("name_en") or ent.get("name"), "en")]))
        for term, lang in searches:
            if term:
                data = self._get({"action": "wbsearchentities", "search": term, "language": lang,
                                  "uselang": lang, "type": "item", "limit": 7})
                for hit in data.get("search", []):
                    if hit["id"] not in ids:
                        ids.append(hit["id"])
        items = []
        if ids:
            data = self._get({"action": "wbgetentities", "ids": "|".join(ids[:20]),
                              "props": "labels|aliases|descriptions|claims|sitelinks",
                              "languages": "fr|en|ru", "sitefilter": "frwiki|enwiki"})
            for qid, e in (data.get("entities") or {}).items():
                items.append(self._summary(qid, e))
        self.cache[key] = {"checked": date.today().isoformat(), "items": items}
        return items

    @staticmethod
    def _summary(qid: str, e: dict) -> dict:
        claims = e.get("claims") or {}

        def ids(prop):
            out = []
            for c in claims.get(prop, []):
                v = ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value")
                if isinstance(v, dict) and v.get("id"):
                    out.append(v["id"])
            return out

        def first_time(prop):
            for c in claims.get(prop, []):
                v = ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value")
                if isinstance(v, dict) and v.get("time"):
                    t = v["time"].lstrip("+")
                    return t[:10] if v.get("precision", 9) >= 11 else t[:4]
            return ""

        labels = {l: v["value"] for l, v in (e.get("labels") or {}).items()}
        aliases = [a["value"] for l in (e.get("aliases") or {}).values() for a in l]
        desc = {l: v["value"] for l, v in (e.get("descriptions") or {}).items()}
        sl = e.get("sitelinks") or {}
        return {
            "id": qid,
            "label": labels.get("fr") or labels.get("en") or labels.get("ru") or qid,
            "names": list(dict.fromkeys(list(labels.values()) + aliases)),
            "description": desc.get("fr") or desc.get("en") or "",
            "description_en": desc.get("en") or "",
            "p31": ids("P31"),
            "birth": first_time("P569"),
            "inception": first_time("P571"),
            "citizenship": ids("P27"),
            "wiki_fr": f"https://fr.wikipedia.org/wiki/{sl['frwiki']['title'].replace(' ', '_')}" if "frwiki" in sl else "",
            "wiki_en": f"https://en.wikipedia.org/wiki/{sl['enwiki']['title'].replace(' ', '_')}" if "enwiki" in sl else "",
            "url": f"https://www.wikidata.org/wiki/{qid}",
        }


def wikidata_matches(ent, locals_, items) -> list[dict]:
    kind = ent["type"]
    out = []
    for it in items or []:
        p31 = set(it.get("p31") or [])
        if p31 & WD_SKIP_P31:
            continue
        if kind == "PERSON" and WD_HUMAN not in p31:
            continue
        if kind == "ORG" and WD_HUMAN in p31:
            continue
        s = best_score(kind, locals_, it.get("names") or [it.get("label")])
        if s >= THRESHOLD:
            out.append({**{k: it.get(k) for k in ("id", "label", "description", "description_en", "birth",
                                                   "inception", "wiki_fr", "wiki_en", "url")}, "score": s})
    out.sort(key=lambda m: -m["score"])
    return out


# ─── War & Sanctions (via OpenSanctions) ─────────────────────────────────────

SCHEMAS = {"PERSON": {"Person"}, "ORG": {"Organization", "Company", "LegalEntity", "PublicBody"}}


def load_war(path: Path, wanted: dict[str, set]):
    """Ne garde que les fiches qui partagent un token de blocage avec nos entités."""
    csv.field_size_limit(sys.maxsize)
    rows = {"PERSON": [], "ORG": []}
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            kind = next((k for k, s in SCHEMAS.items() if row.get("schema") in s), None)
            if not kind:
                continue
            names = [row.get("name", "")] + split_multi(row.get("aliases"))
            if not row_keys(names, kind) & wanted[kind]:
                continue
            rows[kind].append({
                "id": row.get("id", ""),
                "name": row.get("name", ""),
                "names": names,
                "birth_date": row.get("birth_date", "") or "",
                "countries": split_multi(row.get("countries")),
                "notes": split_multi(row.get("sanctions"))[:3],
                "url": f"https://www.opensanctions.org/entities/{row.get('id', '')}/",
            })
    return rows


# ─── ICIJ Offshore Leaks ─────────────────────────────────────────────────────

OFFSHORE_FILES = {"entities": "ORG", "officers": None, "intermediaries": None}


def load_offshore(path: Path, wanted: dict[str, set]):
    """Lit les nœuds de l'archive ICIJ sans tout charger : seuls les noms qui partagent un
    token de blocage avec nos entités sont gardés. Les « officers » peuvent être des personnes
    ou des sociétés : ils sont comparés aux deux types."""
    csv.field_size_limit(sys.maxsize)
    rows = {"PERSON": [], "ORG": []}
    with zipfile.ZipFile(path) as z:
        for info in z.infolist():
            base = info.filename.rsplit("/", 1)[-1].lower()
            m = re.match(r"nodes-(entities|officers|intermediaries)\.csv$", base)
            if not m:
                continue
            kind_fixed = OFFSHORE_FILES[m.group(1)]
            with z.open(info) as raw:
                for row in csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8", errors="replace")):
                    name = (row.get("name") or "").strip()
                    if not name:
                        continue
                    for kind in ([kind_fixed] if kind_fixed else ["PERSON", "ORG"]):
                        if not row_keys([name], kind) & wanted[kind]:
                            continue
                        nid = (row.get("node_id") or "").strip()
                        rows[kind].append({
                            "id": nid,
                            "name": name,
                            "names": [name, row.get("original_name") or "", row.get("former_name") or ""],
                            "role": m.group(1),
                            "leak": (row.get("sourceID") or "").strip(),
                            "countries": [c for c in (row.get("countries") or "").split(";") if c],
                            "jurisdiction": (row.get("jurisdiction_description") or "").strip(),
                            "incorporation": (row.get("incorporation_date") or "").strip(),
                            "url": f"https://offshoreleaks.icij.org/nodes/{nid}",
                        })
    return rows


def index_rows(rows):
    idx = {"PERSON": defaultdict(list), "ORG": defaultdict(list)}
    for kind, lst in rows.items():
        for r in lst:
            for t in row_keys(r["names"], kind):
                idx[kind][t].append(r)
    return idx


def table_matches(ent, locals_, idx, skip_single_token_orgs=False) -> list[dict]:
    kind = ent["type"]
    if kind not in idx:
        return []
    if skip_single_token_orgs and kind == "ORG":
        # « Mercury », « Redut » : un seul mot, trop d'homonymes parmi 800 000 sociétés offshore
        locals_ = [l for l in locals_ if len(l) >= 2]
        if not locals_:
            return []
    seen, out = set(), []
    for t in blocking_tokens(locals_, kind):
        for r in idx[kind].get(t, []):
            if r["id"] in seen:
                continue
            seen.add(r["id"])
            names = r["names"]
            if skip_single_token_orgs and kind == "ORG":
                names = [n for n in names if len(norm_tokens(n or "", kind)) >= 2]
            s = best_score(kind, locals_, names)
            if s >= THRESHOLD:
                m = {**{k: v for k, v in r.items() if k != "names"}, "score": s}
                # Nom affiché : la variante la plus proche de notre entité (la fiche
                # « SBERBANK INDIA » a pour variante « Sberbank », que l'on montre plutôt)
                best = max(names, key=lambda n: (best_score(kind, locals_, [n]), -len(n or "")), default="")
                if best and best != m.get("name") and best_score(kind, locals_, [best]) > best_score(kind, locals_, [m.get("name", "")]):
                    m["name_main"] = m.get("name", "")
                    m["name"] = best
                out.append(m)
    out.sort(key=lambda m: -m["score"])
    return out


# ─── Assemblage ──────────────────────────────────────────────────────────────

def decide(matches: list[dict], cur: dict, auto_ids: set, prev_confirmed: list[dict]):
    confirm = set(cur.get("confirm") or []) | auto_ids
    reject = set(cur.get("reject") or [])
    by_id = {m["id"]: m for m in matches}
    # Une fiche confirmée reste affichée même si la recherche ne la retrouve plus
    for m in prev_confirmed or []:
        by_id.setdefault(m["id"], m)
    confirmed = [by_id[i] for i in confirm if i in by_id]
    candidates = [m for m in matches if m["id"] not in confirm and m["id"] not in reject]
    return confirmed, candidates[:MAX_CANDIDATES]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("--only", choices=["wikidata", "war", "offshore"], action="append")
    ap.add_argument("--apply-only", action="store_true", help="sans téléchargement ni requête")
    ap.add_argument("--no-download", action="store_true", help="réutilise les fichiers en cache")
    ap.add_argument("--wikidata-max", type=int, default=200, help="entités interrogées par run")
    ap.add_argument("--wikidata-refresh-days", type=int, default=120)
    ap.add_argument("--entity", help="debug : sous-chaîne d'une clé d'entité")
    args = ap.parse_args()
    only = set(args.only or ["wikidata", "war", "offshore"])

    entities = load_json(ENTITIES_FILE, {"entities": []})["entities"]
    ent_cur = load_json(ENTITY_CURATION_FILE, {})
    sanc_cur = load_json(SANCTIONS_CURATION_FILE, {})
    cur = load_json(CURATION_FILE, {})
    prev = load_json(OUTPUT_FILE, {"_meta": {}, "entities": {}})
    prev_ents = prev.get("entities", {})
    if args.entity:
        entities = [e for e in entities if args.entity.lower() in e["key"]]
    entities = [e for e in entities if e.get("type") in SCHEMAS]

    locals_by_key = {e["key"]: local_names(e, ent_cur) for e in entities}
    wanted = {"PERSON": set(), "ORG": set()}
    for e in entities:
        wanted[e["type"]] |= blocking_tokens(locals_by_key[e["key"]], e["type"])

    # Résultats bruts par base (None : base non relue ce run → on garde les correspondances connues)
    raw = {src: None for src in SOURCES}
    meta_sources = dict(prev.get("_meta", {}).get("sources") or {})

    if not args.apply_only and "wikidata" in only:
        try:
            s = requests.Session()
            s.headers["User-Agent"] = UA
            cache = load_json(WIKIDATA_CACHE, {})
            wd = Wikidata(s, cache, args.wikidata_max, args.wikidata_refresh_days)
            raw["wikidata"] = {}
            for e in entities:
                items = wd.lookup(e, locals_by_key[e["key"]])
                if items is not None:
                    raw["wikidata"][e["key"]] = wikidata_matches(e, locals_by_key[e["key"]], items)
            if not args.entity:
                WIKIDATA_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
            meta_sources["wikidata"] = {**SOURCES["wikidata"], "checked": date.today().isoformat(),
                                        "queried_this_run": wd.fetched}
            print(f"✓ Wikidata : {wd.fetched} entités interrogées, {len(raw['wikidata'])} en cache")
        except requests.RequestException as ex:
            print(f"⚠ Wikidata indisponible ({ex}) : correspondances précédentes conservées")
            raw["wikidata"] = None

    if not args.apply_only and "war" in only:
        try:
            if not args.no_download:
                download(WAR_URL, WAR_CSV)
            rows = load_war(WAR_CSV, wanted)
            idx = index_rows(rows)
            raw["war"] = {e["key"]: table_matches(e, locals_by_key[e["key"]], idx) for e in entities}
            meta_sources["war"] = {**SOURCES["war"], "checked": date.today().isoformat(), "source": WAR_URL}
            print(f"✓ War & Sanctions : {sum(len(v) for v in rows.values())} fiches proches retenues")
        except (requests.RequestException, OSError) as ex:
            print(f"⚠ War & Sanctions indisponible ({ex}) : correspondances précédentes conservées")

    if not args.apply_only and "offshore" in only:
        try:
            if not args.no_download:
                download(OFFSHORE_URL, OFFSHORE_ZIP)
            rows = load_offshore(OFFSHORE_ZIP, wanted)
            idx = index_rows(rows)
            raw["offshore"] = {e["key"]: table_matches(e, locals_by_key[e["key"]], idx, True) for e in entities}
            meta_sources["offshore"] = {**SOURCES["offshore"], "checked": date.today().isoformat(),
                                        "source": OFFSHORE_URL}
            print(f"✓ Offshore Leaks : {sum(len(v) for v in rows.values())} nœuds proches retenus")
        except (requests.RequestException, OSError, zipfile.BadZipFile) as ex:
            print(f"⚠ Offshore Leaks indisponible ({ex}) : correspondances précédentes conservées")

    out, review = {}, []
    stats = {src: {"confirmed": 0, "candidate": 0} for src in SOURCES}
    for e in entities:
        key = e["key"]
        pe = prev_ents.get(key) or {}
        # Ids de sanctions confirmés à la main : valent confirmation automatique
        sanction_ids = set((sanc_cur.get(key) or {}).get("confirm") or [])
        res = {}
        for src in SOURCES:
            p = pe.get(src) or {}
            matches = raw[src][key] if raw[src] is not None and key in raw[src] else \
                (p.get("matches") or []) + (p.get("candidates") or [])
            auto = {m["id"] for m in matches if m["id"] in sanction_ids} if src in ("wikidata", "war") else set()
            confirmed, candidates = decide(matches, (cur.get(key) or {}).get(src) or {}, auto, p.get("matches"))
            if confirmed or candidates:
                res[src] = {"status": "confirmed" if confirmed else "candidate",
                            "matches": confirmed, "candidates": candidates}
                stats[src]["confirmed" if confirmed else "candidate"] += 1
                if candidates:
                    review.append((e, src, candidates))
        if res:
            out[key] = res
        if args.entity:
            print(json.dumps({key: res}, ensure_ascii=False, indent=1))
    if args.entity:
        return 0

    payload = {
        "_meta": {
            "generated": date.today().isoformat(),
            "sources": meta_sources,
            "stats": stats,
            "_doc": "Par entité et par base : matches = fiches confirmées (affichées dans l'index) ; "
                    "candidates = correspondances de nom NON vérifiées (jamais affichées). "
                    "Validation : curation/external_curation.json.",
        },
        "entities": out,
    }
    OUTPUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    write_review(review)
    for src, st in stats.items():
        print(f"  {SOURCES[src]['label']} : {st['confirmed']} confirmées, {st['candidate']} à vérifier")
    return 0


def write_review(review) -> None:
    review.sort(key=lambda r: (r[1], -r[0].get("count", 0)))
    lines = [
        "# Revue des correspondances avec d'autres bases",
        "",
        "Généré par `scripts/match_external.py`. Correspondances de **nom** à vérifier avant tout affichage.",
        "Pour valider : `curation/external_curation.json`, clé de l'entité → base (`wikidata`, `war`, "
        "`offshore`) → `confirm` ou `reject` avec l'identifiant.",
        "",
        "Rappel ICIJ : figurer dans Offshore Leaks ne signifie pas une activité illégale ; beaucoup de "
        "personnes et de sociétés portent le même nom.",
        "",
    ]
    current = None
    for ent, src, cands in review:
        if src != current:
            current = src
            lines += [f"## {SOURCES[src]['label']}", ""]
        lines.append(f"### {ent['name']} (`{ent['key']}`, {ent['type']}, {ent.get('count', 0)} mentions)")
        for m in cands:
            bits = [f"`{m['id']}`", m.get("label") or m.get("name", ""), f"score {m['score']}"]
            for k in ("description", "birth", "birth_date", "leak", "jurisdiction", "role"):
                if m.get(k):
                    bits.append(str(m[k]))
            if m.get("countries"):
                bits.append(", ".join(m["countries"][:4]))
            if m.get("notes"):
                bits.append(" / ".join(m["notes"])[:200])
            lines.append(f"- {' · '.join(b for b in bits if b)} — {m.get('url', '')}")
        lines.append("")
    REVIEW_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
