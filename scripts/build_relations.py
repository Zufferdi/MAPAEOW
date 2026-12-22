"""Publie les relations validées et prépare la revue des relations proposées.

- Ajoute à chaque entité de data/entities.json la liste « relations » (seulement les
  relations au statut « validated » de curation/relations.json), dans les deux sens.
- Écrit revue/relations_review.md : les relations proposées, groupées par enquête, avec
  le passage qui les établit, pour validation.

    python scripts/build_relations.py
"""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

from relations_period import relation_dates

SITE = "https://zufferdi.github.io/MAPAEOW"


def main() -> int:
    rel_doc = json.loads(Path("curation/relations.json").read_text("utf-8"))
    types = rel_doc.get("types", {})
    rels = rel_doc.get("relations", [])
    ents_doc = json.loads(Path("data/entities.json").read_text("utf-8"))
    entities = ents_doc.get("entities", [])
    by_key = {e["key"]: e for e in entities}
    articles = {a["id"]: a for a in json.loads(Path("data/data.json").read_text("utf-8")).get("articles", [])}

    for e in entities:
        e.pop("relations", None)
    published = skipped = 0
    for r in rels:
        if r.get("status") != "validated":
            continue
        a, b = by_key.get(r["source"]), by_key.get(r["target"])
        art = articles.get(r.get("article"), {})
        if not a or not b or r.get("type") not in types:
            skipped += 1
            continue
        d = relation_dates(r)
        common = {"type": r["type"], "period": r.get("period", ""), "article": r.get("article", ""),
                  "start": d["start"] or "", "end": d["end"] or "", "ongoing": d["ongoing"],
                  "article_title": art.get("title", ""), "article_url": art.get("url", ""),
                  "evidence": r.get("evidence", ""), "id": r["id"], "from": r.get("from", ""),
                  "page": r.get("page", ""), "book": (art.get("source") or {}).get("book_title", ""),
                  # Date à laquelle la relation est attestée : celle de l'enquête (ou du livre) qui l'établit
                  "attested": (art.get("date") or "")[:7],
                  # Période trouvée par recherche hors de l'enquête : sa source
                  "period_url": r.get("period_url", ""), "period_note": r.get("period_note", "")}
        a.setdefault("relations", []).append({**common, "dir": "out", "other": b["key"],
                                              "other_name": b["name"], "other_name_en": b.get("name_en", "")})
        b.setdefault("relations", []).append({**common, "dir": "in", "other": a["key"],
                                              "other_name": a["name"], "other_name_en": a.get("name_en", "")})
        published += 1
    ents_doc.setdefault("_meta", {})["relation_types"] = types
    Path("data/entities.json").write_text(json.dumps(ents_doc, ensure_ascii=False, indent=2), "utf-8")

    # Revue des relations proposées
    proposed = [r for r in rels if r.get("status") == "proposed"]
    lines = [
        "# Relations à valider",
        "",
        f"_{len(proposed)} relation(s) proposée(s), {published} publiée(s)._",
        "",
        f"**Le plus simple : la [page de validation]({SITE}/valider.html)** (boutons Valider / Écarter, "
        "type modifiable, enregistrement direct dans le dépôt avec la clé GitHub de la page Actualiser). "
        "Sinon, dans `curation/relations.json`, mettre `\"status\": \"validated\"` ou `\"rejected\"`. "
        "Seules les relations validées apparaissent dans l'index.",
        "",
    ]
    # Périodes écrites mais sans date lisible : à préciser (ou champs start / end)
    unread = [r for r in rels if r.get("status") != "rejected" and r.get("period")
              and not any(relation_dates(r)[k] for k in ("start", "end"))]
    if unread:
        lines += ["## Périodes à préciser", "",
                  "Ces périodes ne contiennent pas de date : écrire par ex. « depuis 2023 », « 2021–2025 », "
                  "« jusqu'en 2023 », ou ajouter `\"start\"` / `\"end\"` (AAAA ou AAAA-MM). "
                  "Une période qui n'est pas une date (un lieu, « présumé ») n'a pas sa place dans ce champ.", ""]
        for r in unread:
            a = by_key.get(r["source"], {}).get("name", r["source"])
            c = by_key.get(r["target"], {}).get("name", r["target"])
            lines.append(f"- `{r['id']}` {a} → {c} : « {r['period']} »")
        lines.append("")
    by_article = defaultdict(list)
    for r in proposed:
        by_article[r.get("article", "")].append(r)
    for slug in sorted(by_article, key=lambda s: articles.get(s, {}).get("date", ""), reverse=True):
        art = articles.get(slug, {})
        lines.append(f"## [{art.get('title', slug)}]({art.get('url', '')}) ({art.get('date', '')})")
        lines.append("")
        for r in by_article[slug]:
            a = by_key.get(r["source"], {}).get("name", r["source"])
            b = by_key.get(r["target"], {}).get("name", r["target"])
            label = types.get(r["type"], {}).get("fr", r["type"])
            period = f" ({r['period']})" if r.get("period") else ""
            lines.append(f"- `{r['id']}` **{a}** {label} **{b}**{period}")
            src = (f" _(livre, p. {r['page']})_" if r.get("page") else
                   " _(rapport PDF)_" if r.get("from") else "")
            lines.append(f"  > {r.get('evidence', '')}{src}")
            if r.get("doute"):
                lines.append(f"  ⚠ À revoir : {r['doute']}")
        lines.append("")
    Path("revue/relations_review.md").write_text("\n".join(lines), "utf-8")
    print(f"[relations] {published} publiée(s), {len(proposed)} à valider"
          + (f", {skipped} ignorée(s) (entité ou type inconnu)" if skipped else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
