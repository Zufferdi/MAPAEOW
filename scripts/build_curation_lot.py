"""Correspondances à vérifier, en un clic sur corriger.html.

Rassemble ce qui attend une décision dans les croisements automatiques — correspondances
de sanctions (data/sanctions.json) et des autres bases : Wikidata, War & Sanctions, ICIJ
Offshore Leaks (data/external.json) — et en fait un lot « verifier-AAAA-MM-JJ » dans
curation/corrections.json. Sur la page : « Même entité » confirme l'identifiant, « Homonyme »
l'écarte pour de bon (il ne revient plus).

Une correspondance déjà proposée dans un lot (en attente ou tranchée) n'est pas reproposée.

    python scripts/build_curation_lot.py
"""
from __future__ import annotations

import json
import re
import sys
from datetime import date
from pathlib import Path

CORRECTIONS = Path("curation/corrections.json")
RELEVANT = re.compile(r"russ|soviet|sovi[ée]t|kremlin|moscou|moscow|afri|mali|centrafri|liby|soudan|sudan|niger|"
                      r"burkina|syri|madagas|milit|arm[ée]e|army|mercen|politi|minist|diplomat|ambassad|"
                      r"renseignement|intelligence|wagner|minier|mining|or\b|gold|diamant|m[ée]dia|journal", re.I)
SRC = {
    "wikidata": ("Wikidata", "curation/external_curation.json"),
    "war": ("War & Sanctions", "curation/external_curation.json"),
    "offshore": ("Offshore Leaks", "curation/external_curation.json"),
}


def load(p, default):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except (FileNotFoundError, ValueError):
        return default


def describe(src, m):
    """Ce qui aide à trancher : nom, description, dates, pays, base d'origine."""
    if src == "wikidata":
        bits = [m.get("label", ""), m.get("description") or m.get("description_en") or ""]
        if m.get("birth"):
            bits.append(f"né(e) en {m['birth'][:4]}")
        if m.get("inception"):
            bits.append(f"créé(e) en {m['inception'][:4]}")
        return " — ".join(b for b in bits if b)
    if src == "offshore":
        bits = [m.get("name", ""), m.get("role", ""), m.get("leak", ""), ", ".join(m.get("countries") or [])]
        return " — ".join(b for b in bits if b)
    if src == "war":
        note = (m.get("notes") or [""])[0]
        bits = [m.get("name", ""), ", ".join(m.get("countries") or []), m.get("birth_date", ""),
                (note[:220] + "…") if len(note) > 220 else note]
        return " — ".join(b for b in bits if b)
    # sanctions (OpenSanctions)
    bits = [m.get("name", ""), m.get("schema", ""), ", ".join(m.get("countries") or []),
            f"né(e) le {m['birth_date']}" if m.get("birth_date") else "",
            "listes : " + ", ".join(m.get("datasets") or [])]
    return " — ".join(b for b in bits if b)


def reconcile(cor) -> int:
    """Décisions déjà prises sur la page mais pas reportées dans la curation (page en cache,
    enregistrement interrompu) : on reporte les ajouts « Même entité » / « Homonyme ».
    Seules les opérations « add » (sans effet si déjà faites) sont rejouées."""
    files, fixed = {}, 0
    for lot in cor.get("lots", {}).values():
        for p in lot.get("proposals", []):
            ops = p.get("ops") if p.get("status") == "accepted" else p.get("ops_refuse") if p.get("status") == "refused" else None
            for op in ops or []:
                if "add" not in op:
                    continue
                doc = files.setdefault(op["file"], load(op["file"], {}))
                node = doc
                for k in op["path"][:-1]:
                    node = node.setdefault(k, {})
                lst = node.setdefault(op["path"][-1], [])
                if op["add"] not in lst:
                    lst.append(op["add"])
                    fixed += 1
    for path, doc in files.items():
        Path(path).write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return fixed


_EXT_CUR = None


def load_ext_cur():
    global _EXT_CUR
    if _EXT_CUR is None:
        _EXT_CUR = load("curation/external_curation.json", {})
    return _EXT_CUR


def main() -> int:
    today = date.today().isoformat()
    ents = {e["key"]: e for e in load("data/entities.json", {}).get("entities", [])}
    ext = load("data/external.json", {}).get("entities", {})
    sanc = load("data/sanctions.json", {}).get("entities", {})
    cor = load(CORRECTIONS, {"_doc": "", "lots": {}})
    known = {p["id"] for lot in cor.get("lots", {}).values() for p in lot.get("proposals", [])}
    n_fixed = reconcile(cor)
    if n_fixed:
        print(f"[curation] {n_fixed} décision(s) de la page reportée(s) dans la curation")

    props = []

    def add(pid, cat, key, label, src_label, m, accept_path, refuse_path, url, note=""):
        if pid in known:
            return
        e = ents.get(key, {})
        props.append({
            "id": pid, "cat": cat, "title": e.get("name", key),
            "before": e.get("notes", "") or "(pas de note)",
            "after": describe(label, m),
            "why": f"{src_label} : nom proche (score {round(m.get('score', 0))}). Même personne ou organisation ?"
                   + (f" {note}" if note else ""),
            "link": url, "labels": ["Même entité", "Homonyme"], "status": "proposed",
            "ops": [{"file": accept_path[0], "path": accept_path[1], "add": m.get("id") or m.get("os_id")}],
            "ops_refuse": [{"file": refuse_path[0], "path": refuse_path[1], "add": m.get("id") or m.get("os_id")}],
            "_rank": (-e.get("count", 0), -m.get("score", 0)),
        })

    # Sanctions (OpenSanctions)
    for key, v in sanc.items():
        if not isinstance(v, dict) or v.get("status") != "candidate":
            continue
        for m in v.get("matches", []):
            oid = m.get("os_id") or m.get("id")
            add(f"san-{key}-{oid}", "Sanctions", key, "sanctions", "OpenSanctions", {**m, "id": oid},
                ("curation/sanctions_curation.json", [key, "confirm"]),
                ("curation/sanctions_curation.json", [key, "reject"]),
                m.get("url") or f"https://www.opensanctions.org/entities/{oid}/")

    # Nature des fiches Wikidata (P31) : une personne ne correspond qu'à un humain (Q5),
    # une organisation jamais à un humain ; les autres candidats ne sont pas proposés
    p31 = {it["id"]: set(it.get("p31") or []) for c in load("cache/wikidata.json", {}).values()
           if isinstance(c, dict) for it in c.get("items", [])}

    # Natures qui ne sont jamais une organisation de nos enquêtes (œuvres, lieux, gènes, noms…)
    NOT_ORG = {"Q7187", "Q482994", "Q7889", "Q131436", "Q486972", "Q515", "Q1549591", "Q3957", "Q15284",
               "Q484170", "Q532", "Q47521", "Q4022", "Q41176", "Q215380", "Q11424", "Q7366", "Q101352",
               "Q202444", "Q4167410", "Q13406463", "Q16521", "Q13442814", "Q571", "Q7725634", "Q5398426",
               "Q105543609", "Q23442", "Q8502", "Q11173", "Q12136", "Q1002697", "Q15416",
               "Q1093829", "Q15127012", "Q17343829", "Q5084", "Q3184121", "Q747074", "Q262166", "Q2039348"}

    def plausible(key, src, m):
        kind = (ents.get(key) or {}).get("type")
        if src == "wikidata" and m["id"] in p31:
            human = "Q5" in p31[m["id"]]
            if kind == "PERSON":
                return human
            return not human and not (p31[m["id"]] & NOT_ORG)
        if src == "offshore":
            return m.get("score", 0) >= 100          # Offshore Leaks : noms identiques seulement
        return True

    # Autres bases
    for key, v in ext.items():
        for src, (src_label, path) in SRC.items():
            if (v.get(src) or {}).get("status") == "confirmed":
                continue                              # déjà reliée à une fiche de cette base
            ext_cur = load_ext_cur().get(key, {}).get(src, {}) if isinstance(load_ext_cur().get(key), dict) else {}
            if len(ext_cur.get("reject") or []) >= 2 and not ext_cur.get("confirm"):
                continue                              # nom trop courant : deux homonymes écartés suffisent
            cands = [m for m in ((v.get(src) or {}).get("candidates") or []) if plausible(key, src, m)]
            # Les plus pertinentes d'abord (description qui parle de Russie, d'Afrique, d'armée…), 3 au plus
            cands.sort(key=lambda m: -len(RELEVANT.findall(describe(src, m))))
            for m in cands[:3]:
                add(f"ext-{src}-{key}-{m['id']}", src_label, key, src, src_label, m,
                    (path, [key, src, "confirm"]), (path, [key, src, "reject"]), m.get("url", ""))

    # Registre russe des sociétés (EGRUL)
    egrul_cache = load("cache/egrul.json", {})
    egrul_cur = load("curation/egrul_curation.json", {})
    for key, rec in egrul_cache.items():
        if key.startswith("entity:") or not isinstance(rec, dict) or key not in ents:
            continue
        c = egrul_cur.get(key) if isinstance(egrul_cur.get(key), dict) else {}
        decided = set(c.get("confirm") or []) | set(c.get("reject") or [])
        if c.get("confirm"):
            continue
        for r in [r for r in rec.get("results") or [] if r["id"] not in decided][:3]:
            m = {"id": r["id"], "name": r.get("caption", ""), "score": r.get("score", 0),
                 "notes": [" — ".join(x for x in (f"OGRN {r['ogrn']}" if r.get("ogrn") else "", f"INN {r['inn']}" if r.get("inn") else "",
                                                  r.get("address") or "", r.get("status") or "") if x)]}
            add(f"egrul-{key}-{r['id']}", "Registre russe (EGRUL)", key, "war", "Registre russe des sociétés", m,
                ("curation/egrul_curation.json", [key, "confirm"]), ("curation/egrul_curation.json", [key, "reject"]),
                f"https://www.opensanctions.org/entities/{r['id']}/")

    order = ["Sanctions", "War & Sanctions", "Registre russe (EGRUL)", "Wikidata", "Offshore Leaks"]
    props.sort(key=lambda p: (order.index(p["cat"]), p["_rank"]))
    for p in props:
        p.pop("_rank")
    if props:
        cor.setdefault("lots", {}).setdefault(f"verifier-{today}", {"proposals": []})["proposals"].extend(props)   # même jour : on complète le lot
        CORRECTIONS.write_text(json.dumps(cor, ensure_ascii=False, indent=2) + "\n", "utf-8")
    from collections import Counter
    print(f"✓ correspondances à vérifier : {len(props)} nouvelle(s)", dict(Counter(p["cat"] for p in props)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
