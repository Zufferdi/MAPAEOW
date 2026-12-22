#!/usr/bin/env python3
"""État de la base : data/etat.json, lu par la page etat.html.

Compte les enquêtes, lieux, entités, relations (validées, à valider, à revoir), sanctions
(confirmées, à vérifier), rapports PDF (avec ou sans texte) et copies d'archive, et liste
ce qui demande une action : relations à revoir, correspondances de sanctions à vérifier,
rapports sans texte.

Usage (depuis la racine du dépôt) : python scripts/build_status.py
"""
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(rel, default=None):
    p = ROOT / rel
    if not p.exists():
        return default
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return default


def main():
    data = load("data/data.json", {"articles": [], "places": [], "_meta": {}})
    ents = load("data/entities.json", {"entities": [], "_meta": {}})
    rels = load("curation/relations.json", {"relations": []})["relations"]
    sanc = load("data/sanctions.json", {"entities": {}, "_meta": {}})
    reports = load("cache/reports.json", {}) or {}
    skip = load("curation/reports_skip.json", {}) or {}
    archives = load("cache/archives.json", {}) or {}
    psum = (load("data/place_summaries.json", {}) or {}).get("summaries", {})
    esum = (load("data/entity_summaries.json", {}) or {}).get("summaries", {})
    ext = load("data/external.json", {}) or {}
    un_list = (load("curation/onu_rapports.json", {}) or {}).get("rapports", [])
    un_done = len(list((ROOT / "sources").glob("onu-*.json")))
    gold = load("data/or.json", {}) or {}

    arts = data["articles"]
    web = [a for a in arts if not (a.get("source") or {}).get("book")]
    book = [a for a in arts if (a.get("source") or {}).get("book") and (a.get("source") or {}).get("type") != "onu"]
    groups = {a.get("group") or a["id"] for a in web}
    names = {e["key"]: (e.get("name") or e["key"]) for e in ents["entities"]}

    status = Counter(r.get("status", "proposed") for r in rels)
    to_review = [r for r in rels if r.get("status", "proposed") == "proposed" and r.get("doute")]
    published = sum(len(e.get("relations") or []) for e in ents["entities"]) // 2

    sanc_entities = sanc.get("entities", {})
    candidates = sorted(k for k, v in sanc_entities.items() if v.get("status") == "candidate")

    skip_ids = {k for k in skip if not k.startswith("_")}
    pdf_rows = [(k, v) for k, v in reports.items() if isinstance(v, dict) and k not in skip_ids]
    no_text = sorted(
        ({"id": k, "article": v.get("article_slug", ""), "chars": v.get("char_count", 0)}
         for k, v in pdf_rows if (v.get("char_count") or 0) < 500),
        key=lambda x: x["article"])

    archived = sum(1 for v in archives.values() if isinstance(v, dict) and v.get("snapshot"))
    skipped = len(skip_ids)

    out = {
        "_doc": "Généré par scripts/build_status.py. Lu par etat.html.",
        "generated": data["_meta"].get("generated"),
        "last_article": max((a["date"] for a in web), default=None),
        "articles": {
            "investigations": len(groups),
            "versions": len(web),
            "by_lang": dict(Counter(a.get("lang") for a in web)),
            "book_chapters": len(book),
        },
        "places": {
            "total": len(data["places"]),
            "with_summary": sum(1 for p in data["places"] if p["id"] in psum),
        },
        "entities": {
            "total": len(ents["entities"]),
            "persons": sum(1 for e in ents["entities"] if e.get("type") == "PERSON"),
            "orgs": sum(1 for e in ents["entities"] if e.get("type") == "ORG"),
            "with_notes": sum(1 for e in ents["entities"] if e.get("notes")),
            "with_summary": sum(1 for e in ents["entities"] if e["key"] in esum),
            "with_relations": sum(1 for e in ents["entities"] if e.get("relations")),
        },
        "relations": {
            "validated": status.get("validated", 0),
            "proposed": status.get("proposed", 0),
            "to_review": len(to_review),
            "rejected": status.get("rejected", 0),
            "published": published,
        },
        "sanctions": {
            "confirmed": sum(1 for v in sanc_entities.values() if v.get("status") == "confirmed"),
            "to_verify": len(candidates),
            "delisted": sum(1 for v in sanc_entities.values() if v.get("status") == "delisted"),
            "checked": sanc.get("_meta", {}).get("generated"),
        },
        "reports": {
            "indexed": len(pdf_rows),
            "without_text": len(no_text),
            "skipped": skipped,
        },
        "archives": {"archived": archived, "known": len(archives)},
        "external": (ext.get("_meta") or {}).get("stats") or {},
        "un_reports": {"listed": len(un_list), "read": un_done},
        "gold": {"flows": len(gold.get("flows", [])), "updated": (gold.get("_meta") or {}).get("generated")},
        "lists": {
            "relations_to_review": [
                {"id": r["id"], "source": names.get(r["source"], r["source"]), "type": r["type"],
                 "target": names.get(r["target"], r["target"]), "doute": r["doute"]}
                for r in to_review],
            "sanctions_to_verify": [{"key": k, "name": names.get(k, k)} for k in candidates],
            "reports_without_text": no_text,
        },
    }
    (ROOT / "data" / "etat.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    r = out["relations"]
    print(f"etat.json : {out['articles']['investigations']} enquêtes, {r['validated']} relations validées, "
          f"{r['proposed']} à valider dont {r['to_review']} à revoir, {len(candidates)} sanctions à vérifier")


if __name__ == "__main__":
    main()
