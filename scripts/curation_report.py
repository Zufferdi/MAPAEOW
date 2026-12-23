"""Rapport de curation : ce qui attend une décision humaine après un run.

Écrit curation_report.md (corps du ticket GitHub « Curation à faire ») et affiche
le nombre de points ouverts. Utilisé par le workflow après la mise à jour.

    python scripts/curation_report.py [--previous-data ANCIEN_data.json] [--out curation_report.md]

Rubriques :
- entités affichées sans note éditoriale (à annoter, fusionner ou écarter) ;
- correspondances de sanctions non vérifiées (data/sanctions.json, status=candidate) ;
- articles sans catégorie (à classer dans curation/article_categories.json) ;
- lieux apparus depuis le run précédent (fichier séparé, posté en commentaire du ticket).
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

REPO_URL = "https://github.com/Zufferdi/MAPAEOW"
SITE_URL = "https://zufferdi.github.io/MAPAEOW"
UNCATEGORIZED = {"Non classé", "Uncategorized", "Без рубрики", "—"}


def load(path: str | Path):
    p = Path(path)
    return json.loads(p.read_text("utf-8")) if p.exists() else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--previous-data", help="data/data.json du run précédent (pour les nouveaux lieux)")
    ap.add_argument("--out", default="curation_report.md", help="corps du ticket")
    ap.add_argument("--places-out", default="curation_places.md",
                    help="nouveaux lieux de ce run (posté en commentaire, vide s'il n'y en a pas)")
    args = ap.parse_args()

    data = load("data/data.json") or {}
    entities = (load("data/entities.json") or {}).get("entities", [])
    sanctions = load("data/sanctions.json") or {}
    previous = load(args.previous_data) if args.previous_data else None

    no_note = sorted((e for e in entities if not e.get("notes")), key=lambda e: -e.get("count", 0))

    # Toutes les entités ayant des correspondances non tranchées, y compris celles déjà confirmées
    smeta = sanctions.get("_meta") or {}
    n = smeta.get("to_review", sum(1 for v in (sanctions.get("entities") or {}).values()
                                   if isinstance(v, dict) and v.get("status") == "candidate"))
    s_changes = smeta.get("changes") or [] if smeta.get("generated") == __import__("datetime").date.today().isoformat() else []

    unclassed = [a for a in data.get("articles", []) if a.get("category") in UNCATEGORIZED]
    reports = load("cache/reports.json") or {}
    empty_pdfs = sorted((v.get("article_slug", "?"), k) for k, v in reports.items()
                        if isinstance(v, dict) and not (v.get("text") or "").strip())
    rel_doc = load("curation/relations.json") or {}
    n_rel = sum(1 for r in rel_doc.get("relations", []) if r.get("status") == "proposed")

    new_places = []
    if previous:
        old_ids = {p["id"] for p in previous.get("places", [])}
        new_places = [p for p in data.get("places", []) if p["id"] not in old_ids]

    total = None   # calculé plus bas (propositions en attente comprises)
    lines = [
        "Liste mise à jour automatiquement après chaque run de **Update map data**. "
        "Le ticket se ferme tout seul quand il n'y a plus rien à faire.",
        "",
    ]

    lines.append(f"## Entités sans note ({len(no_note)})")
    if no_note:
        lines.append("Pour chacune, dans `curation/entities_curation.json` : ajouter une note (`notes`, `canonical_name`, "
                     "`name_en`), la fusionner avec une entité existante (`aliases`), ou l'écarter "
                     "(`keep: false` + `_motif`, ou `_blacklist` pour le bruit d'extraction).")
        lines.append("")
        lines.append("| clé | nom affiché | type | enquêtes |")
        lines.append("|---|---|---|---|")
        for e in no_note[:80]:
            link = f"{SITE_URL}/entities/#entity={e['key'].replace(' ', '%20')}"
            lines.append(f"| `{e['key']}` | [{e['name']}]({link}) | {e.get('type', '')} | {e.get('count', 0)} |")
        if len(no_note) > 80:
            lines.append(f"| … | et {len(no_note) - 80} autres | | |")
    else:
        lines.append("Rien à faire.")
    lines.append("")

    # Propositions en attente sur corriger.html (corrections, correspondances, fiches à relire, noms)
    cor = load("curation/corrections.json") or {}
    pending = [(name, sum(1 for p in lot.get("proposals", []) if p.get("status") == "proposed"))
               for name, lot in (cor.get("lots") or {}).items()]
    pending = [(name, k) for name, k in pending if k]
    n_pending = sum(k for _, k in pending)
    KIND = {"verifier": "correspondances (sanctions, Wikidata, War & Sanctions, Offshore Leaks)",
            "suivi": "fiches à relire", "noms": "noms français / anglais", "audit": "corrections d'audit"}
    lines.append(f"## À trancher sur la page de correction ({n_pending})")
    if pending:
        lines.append(f"Sur [corriger.html]({SITE_URL}/corriger.html), choisir le lot, puis cliquer pour chaque "
                     "proposition (un seul enregistrement à la fin).")
        lines.append("")
        for name, k in pending:
            kind = next((v for pre, v in KIND.items() if name.startswith(pre)), "")
            lines.append(f"- lot `{name}` : {k}" + (f" — {kind}" if kind else ""))
    else:
        lines.append("Rien à faire.")
    # Ne compte que les correspondances pas encore tranchées dans la curation (le relevé du mardi
    # met data/sanctions.json à jour ; entre-temps, une décision prise sur la page compte déjà)
    scur = load("curation/sanctions_curation.json") or {}
    decided = {i for v in scur.values() if isinstance(v, dict) for i in (v.get("confirm") or []) + (v.get("reject") or [])}
    n = sum(1 for v in (sanctions.get("entities") or {}).values()
            if isinstance(v, dict) and v.get("status") == "candidate"
            for m in v.get("matches", []) if (m.get("os_id") or m.get("id")) not in decided)
    if n:
        lines.append("")
        lines.append(f"{n} correspondance(s) de sanctions encore non tranchée(s) : elles arrivent dans le prochain lot "
                     "« verifier-… » (une correspondance non confirmée n'est jamais affichée).")
    lines.append("")

    lines.append(f"## Relations à valider ({n_rel})")
    if n_rel:
        lines.append(f"À faire sur la [page de validation]({SITE_URL}/valider.html) (boutons Valider / Écarter). "
                     f"Liste complète, avec le passage de chaque enquête : [`revue/relations_review.md`]({REPO_URL}/blob/main/revue/relations_review.md).")
    else:
        lines.append("Rien à faire.")
    lines.append("")

    lines.append(f"## Rapports PDF sans texte ({len(empty_pdfs)})")
    if empty_pdfs:
        lines.append("Le texte n'a pas pu être extrait (téléchargement refusé, ou PDF scanné sans texte) : "
                     "le rapport ne nourrit ni les lieux, ni les entités, ni les résumés. Le pipeline réessaie à chaque run ; "
                     "si cela persiste : télécharger le PDF et le déposer dans le dossier "
                     f"[`rapports/`]({REPO_URL}/tree/main/rapports) sous le nom `<identifiant>.pdf` (mode d'emploi dans ce dossier).")
        lines.append("")
        for slug, fid in empty_pdfs:
            if fid.startswith("http"):   # PDF hébergé sur le site AEOW
                lines.append(f"- [{fid.rsplit('/', 1)[-1]}]({fid}) — enquête `{slug}` (PDF du site : réessayé au prochain run)")
            else:
                lines.append(f"- [{fid}](https://drive.google.com/file/d/{fid}/view) — enquête `{slug}` → déposer `rapports/{fid}.pdf`")
    else:
        lines.append("Rien à faire.")
    lines.append("")

    lines.append(f"## Articles sans catégorie ({len(unclassed)})")
    if unclassed:
        lines.append("Ajouter `\"slug\": \"Catégorie\"` dans `curation/article_categories.json`.")
        lines.append("")
        for a in unclassed:
            lines.append(f"- `{a['id']}` — [{a['title']}]({a['url']}) ({a['date']})")
    else:
        lines.append("Rien à faire.")
    lines.append("")

    places_lines = []
    if new_places:
        places_lines.append(f"### Nouveaux lieux sur la carte ({len(new_places)})")
        places_lines.append("Vérifier qu'il s'agit de vrais lieux bien placés. Une erreur se corrige dans "
                            "`curation/place_aliases.json` (`blacklist`, `aliases` ou `overrides`).")
        places_lines.append("")
        for p in sorted(new_places, key=lambda p: -len(p.get("articles", []))):
            places_lines.append(f"- {p['name']} ({p.get('country') or '?'}) — {len(p.get('articles', []))} enquête(s) "
                                f"— [voir]({SITE_URL}/#place={p['id']})")
    # Évolutions des sanctions constatées ce run (levées, listes ajoutées/retirées, nouvelles confirmations)
    if s_changes:
        labels = {"delisted": "⚠ Sanction levée : plus sur aucune liste", "lists_added": "Nouvelle(s) liste(s)",
                  "lists_removed": "Retiré(e) de", "confirmed": "Confirmée (curation)"}
        places_lines += ["", f"### Évolutions des sanctions ({len(s_changes)})",
                         "Constatées en comparant OpenSanctions à la vérification précédente. "
                         "Une sanction levée fait passer l'entité en « anciennement sanctionnée » dans l'index.", ""]
        for ch in s_changes:
            places_lines.append(f"- **{ch['name']}** (`{ch['key']}`) — {labels.get(ch['type'], ch['type'])} : "
                                f"{', '.join(ch.get('lists', [])) or '—'}")
    Path(args.places_out).write_text("\n".join(places_lines), "utf-8")

    total = len(no_note) + n_pending + len(unclassed) + n_rel + len(empty_pdfs)   # nouveaux lieux : en commentaire
    Path(args.out).write_text("\n".join(lines), "utf-8")
    print(f"{total} point(s) à traiter : {len(no_note)} entités sans note, {n} sanctions à vérifier, "
          f"{len(unclassed)} articles non classés, {n_rel} relations à valider ; {len(new_places)} nouveaux lieux")
    # Sortie pour GitHub Actions
    print(f"::notice title=Curation::{total} point(s) à traiter")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"total={total}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
