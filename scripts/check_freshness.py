"""Suivi des fiches d'entités : propose chaque semaine les notes à relire.

Rien n'est modifié directement : les signalements deviennent des propositions dans
curation/corrections.json (lot « suivi-AAAA-MM-JJ »), que l'on tranche sur corriger.html.
Une note relue (acceptée telle quelle ou corrigée dans la page) reçoit la date de
relecture (champ « verifie » de curation/entities_curation.json), affichée dans l'index.

Quatre signaux :
  1. Wikidata (entités reliées à une fiche confirmée) : date de décès absente de la fiche,
     dissolution, nouvelle fonction ou fonction terminée depuis le relevé précédent.
  2. Nouvelle enquête : l'entité est citée dans une enquête publiée après la dernière
     relecture de sa note.
  3. Note ancienne qui parle de fonctions (« ministre », « dirige », « depuis »…) :
     plus de 12 mois sans relecture ; quelques-unes par semaine, les plus citées d'abord.
  4. Une proposition refusée n'est pas reproposée avant 90 jours.

    python scripts/check_freshness.py [--max-age 365] [--weekly 10] [--no-wikidata]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from datetime import date, timedelta
from pathlib import Path

import requests

ENTITIES = Path("data/entities.json")
DATA = Path("data/data.json")
EXTERNAL = Path("data/external.json")
CURATION = Path("curation/entities_curation.json")
CORRECTIONS = Path("curation/corrections.json")
STATE = Path("cache/freshness.json")
ARCHIVE = Path("cache/corrections_archive.json")
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
UA = "MAPAEOW/1.0 (https://github.com/Zufferdi/MAPAEOW; suivi des fiches)"

# Mots qui datent une note : fonctions, mandats, situations en cours
TIME_WORDS = re.compile(
    r"\b(ministre|président|présidente|directeur|directrice|dirige|dirigé|chef|commandant|ambassadeur|"
    r"ambassadrice|gouverneur|porte-parole|conseiller|conseillère|secrétaire|député|depuis|actuel|"
    r"actuellement|en poste|à la tête|basé|basée|abonnés)\b", re.I)


def load(path: Path, default):
    try:
        return json.loads(path.read_text("utf-8"))
    except (FileNotFoundError, ValueError):
        return default


# ─── Wikidata ────────────────────────────────────────────────────────────────

def wd_get(session, params):
    time.sleep(1.0)                                   # 1 requête par seconde (règles de Wikimedia)
    r = session.get(WIKIDATA_API, params={**params, "format": "json"}, timeout=30)
    r.raise_for_status()
    return r.json()


def wd_time(v):
    t = (v or {}).get("time", "").lstrip("+")
    p = (v or {}).get("precision", 9)
    return t[:10] if p >= 11 else t[:7] if p == 10 else t[:4]


def wd_facts(session, qids):
    """Décès, dissolution et fonctions (P39 fonction, P488 président, P169 directeur, P1037 dirigeant)."""
    facts, labels_needed = {}, set()
    for i in range(0, len(qids), 40):
        data = wd_get(session, {"action": "wbgetentities", "ids": "|".join(qids[i:i + 40]), "props": "claims"})
        for qid, e in (data.get("entities") or {}).items():
            cl = e.get("claims") or {}
            val = lambda c: ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value")
            death = next((wd_time(val(c)) for c in cl.get("P570", []) if val(c)), "")
            dissolved = next((wd_time(val(c)) for c in cl.get("P576", []) if val(c)), "")
            roles = []
            for prop in ("P39", "P488", "P169", "P1037"):
                for c in cl.get(prop, []):
                    v = val(c)
                    if not isinstance(v, dict) or not v.get("id"):
                        continue
                    q = c.get("qualifiers") or {}
                    qt = lambda p: next((wd_time(((x.get("datavalue") or {}).get("value"))) for x in q.get(p, [])
                                         if x.get("datavalue")), "")
                    roles.append({"prop": prop, "id": v["id"], "start": qt("P580"), "end": qt("P582")})
                    labels_needed.add(v["id"])
            facts[qid] = {"death": death, "dissolved": dissolved, "roles": roles}
    labels = {}
    ids = sorted(labels_needed)
    for i in range(0, len(ids), 50):
        data = wd_get(session, {"action": "wbgetentities", "ids": "|".join(ids[i:i + 50]), "props": "labels",
                                "languages": "fr|en"})
        for qid, e in (data.get("entities") or {}).items():
            lb = e.get("labels") or {}
            labels[qid] = (lb.get("fr") or lb.get("en") or {}).get("value", qid)
    for f in facts.values():
        for r in f["roles"]:
            r["label"] = labels.get(r["id"], r["id"])
    return facts


def role_text(r):
    span = (f" (depuis {r['start']})" if r["start"] and not r["end"] else
            f" ({r['start'] or '?'} – {r['end']})" if r["end"] else "")
    owner = {"P488": "préside ", "P169": "dirige ", "P1037": "dirige "}.get(r["prop"], "")
    return f"{owner}{r['label']}{span}"


# ─── Propositions ────────────────────────────────────────────────────────────

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-age", type=int, default=365, help="jours sans relecture avant de reproposer une note")
    ap.add_argument("--weekly", type=int, default=10, help="notes anciennes proposées par semaine (signal 3)")
    ap.add_argument("--no-wikidata", action="store_true")
    args = ap.parse_args()

    today = date.today()
    ents = {e["key"]: e for e in load(ENTITIES, {}).get("entities", [])}
    if not ents:
        print("data/entities.json absent : rien à faire")
        return 0
    arts = {a["id"]: a for a in load(DATA, {}).get("articles", [])}
    cur = load(CURATION, {})
    ext = load(EXTERNAL, {}).get("entities", {})
    state = load(STATE, {"baseline": {}, "wikidata": {}})
    cor = load(CORRECTIONS, {"_doc": "", "lots": {}})

    # Lots entièrement tranchés depuis plus de 60 jours : archivés (la page reste légère)
    archived = []
    old_limit = (today - timedelta(days=60)).isoformat()
    for name, lot in list(cor.get("lots", {}).items()):
        ps = lot.get("proposals", [])
        if ps and all(p.get("status") != "proposed" for p in ps) \
                and max(p.get("decided", "") for p in ps) < old_limit:
            arch = load(ARCHIVE, {"lots": {}})
            arch["lots"][name] = cor["lots"].pop(name)
            ARCHIVE.write_text(json.dumps(arch, ensure_ascii=False, indent=1), "utf-8")
            archived.append(name)
    if archived:
        print(f"lots archivés dans {ARCHIVE} : {', '.join(archived)}")

    # Date de référence d'une note : sa relecture, sinon la première fois que ce suivi l'a vue
    baseline = state.setdefault("baseline", {})
    for k in ents:
        baseline.setdefault(k, today.isoformat())

    def ref_date(k):
        c = cur.get(k) if isinstance(cur.get(k), dict) else {}
        return c.get("verifie") or baseline[k]

    # Propositions déjà en attente, ou refusées il y a moins de 90 jours : pas de doublon
    blocked = set()
    for lot in cor.get("lots", {}).values():
        for p in lot.get("proposals", []):
            pid = p.get("id", "")
            if p.get("status") == "proposed":
                blocked.add(pid)
            elif p.get("status") == "refused" and p.get("decided", "") >= (today - timedelta(days=90)).isoformat():
                blocked.add(pid)

    # Entités qui ont déjà une proposition en attente (autre lot) : pas de deuxième relecture
    pending_keys = {op["path"][0] for lot in cor.get("lots", {}).values() for p in lot.get("proposals", [])
                    if p.get("status") == "proposed"
                    for op in p.get("ops", []) + ([p["edit"]] if p.get("edit") else [])
                    if op.get("file") == "curation/entities_curation.json" and op.get("path")}
    props = []

    def review(k, why, signal):
        """Proposition « note à relire » : la note est modifiable dans la page ; l'accepter la date."""
        pid = f"suivi-{signal}-{k}"
        if pid in blocked or k in pending_keys or any(p["id"] == pid for p in props):
            return
        e = ents[k]
        note = e.get("notes", "")
        props.append({
            "id": pid, "cat": "Fiches à relire", "title": e["name"], "before": note,
            "after": note, "why": why, "status": "proposed",
            "edit": {"file": "curation/entities_curation.json", "path": [k, "notes"]},
            "ops": [{"file": "curation/entities_curation.json", "path": [k, "verifie"], "set": "__TODAY__"}],
        })

    # 1. Wikidata
    n_wd = 0
    if not args.no_wikidata:
        qmap = {}
        for k, v in ext.items():
            w = v.get("wikidata") or {}
            if w.get("status") == "confirmed" and w.get("matches") and k in ents:
                qmap[w["matches"][0]["id"]] = k
        if qmap:
            s = requests.Session()
            s.headers["User-Agent"] = UA
            try:
                facts = wd_facts(s, sorted(qmap))
            except requests.RequestException as err:
                print(f"⚠ Wikidata indisponible ({err}) : signal 1 sauté")
                facts = {}
            prev_all = state.setdefault("wikidata", {})
            for qid, f in facts.items():
                k = qmap[qid]
                c = cur.get(k) if isinstance(cur.get(k), dict) else {}
                prev = prev_all.get(qid)
                if f["death"] and not c.get("deceased"):
                    pid = f"suivi-deces-{k}"
                    if pid not in blocked:
                        props.append({
                            "id": pid, "cat": "Fiches à relire", "title": f"{ents[k]['name']} : décès",
                            "before": ents[k].get("notes", ""), "after": f"date de décès : {f['death']}",
                            "why": f"Wikidata indique un décès le {f['death']} (https://www.wikidata.org/wiki/{qid}). "
                                   "Pensez à relire la note.",
                            "status": "proposed",
                            "ops": [{"file": "curation/entities_curation.json", "path": [k, "deceased"], "set": f["death"]}],
                        })
                        n_wd += 1
                if f["dissolved"] and (not prev or prev.get("dissolved") != f["dissolved"]) \
                        and not re.search(r"dissou|dissolution|fermé|fermeture", ents[k].get("notes", ""), re.I):
                    review(k, f"Wikidata indique une dissolution ({f['dissolved']}) : https://www.wikidata.org/wiki/{qid}", "wikidata")
                    n_wd += 1
                if prev is not None:
                    old = {(r["prop"], r["id"], r["end"]) for r in prev.get("roles", [])}
                    new = [r for r in f["roles"] if (r["prop"], r["id"], r["end"]) not in old]
                    if new:
                        review(k, "Wikidata signale du nouveau : " + " ; ".join(role_text(r) for r in new)
                               + f" (https://www.wikidata.org/wiki/{qid})", "wikidata")
                        n_wd += 1
                prev_all[qid] = f

    # 2. Nouvelle enquête après la dernière relecture
    n_new = 0
    for k, e in ents.items():
        if not e.get("notes"):
            continue
        ref = ref_date(k)
        recent = sorted({a for a in e.get("articles", []) if (arts.get(a) or {}).get("date", "") > ref
                         and not (arts.get(a) or {}).get("source")},
                        key=lambda a: arts[a]["date"], reverse=True)
        if recent:
            titles = " ; ".join(f"« {arts[a]['title']} » ({arts[a]['date']})" for a in recent[:3])
            review(k, f"Citée dans {len(recent)} enquête(s) publiée(s) depuis la dernière relecture : {titles}", "enquete")
            n_new += 1

    # 3. Notes anciennes qui parlent de fonctions
    old_cut = (today - timedelta(days=args.max_age)).isoformat()
    olds = [k for k, e in ents.items() if e.get("notes") and TIME_WORDS.search(e["notes"])
            and (cur.get(k) or {}).get("verifie", "") < old_cut]
    # Jamais relues d'abord, puis les plus citées
    olds.sort(key=lambda k: (bool((cur.get(k) or {}).get("verifie")), -ents[k].get("count", 0)))
    n_old = 0
    for k in olds:
        if n_old >= args.weekly:
            break
        if f"suivi-ancienne-{k}" in blocked or k in pending_keys or any(p["id"].endswith("-" + k) for p in props):
            continue
        v = (cur.get(k) or {}).get("verifie")
        words = list(dict.fromkeys(m.group(0).lower() for m in TIME_WORDS.finditer(ents[k]["notes"])))[:4]
        review(k, (f"Note relue pour la dernière fois le {v}" if v else "Note jamais relue depuis sa rédaction")
               + f" ; elle parle d'une fonction ou d'une situation qui peut avoir changé ({', '.join(words)}).", "ancienne")
        n_old += 1

    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(state, ensure_ascii=False, indent=1, sort_keys=True), "utf-8")
    if props or archived:
        lot = f"suivi-{today.isoformat()}"
        if props:
            cor.setdefault("lots", {}).setdefault(lot, {"proposals": []})["proposals"].extend(props)   # même jour : on complète le lot
        CORRECTIONS.write_text(json.dumps(cor, ensure_ascii=False, indent=2) + "\n", "utf-8")
    print(f"✓ suivi des fiches : {len(props)} proposition(s) "
          f"(Wikidata {n_wd}, nouvelles enquêtes {n_new}, notes anciennes {n_old})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
