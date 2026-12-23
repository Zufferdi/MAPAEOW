"""Noms des personnes : translittération française en français, anglaise en anglais.

Pour les noms russes, biélorusses, ukrainiens… (écrits en cyrillique à l'origine), l'index
affiche la forme française usuelle en français (Dmitri Outkine, Evgueni Prigojine) et la forme
anglaise usuelle en anglais (Dmitry Utkin, Yevgeny Prigozhin). Ce script propose les deux formes
pour les personnes pas encore vues, sous forme de lot « noms-AAAA-MM-JJ » à accepter sur
corriger.html : l'accepter écrit canonical_name (français) et name_en (anglais) dans
curation/entities_curation.json, et garde l'ancien nom comme variante pour la détection.

Les propositions viennent de Claude (Haiku) avec les règles ci-dessous ; une personne déjà
traitée (cache/names.json) n'est plus reproposée. Sans clé API, rien n'est fait.

    python scripts/propose_names.py [--manual fichier.json] [--seed]
      --manual : propositions écrites à la main {clé: [français, anglais]}
      --seed   : marque toutes les personnes actuelles comme traitées (sans rien proposer)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from datetime import date
from pathlib import Path

import requests

CACHE = Path("cache/names.json")
CORRECTIONS = Path("curation/corrections.json")
CURATION = Path("curation/entities_curation.json")
MODEL = "claude-haiku-4-5-20251001"

SYSTEM = """You transliterate personal names for a bilingual (French / English) investigative index about Russian influence in Africa.
For each person, decide whether the name is originally written in Cyrillic (Russian, Belarusian, Ukrainian, Kazakh…). If not (African, Arab, Malagasy, Western, Chinese names…), answer {"cyrillic": false}.
If it is, give the usual press form in each language, keeping nicknames in quotes and patronymics if present:
- French (usage of Le Monde / AFP): ж→j, ш→ch, щ→chtch, ч→tch, х→kh, ц→ts, у→ou, ю→iou, я→ia, ё→io, й→ï after a vowel, -ий/-ый endings → -i/-y (Dmitri, Valeri, Gorny), г→gu before e/i (Sergueï, Guennadi, Evgueni), с→ss between vowels (Vassiliev), -ин→-ine and -ын→-yne at the end of surnames (Outkine, Prigojine), е after a vowel → ïe (Faddeïev). Usual French first names: Alexandre, Mikhaïl, Iouri, Evgueni, Sergueï, Andreï, Alexeï, Artiom, Timour.
- English (usage of Reuters / BBC): zh, sh, shch, ch, kh, ts, u, yu, ya, yo, initial Ye (Yevgeny), -iy → y (Dmitry, Valery), -yy → y, e after a vowel → ye (Faddeyev).
Belarusians known under their official Belarusian spelling in English (passport, sanctions lists) keep it in English.
Answer with a JSON object {key: {"cyrillic": true, "fr": "...", "en": "..."}} for every input key, and nothing else."""


def load(p, default):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except (FileNotFoundError, ValueError):
        return default


def ask(api_key, payload):
    body = {"model": MODEL, "max_tokens": 4000, "system": SYSTEM,
            "messages": [{"role": "user", "content": json.dumps(payload, ensure_ascii=False)}]}
    headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"}
    for attempt in range(3):
        try:
            r = requests.post("https://api.anthropic.com/v1/messages", headers=headers, json=body, timeout=120)
            r.raise_for_status()
            text = "".join(b.get("text", "") for b in r.json().get("content", []))
            m = re.search(r"\{.*\}", text, re.S)
            return json.loads(m.group(0)) if m else {}
        except Exception as e:  # réseau, JSON invalide
            print(f"  essai {attempt + 1} : {e}")
            time.sleep(5 * (attempt + 1))
    return {}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--manual")
    ap.add_argument("--seed", action="store_true")
    args = ap.parse_args()
    today = date.today().isoformat()
    persons = {e["key"]: e for e in load("data/entities.json", {}).get("entities", []) if e.get("type") == "PERSON"}
    cur = load(CURATION, {})
    cache = load(CACHE, {"done": {}})
    done = cache.setdefault("done", {})

    proposals = {}
    if args.manual:
        proposals = {k: {"fr": v[0], "en": v[1]} for k, v in load(args.manual, {}).items() if k in persons}
    elif not args.seed:
        todo = [k for k in persons if k not in done]
        key = os.environ.get("ANTHROPIC_API_KEY", "")
        if todo and not key:
            print(f"[noms] {len(todo)} personne(s) à traiter, mais ANTHROPIC_API_KEY absente")
            return 0
        for i in range(0, len(todo), 40):
            chunk = todo[i:i + 40]
            res = ask(key, {k: persons[k]["name"] for k in chunk})
            for k in chunk:
                v = res.get(k)
                if isinstance(v, dict):
                    done[k] = today
                    if v.get("cyrillic") and v.get("fr") and v.get("en"):
                        proposals[k] = {"fr": v["fr"].strip(), "en": v["en"].strip()}
    if args.seed:
        for k in persons:
            done.setdefault(k, today)

    cor = load(CORRECTIONS, {"_doc": "", "lots": {}})
    known = {p["id"] for lot in cor.get("lots", {}).values() for p in lot.get("proposals", [])}
    props = []
    for k, v in proposals.items():
        e = persons[k]
        c = cur.get(k) if isinstance(cur.get(k), dict) else {}
        fr_now, en_now = e["name"], e.get("name_en") or e["name"]
        if v["fr"] == fr_now and v["en"] == en_now:
            done[k] = today
            continue
        pid = f"nom-{k}"
        if pid in known:
            continue
        aliases = list(dict.fromkeys([*(c.get("aliases") or []), *[n for n in (fr_now, en_now) if n not in (v["fr"], v["en"])]]))
        ops = [{"file": str(CURATION), "path": [k, "canonical_name"], "set": v["fr"]},
               {"file": str(CURATION), "path": [k, "name_en"], "set": v["en"]}]
        if aliases != (c.get("aliases") or []):
            ops.append({"file": str(CURATION), "path": [k, "aliases"], "set": aliases})
        props.append({
            "id": pid, "cat": "Noms", "title": fr_now,
            "before": f"FR : {fr_now}\nEN : {en_now}",
            "after": f"FR : {v['fr']}\nEN : {v['en']}",
            "why": "Translittération usuelle en français (presse française) et en anglais (presse anglophone). "
                   "L'ancien nom reste reconnu dans les enquêtes.",
            "status": "proposed", "ops": ops, "_n": -e.get("count", 0),
        })
        done[k] = today
    props.sort(key=lambda p: p.pop("_n"))
    if props:
        cor.setdefault("lots", {}).setdefault(f"noms-{today}", {"proposals": []})["proposals"].extend(props)   # même jour : on complète le lot
        CORRECTIONS.write_text(json.dumps(cor, ensure_ascii=False, indent=2) + "\n", "utf-8")
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True), "utf-8")
    print(f"✓ noms : {len(props)} proposition(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
