"""Export de la base au format FollowTheMoney (FtM), le format d'OpenSanctions et d'Aleph.

Écrit export/mapaeow.ftm.json : une entité FtM par ligne (JSON), qu'on peut charger
tel quel dans Aleph (`alephclient write-entities`), dans un outil `ftm`, ou partager
avec une autre rédaction.

Ce qui est exporté :
- les personnes et organisations de l'index (data/entities.json), avec nom, nom anglais,
  alias de curation, note éditoriale, et le sujet « sanction » si une sanction est
  confirmée (data/sanctions.json) ;
- les enquêtes (Article : titre, date, langue, adresse, copie archivée) ;
- les mentions (Documentation : enquête → entité) ;
- les relations VALIDÉES de curation/relations.json, avec dates de début / fin, passage
  source et enquête. Les relations proposées ou écartées ne sortent jamais.

    python scripts/export_ftm.py
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

from relations_period import relation_dates

OUT = Path("export/mapaeow.ftm.json")
PUBLISHER = "All Eyes On Wagner"
PUBLISHER_URL = "https://alleyesonwagner.org"
INDEX_URL = "https://zufferdi.github.io/MAPAEOW/entities/"

# Type de relation → (schéma FtM, propriété source, propriété cible, conditions sur les types)
# Les conditions respectent les plages de FtM : un directeur peut être une personne ou une
# organisation, mais ce qu'il dirige doit être une organisation, etc.
EDGE = {
    "dirige":         ("Directorship", "director", "organization", None, "ORG"),
    "membre_de":      ("Membership", "member", "organization", None, "ORG"),
    "travaille_pour": ("Employment", "employee", "employer", "PERSON", "ORG"),
    "controle":       ("Control", "controller", "controlled", None, None),
    "actionnaire_de": ("Ownership", "owner", "asset", None, "ORG"),
    "a_succede_a":    ("Succession", "successor", "predecessor", None, None),
    "associe_a":      ("Associate", "person", "associate", "PERSON", "PERSON"),
}


def fid(*parts: str) -> str:
    return "aeow-" + hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:20]


def ent_id(key: str) -> str:
    return fid("entity", key)


def art_id(slug: str) -> str:
    return fid("article", slug)


def clean_aliases(name: str, raw: list[str]) -> list[str]:
    """Les alias de curation servent à la détection (« the Wagner Group's », « #Wagner ») :
    on n'exporte que de vrais noms, sans doublon de casse."""
    out, seen = [], {name.lower()}
    for a in raw:
        a = re.sub(r"^(#|the |le |la |les |l')", "", (a or "").strip(), flags=re.I)
        a = re.sub(r"(['’]s|['’])$", "", a).strip(" '\"’#")
        if len(a) < 2 or "/" in a or (" " not in a and re.search(r"[a-zà-ÿ][A-Z]", a)):
            continue
        if a.lower() not in seen:
            seen.add(a.lower())
            out.append(a)
    return out


def main() -> int:
    ents = json.loads(Path("data/entities.json").read_text("utf-8"))["entities"]
    arts = json.loads(Path("data/data.json").read_text("utf-8"))["articles"]
    rel_doc = json.loads(Path("curation/relations.json").read_text("utf-8"))
    types = rel_doc.get("types", {})
    curation = json.loads(Path("curation/entities_curation.json").read_text("utf-8"))
    sanc = {}
    if Path("data/sanctions.json").exists():
        sanc = json.loads(Path("data/sanctions.json").read_text("utf-8")).get("entities", {})
    by_key = {e["key"]: e for e in ents}
    art_by_id = {a["id"]: a for a in arts}

    # Organisations « détenues » : en FtM, seule une Company peut être un actif
    owned = {r["target"] for r in rel_doc.get("relations", [])
             if r.get("status") == "validated" and r.get("type") == "actionnaire_de"}

    ext_path = Path("data/external.json")
    try:
        ext = json.loads(ext_path.read_text(encoding="utf-8")).get("entities", {})
    except (FileNotFoundError, json.JSONDecodeError):
        ext = {}

    out = []
    for e in ents:
        schema = "Person" if e.get("type") == "PERSON" else ("Company" if e["key"] in owned else "Organization")
        cur = curation.get(e["key"], {}) if isinstance(curation.get(e["key"]), dict) else {}
        names = [e["name"]]
        aliases = clean_aliases(e["name"], [e.get("name_en") or "", *(cur.get("aliases") or [])])
        props = {"name": names, "sourceUrl": [f"{INDEX_URL}#{e['key']}"], "publisher": [PUBLISHER]}
        if aliases:
            props["alias"] = aliases
        notes = [n for n in (e.get("notes"), e.get("notes_en")) if n]
        if notes:
            props["description"] = notes
        s = sanc.get(e["key"]) or {}
        if s.get("status") == "confirmed":
            props["topics"] = ["sanction"]
            qids = [m["os_id"] for m in s.get("matches", []) if str(m.get("os_id", "")).startswith("Q")]
            if qids:
                props["wikidataId"] = list(dict.fromkeys(qids))[:1]
        # Identifiant Wikidata vérifié (scripts/match_external.py)
        wd = [m["id"] for m in ((ext.get(e["key"]) or {}).get("wikidata") or {}).get("matches", [])]
        if wd and "wikidataId" not in props:
            props["wikidataId"] = wd[:1]
        out.append({"id": ent_id(e["key"]), "schema": schema, "properties": props})

    for a in arts:
        props = {"title": [a["title"]], "name": [a["title"]], "publishedAt": [a["date"]],
                 "language": [{"fr": "fra", "en": "eng", "ru": "rus"}.get(a.get("lang"), a.get("lang", ""))],
                 "sourceUrl": [a["url"]], "publisher": [PUBLISHER], "publisherUrl": [PUBLISHER_URL]}
        if a.get("excerpt"):
            props["summary"] = [a["excerpt"]]
        src = a.get("source") or {}
        if src:   # chapitre de livre
            props["author"] = src.get("authors", [])
            props["publisher"] = [src.get("publisher") or PUBLISHER]
            props["description"] = [f"{src.get('book_title')}, {src.get('chapter')}, p. {src.get('pages')}"]
            props.pop("publisherUrl", None)
        out.append({"id": art_id(a["id"]), "schema": "Article", "properties": props})

    n_mentions = 0
    for e in ents:
        for slug in e.get("articles", []):
            if slug in art_by_id:
                out.append({"id": fid("mention", e["key"], slug), "schema": "Documentation",
                            "properties": {"document": [art_id(slug)], "entity": [ent_id(e["key"])]}})
                n_mentions += 1

    n_rel = 0
    for r in rel_doc.get("relations", []):
        if r.get("status") != "validated":
            continue
        a, b = by_key.get(r["source"]), by_key.get(r["target"])
        if not a or not b:
            continue
        schema, ps, pt, need_s, need_t = EDGE.get(r["type"], ("UnknownLink", "subject", "object", None, None))
        if (need_s and a.get("type") != need_s) or (need_t and b.get("type") != need_t):
            schema, ps, pt = "UnknownLink", "subject", "object"
        label = types.get(r["type"], {})
        art = art_by_id.get(r.get("article"), {})
        props = {ps: [ent_id(a["key"])], pt: [ent_id(b["key"])],
                 "description": [x for x in (label.get("fr"), label.get("en")) if x],
                 "summary": [r["evidence"] + (f" (p. {r['page']})" if r.get("page") else "")],
                 "publisher": [PUBLISHER], "recordId": [r["id"]]}
        if art.get("url"):
            props["sourceUrl"] = [art["url"]]
        if r.get("article") in art_by_id:
            props["proof"] = [art_id(r["article"])]
        d = relation_dates(r)
        if d["start"]:
            props["startDate"] = [d["start"]]
        if d["end"]:
            props["endDate"] = [d["end"]]
        if schema == "Associate":
            props["relationship"] = [label.get("en") or r["type"]]
        out.append({"id": fid("relation", r["id"]), "schema": schema, "properties": props})
        n_rel += 1

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("".join(json.dumps(x, ensure_ascii=False, sort_keys=True) + "\n" for x in out), "utf-8")
    print(f"[ftm] {OUT} : {len(ents)} entités, {len(arts)} enquêtes, {n_mentions} mentions, {n_rel} relations validées")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
