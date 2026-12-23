"""Rappel de curation (toutes les deux semaines) : ce qui attend un clic, avec les liens.

Écrit le corps du ticket « Curation du … » (ouvert et assigné par le workflow
rappel-curation.yml, ce qui envoie un e-mail GitHub) et affiche le nombre de points.

    python scripts/curation_reminder.py --out rappel.md
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from urllib.parse import quote

SITE = "https://zufferdi.github.io/MAPAEOW"
KIND = {
    "verifier": ("Correspondances à vérifier", "sanctions, Wikidata, War & Sanctions, registre russe, Offshore Leaks : « Même entité » ou « Homonyme »"),
    "suivi": ("Fiches à relire", "décès, nouvelle fonction, nouvelle enquête, note ancienne : corriger la note ou « Note toujours exacte »"),
    "noms": ("Noms français / anglais", "translittération des nouveaux noms russes"),
    "audit": ("Corrections", "corrections proposées après vérification"),
}


def load(p):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except (FileNotFoundError, ValueError):
        return {}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="rappel.md")
    args = ap.parse_args()
    cor = load("curation/corrections.json")
    rel = load("curation/relations.json")
    lots = []
    for name, lot in (cor.get("lots") or {}).items():
        n = sum(1 for p in lot.get("proposals", []) if p.get("status") == "proposed")
        if n:
            title, what = next((v for k, v in KIND.items() if name.startswith(k)), (name, ""))
            lots.append((name, n, title, what))
    n_rel = sum(1 for r in rel.get("relations", []) if r.get("status") == "proposed")
    total = sum(n for _, n, _, _ in lots) + n_rel
    lines = ["C'est le moment de la curation : tout se fait en quelques clics, un seul enregistrement par page.", ""]
    if lots:
        lines += ["## Sur la page de correction", ""]
        for name, n, title, what in lots:
            lines.append(f"- [ ] **{title}** — {n} à trancher ({what}) : "
                         f"[ouvrir le lot]({SITE}/corriger.html?lot={quote(name)})")
        lines.append("")
    if n_rel:
        lines += ["## Relations", "", f"- [ ] **{n_rel} relation(s)** tirées des nouvelles enquêtes : "
                  f"[valider ou écarter]({SITE}/valider.html)", ""]
    lines += ["## Pour info", "",
              f"- Ticket détaillé « Curation à faire » (PDF illisibles, articles sans catégorie…) : onglet Issues, étiquette `curation`.",
              f"- [État de la base]({SITE}/etat.html)", "",
              "Ce ticket se ferme tout seul au rappel suivant. Les décisions déjà prises ne sont jamais reproposées."]
    Path(args.out).write_text("\n".join(lines) + "\n", "utf-8")
    print(total)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
