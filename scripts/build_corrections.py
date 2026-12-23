"""Propositions de correction à valider en un clic (page corriger.html).

Compare des fichiers de curation corrigés (dossier --new) à ceux du dépôt et écrit
curation/corrections.json : une proposition par relation, entité, sanction, lieu ou
étape de visite, avec l'avant, l'après, la raison et les opérations à appliquer.
La page corriger.html applique les propositions acceptées dans un seul commit.

    python scripts/build_corrections.py --new /chemin/vers/corrections --lot audit-2026-12
"""
from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

FILES = ["curation/relations.json", "curation/entities_curation.json", "curation/place_aliases.json",
         "curation/sanctions_curation.json", "curation/article_categories.json", "curation/visites.json",
         "cache/translations_en.json"]
OUT = Path("curation/corrections.json")


def head(path):
    return subprocess.check_output(["git", "show", f"HEAD:{path}"]).decode()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--new", required=True)
    ap.add_argument("--lot", required=True)
    ap.add_argument("--reasons", help="JSON {id de proposition: raison}")
    args = ap.parse_args()
    reasons = json.loads(Path(args.reasons).read_text("utf-8")) if args.reasons else {}
    old = {f: json.loads(head(f)) for f in FILES if f != "curation/visites.json"}
    new = {f: json.loads((Path(args.new) / f).read_text("utf-8")) for f in FILES if f != "curation/visites.json"}
    props = []

    def add(pid, cat, title, before, after, ops, why=""):
        props.append({"id": pid, "cat": cat, "title": title, "before": before, "after": after,
                      "why": reasons.get(pid, why), "ops": ops, "status": "proposed"})

    # Relations : une proposition par relation modifiée
    f = "curation/relations.json"
    O = {r["id"]: r for r in old[f]["relations"]}
    ents = {}
    try:
        ents = {e["key"]: e["name"] for e in json.loads(Path("data/entities.json").read_text("utf-8"))["entities"]}
    except Exception:
        pass
    nm = lambda k: ents.get(k, k)
    for r in new[f]["relations"]:
        o = O.get(r["id"])
        if not o or o == r:
            continue
        ch = {k: r.get(k) for k in set(r) | set(o) if r.get(k) != o.get(k)}
        ops = [{"file": f, "path": ["relations", {"id": r["id"]}, k], **({"del": True} if v is None else {"set": v})}
               for k, v in ch.items()]
        label = f'{nm(o["source"])} — {o["type"]} → {nm(o["target"])}'
        if ch.get("status") == "rejected":
            add(f'rel-{r["id"]}', "Relations", f"Écarter : {label}", o.get("evidence", ""), "Relation écartée", ops,
                r.get("note_audit", ""))
        else:
            show = lambda x: " · ".join(f"{k} : {x.get(k) or '—'}" for k in ("type", "period", "evidence") if k in ch)
            add(f'rel-{r["id"]}', "Relations", label, show(o), show(r), ops, r.get("period_note", ""))

    # Entités (notes, nom, retrait, décès) + traduction anglaise correspondante
    f = "curation/entities_curation.json"
    tc = "cache/translations_en.json"
    for k, v in new[f].items():
        o = old[f].get(k)
        if v == o or not isinstance(v, dict):
            continue
        o = o if isinstance(o, dict) else {}
        ch = {kk: v.get(kk) for kk in set(v) | set(o) if v.get(kk) != o.get(kk)}
        ops = [{"file": f, "path": [k, kk], **({"del": True} if vv is None else {"set": vv})} for kk, vv in ch.items()]
        en_new = new[tc]["notes"].get(k)
        if en_new != old[tc]["notes"].get(k):
            ops.append({"file": tc, "path": ["notes", k], **({"del": True} if en_new is None else {"set": en_new})})
        if v.get("keep") is False and o.get("keep") is not False:
            add(f"ent-{k}", "Entités", f"Retirer de l'index : {nm(k)}", o.get("notes", ""), "Entité retirée de l'index public",
                ops, v.get("note_retrait", ""))
            continue
        before, after = o.get("notes", ""), v.get("notes", "")
        LAB = {"deceased": "date de décès", "aliases": "variantes du nom", "canonical_name": "nom affiché"}
        fmt = lambda kk, vv: f"{LAB.get(kk, kk)} : {', '.join(vv) if isinstance(vv, list) else vv}"
        extra = [fmt(kk, vv) for kk, vv in ch.items() if kk not in ("notes",)]
        if extra:
            after = (after + "\n" if after != before else "") + " · ".join(extra)
            if after.strip() == "" or ch.keys() == {"deceased"}:
                before = ""
        title = nm(k) if "notes" in ch else f"{nm(k)} : {', '.join(LAB.get(c, c) for c in ch)}"
        add(f"ent-{k}", "Entités", title, before if "notes" in ch else "", after if "notes" in ch else " · ".join(extra), ops)
    # Traductions anglaises seules (note française inchangée)
    for k, en in new[tc]["notes"].items():
        if en != old[tc]["notes"].get(k) and not any(p["id"] == f"ent-{k}" for p in props):
            add(f"en-{k}", "Traductions", f"Version anglaise : {nm(k)}", (old[tc]["notes"].get(k) or {}).get("en", ""),
                en["en"], [{"file": tc, "path": ["notes", k], "set": en}])

    # Sanctions
    f = "curation/sanctions_curation.json"
    for k, v in new[f].items():
        o = old[f].get(k) or {}
        if v == o:
            continue
        conf = sorted(set(v.get("confirm", [])) - set(o.get("confirm", [])))
        rej = sorted(set(v.get("reject", [])) - set(o.get("reject", [])))
        ops = [{"file": f, "path": [k], "set": v}]
        what = (f"Confirmer {', '.join(conf)}" if conf else "") + ("  ·  " if conf and rej else "") + (f"Écarter {', '.join(rej)}" if rej else "")
        add(f"san-{k}", "Sanctions", nm(k), "" if not o else f"confirmées : {', '.join(o.get('confirm', [])) or '—'}",
            what + (f"\nNote publique : {v['note_public']}" if v.get("note_public") and v.get("note_public") != o.get("note_public") else ""),
            ops, v.get("note", ""))

    # Lieux
    f = "curation/place_aliases.json"
    pos = {}
    try:
        pos = {p["name"]: p for p in json.loads(Path("data/data.json").read_text("utf-8"))["places"]}
    except Exception:
        pass
    cur = lambda n: (f"{round(pos[n]['lat'], 2)}, {round(pos[n]['lng'], 2)} ({pos[n].get('country')})" if n in pos
                     else "absent de la carte sous ce nom")
    for n, ov in new[f]["overrides"].items():
        o = old[f]["overrides"].get(n)
        if ov != o:
            ops = [{"file": f, "path": ["overrides", n], "set": ov}]
            als = [a for a, c in new[f]["aliases"].items() if c == n and old[f]["aliases"].get(a) != n]
            ops += [{"file": f, "path": ["aliases", a], "set": n} for a in als]
            en = new[tc]["names"].get(n)
            if en and en != old[tc]["names"].get(n):
                ops.append({"file": tc, "path": ["names", n], "set": en})
            add(f"lieu-{n}", "Lieux", n, f"{o['lat']}, {o['lng']} ({o.get('country')})" if o else cur(n),
                f"{ov['lat']}, {ov['lng']} ({ov['country']})" + (f" · variantes : {', '.join(als)}" if als else ""), ops)
    done_alias = {op["path"][1] for p in props for op in p["ops"] if op["path"][:1] == ["aliases"]}
    for a, c in new[f]["aliases"].items():
        if old[f]["aliases"].get(a) != c and a not in done_alias:
            add(f"alias-{a}", "Lieux", f"Variante « {a} »", old[f]["aliases"].get(a) or "—", f"→ {c}",
                [{"file": f, "path": ["aliases", a], "set": c}])
    for a, c in old[f]["aliases"].items():
        if a not in new[f]["aliases"]:
            add(f"alias-{a}", "Lieux", f"Variante « {a} »", f"→ {c}", "Variante supprimée",
                [{"file": f, "path": ["aliases", a], "del": True}])
    for b in new[f]["blacklist"]:
        if b not in old[f]["blacklist"]:
            add(f"noir-{b}", "Lieux", f"Ignorer « {b} »", "lieu placé sur la carte", "ne plus placer ce nom",
                [{"file": f, "path": ["blacklist"], "add": b}])
    for n, en in new[tc]["names"].items():
        if en != old[tc]["names"].get(n) and not any(op.get("path") == ["names", n] for p in props for op in p["ops"]):
            add(f"nom-{n}", "Lieux", f"Nom anglais : {n}", old[tc]["names"].get(n) or "—", en,
                [{"file": tc, "path": ["names", n], "set": en}])

    # Catégories d'articles
    f = "curation/article_categories.json"
    for k, v in new[f].items():
        if old[f].get(k) != v:
            add(f"cat-{k}", "Articles", k, old[f].get(k) or "catégorie du site", v, [{"file": f, "path": [k], "set": v}])

    # Visites : remplacement de texte (format du fichier conservé)
    f = "curation/visites.json"
    ol = head(f).splitlines()
    nl = (Path(args.new) / f).read_text("utf-8").splitlines()
    if len(ol) == len(nl):
        for a, b in zip(ol, nl):
            if a != b:
                ja, jb = json.loads(a.strip().rstrip(",")), json.loads(b.strip().rstrip(","))
                add(f"visite-{ja['place']}", "Visites guidées", f"Étape {ja['place']}", ja["fr"], jb["fr"],
                    [{"file": f, "text": [a.strip().rstrip(","), b.strip().rstrip(",")]}])

    order = ["Relations", "Entités", "Sanctions", "Lieux", "Visites guidées", "Articles", "Traductions"]
    props.sort(key=lambda p: order.index(p["cat"]))
    doc = {"_doc": "Propositions de correction à accepter ou refuser dans corriger.html. Une proposition acceptée "
                   "applique ses opérations (ops) aux fichiers indiqués, en un seul commit.",
           "lots": {args.lot: {"proposals": props}}}
    if OUT.exists():
        cur = json.loads(OUT.read_text("utf-8"))
        cur.setdefault("lots", {})[args.lot] = {"proposals": props}
        doc = cur
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", "utf-8")
    from collections import Counter
    print(f"✓ {OUT} : {len(props)} propositions", dict(Counter(p["cat"] for p in props)))


if __name__ == "__main__":
    main()
