"""Version anglaise de la carte : noms de lieux, noms de pays et notes éditoriales.

Après le pipeline, ajoute à data/data.json (name_en, country_en des lieux) et à
data/entities.json (notes_en des entités, place_en des lieux co-mentionnés) les
traductions anglaises. Ce qui manque est traduit par Claude Haiku puis gardé dans
cache/translations_en.json : chaque texte n'est traduit qu'une fois, et une note
modifiée en français est retraduite.

Sans clé API (ANTHROPIC_API_KEY), le script applique seulement le cache.

    python scripts/translate_en.py [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

import requests

API_URL = "https://api.anthropic.com/v1/messages"
API_VERSION = "2023-06-01"
MODEL = "claude-haiku-4-5-20251001"
CACHE = Path("cache/translations_en.json")
BATCH = 40

SYSTEM = {
    "names": (
        "You translate place and country names from French to English for a map of investigations. "
        "Return the usual English name (exonym) used by English-language media: Moscou -> Moscow, "
        "Alger -> Algiers, République centrafricaine -> Central African Republic, Pékin -> Beijing. "
        "If the name is the same in English, return it unchanged. Never add explanations. "
        "Answer with a JSON object mapping each input string to its English name, and nothing else."
    ),
    "notes": (
        "You translate short editorial notes from French to English for an investigative-journalism index "
        "about Russian influence and the Wagner Group / Africa Corps. Translate faithfully and concisely: "
        "keep every fact, hedge and attribution (\"selon l'enquête\" -> \"according to the investigation\"), "
        "add nothing, keep names, acronyms and dates. Use standard English spellings of transliterated "
        "Russian names (Evgueni Prigojine -> Yevgeny Prigozhin). "
        "Answer with a JSON object mapping each input key to its English translation, and nothing else."
    ),
    "entities": (
        "You give the English name of people and organisations for an investigative-journalism index about "
        "Russian influence (Wagner Group, Africa Corps) in Africa. Return the name English-language media use: "
        "standard transliteration for Russian names (Evgueni Prigojine -> Yevgeny Prigozhin), the usual English "
        "name of institutions (Ministère de la Défense (Russie) -> Ministry of Defence (Russia), Forces armées "
        "maliennes -> Malian Armed Forces). Keep proper names of companies, media and parties unchanged "
        "(Lobaye Invest, Afrique Media), and keep acronyms. If the name is already English or unchanged in "
        "English, return it unchanged. Never add explanations. "
        "Answer with a JSON object mapping each input key to the English name, and nothing else."
    ),
}


def call(api_key: str, system: str, payload: dict) -> dict:
    body = {
        "model": MODEL,
        "max_tokens": 4000,
        "system": system,
        "messages": [{"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
    }
    headers = {"x-api-key": api_key, "anthropic-version": API_VERSION, "content-type": "application/json"}
    for attempt in range(4):
        try:
            r = requests.post(API_URL, headers=headers, json=body, timeout=120)
            if r.status_code in (429, 529):
                time.sleep(10 * (attempt + 1))
                continue
            r.raise_for_status()
            text = "".join(b.get("text", "") for b in r.json().get("content", []))
            m = re.search(r"\{.*\}", text, re.S)
            return json.loads(m.group(0)) if m else {}
        except Exception as e:  # réseau, JSON invalide…
            print(f"  essai {attempt + 1} : {e}", flush=True)
            time.sleep(3 * (attempt + 1))
    return {}


def batched(items: list, n: int):
    for i in range(0, len(items), n):
        yield items[i:i + n]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="n'appelle pas l'API, applique le cache")
    args = ap.parse_args()

    data = json.loads(Path("data/data.json").read_text("utf-8"))
    ents_doc = json.loads(Path("data/entities.json").read_text("utf-8"))
    entities = ents_doc.get("entities", [])
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    names = cache.setdefault("names", {})   # nom FR (lieu ou pays) -> nom EN
    notes = cache.setdefault("notes", {})   # clé d'entité -> {"fr": note, "en": traduction}
    enames = cache.setdefault("entity_names", {})   # clé d'entité -> {"fr": nom, "en": nom anglais}

    wanted_names = set()
    for p in data.get("places", []):
        wanted_names.add(p["name"])
        if p.get("country") and p["country"] != "—":
            wanted_names.add(p["country"])
    for e in entities:
        for cp in e.get("co_places", []):
            wanted_names.add(cp["place"])
    missing_names = sorted(n for n in wanted_names if n not in names)
    missing_notes = [e["key"] for e in entities
                     if e.get("notes") and notes.get(e["key"], {}).get("fr") != e["notes"]]
    # Noms d'entités sans nom anglais curé (name_en de curation/entities_curation.json)
    missing_enames = [e["key"] for e in entities
                      if not e.get("name_en") and enames.get(e["key"], {}).get("fr") != e["name"]]

    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    print(f"[en] à traduire : {len(missing_names)} noms, {len(missing_notes)} notes, {len(missing_enames)} noms d'entités")
    if (missing_names or missing_notes or missing_enames) and (args.dry_run or not api_key):
        print("[en] pas d'appel API (" + ("--dry-run" if args.dry_run else "ANTHROPIC_API_KEY absente")
              + ") : seul le cache est appliqué")
    elif missing_names or missing_notes or missing_enames:
        by_key_n = {e["key"]: e for e in entities}
        for chunk in batched(missing_enames, BATCH * 2):
            res = call(api_key, SYSTEM["entities"], {k: by_key_n[k]["name"] for k in chunk})
            for k in chunk:
                v = res.get(k)
                if isinstance(v, str) and v.strip():
                    enames[k] = {"fr": by_key_n[k]["name"], "en": v.strip()}
        for chunk in batched(missing_names, BATCH * 2):
            res = call(api_key, SYSTEM["names"], {n: n for n in chunk})
            for n in chunk:
                v = res.get(n)
                if isinstance(v, str) and v.strip():
                    names[n] = v.strip()
        by_key = {e["key"]: e for e in entities}
        for chunk in batched(missing_notes, BATCH):
            res = call(api_key, SYSTEM["notes"], {k: by_key[k]["notes"] for k in chunk})
            for k in chunk:
                v = res.get(k)
                if isinstance(v, str) and v.strip():
                    notes[k] = {"fr": by_key[k]["notes"], "en": v.strip()}
        CACHE.parent.mkdir(exist_ok=True)
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True), "utf-8")

    # Application
    for p in data.get("places", []):
        p["name_en"] = names.get(p["name"], p["name"])
        if p.get("country") and p["country"] != "—":
            p["country_en"] = names.get(p["country"], p["country"])
    n_notes = 0
    for e in entities:
        t = notes.get(e["key"])
        if e.get("notes") and t and t.get("fr") == e["notes"]:
            e["notes_en"] = t["en"]
            n_notes += 1
        else:
            e.pop("notes_en", None)
        for cp in e.get("co_places", []):
            cp["place_en"] = names.get(cp["place"], cp["place"])
        tn = enames.get(e["key"])
        # Ignore une « traduction » qui ne fait qu'ajouter une forme juridique (Concord Catering → … LLC)
        added = tn["en"][len(e["name"]):].strip(" ,.").upper() if tn and tn["en"].startswith(e["name"]) else None
        if added in ("LLC", "LTD", "JSC", "OOO", "SA", "SARL", "INC"):
            tn = None
        if not e.get("name_en") and tn and tn.get("fr") == e["name"] and tn["en"] != e["name"]:
            e["name_en"] = tn["en"]
    Path("data/data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), "utf-8")
    Path("data/entities.json").write_text(json.dumps(ents_doc, ensure_ascii=False, indent=2), "utf-8")
    left_names = sum(1 for n in wanted_names if n not in names)
    print(f"[en] appliqué : {len(wanted_names) - left_names}/{len(wanted_names)} noms, "
          f"{n_notes}/{sum(1 for e in entities if e.get('notes'))} notes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
