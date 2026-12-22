"""Propose des relations entre entités à partir des enquêtes (Claude), pour validation.

Repère dans les enquêtes d'une série les phrases où apparaissent au moins deux
entités de l'index, puis demande à Claude quelles relations ces phrases établissent,
parmi les types définis dans curation/relations.json. Les propositions sont ajoutées à
curation/relations.json avec le statut « proposed » : rien n'est publié avant validation.

    python scripts/extract_relations.py --series "Madagascar" [--prefix mdg] [--dry-run]

--series : mot ou expression qui sélectionne les enquêtes (titre ou texte),
ou « toutes » : toutes les enquêtes qui n'ont encore aucune relation.
Une version par enquête est lue (anglais de préférence). Les relations déjà
présentes (même source, type, cible), y compris écartées, ne sont pas reproposées.
"""
from __future__ import annotations

import argparse
import html as html_module
import json
import os
import re
import sys
import time
from pathlib import Path

import requests

API_URL = "https://api.anthropic.com/v1/messages"
MODEL = "claude-sonnet-4-6"
BATCH = 30

SYSTEM = """Tu aides une rédaction d'investigation à relier des entités (personnes, organisations).
On te donne des phrases numérotées tirées de ses enquêtes publiées, avec les entités repérées dans
chaque phrase (par leur clé), et une liste fermée de types de relation.
Règles strictes :
- Ne propose une relation que si la phrase l'établit explicitement. Pas de déduction, pas de
  connaissance extérieure, pas de relation « probable ».
- Source et cible doivent être des clés présentes dans la phrase indiquée.
- Une simple co-mention (deux noms dans la même phrase) n'est pas une relation.
- Ne relie jamais une victime, un témoin, une recrue ou une source à une organisation.
- Indique une période seulement si la phrase la donne (année, « depuis 2023 »…), sinon "".
Réponds uniquement avec un tableau JSON : [{"sentence": n, "source": "clé", "type": "type",
"target": "clé", "period": ""}]. Tableau vide s'il n'y a rien de sûr."""


def clean(s: str) -> str:
    s = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", s, flags=re.S)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html_module.unescape(s)).strip()


def entity_matcher(entities: list[dict], curation: dict):
    names = {}
    for e in entities:
        vs = {e["name"], e.get("name_en") or "", e["key"]}
        c = curation.get(e["key"]) if isinstance(curation.get(e["key"]), dict) else {}
        vs |= set(c.get("aliases", []))
        for v in vs:
            v = re.sub(r"\s*\(.*?\)", "", v).strip()
            if len(v) >= 3:
                names[v.lower()] = e["key"]
    rx = re.compile(r"(?<!\w)(" + "|".join(re.escape(x) for x in sorted(names, key=len, reverse=True)) + r")(?!\w)", re.I)
    return names, rx


DRIVE_RE = re.compile(r"drive\.google\.com/(?:file/d/|open\?id=)([\w-]{20,})")
SITE_PDF_RE = re.compile(r'href="(https://alleyesonwagner\.org/wp-content/uploads/[^"]+?\.pdf)"', re.I)
ALL = {"*", "toutes", "all", "tout"}


def series_sentences(series: str, covered_groups: set | None = None) -> list[dict]:
    """Phrases reliant ≥ 2 entités. series : mot-clé (titre ou texte), ou « toutes » pour
    toutes les enquêtes qui n'ont encore aucune relation. Rapports PDF liés compris."""
    posts = json.loads(Path("cache/articles.json").read_text("utf-8"))
    reports = json.loads(Path("cache/reports.json").read_text("utf-8")) if Path("cache/reports.json").exists() else {}
    arts = {a["id"]: a for a in json.loads(Path("data/data.json").read_text("utf-8"))["articles"]}
    entities = json.loads(Path("data/entities.json").read_text("utf-8"))["entities"]
    curation = json.loads(Path("curation/entities_curation.json").read_text("utf-8"))
    names, rx = entity_matcher(entities, curation)
    q = series.lower()
    groups: dict[str, list] = {}
    for p in posts:
        a = arts.get(p.get("slug"))
        if not a:
            continue
        text = clean(p["content"]["rendered"])
        if q in ALL:
            if (a.get("group") or a["id"]) in (covered_groups or set()):
                continue
        elif q not in text.lower() and q not in a["title"].lower():
            continue
        groups.setdefault(a.get("group") or a["id"], []).append((a, text))
    out = []
    for versions in groups.values():
        versions.sort(key=lambda v: {"en": 0, "fr": 1}.get(v[0]["lang"], 2))
        a, text = versions[0]
        post = next(p for p in posts if p.get("slug") == a["id"])
        docs = [("article", text)]
        html_src = post["content"]["rendered"]
        for fid in dict.fromkeys(DRIVE_RE.findall(html_src) + [html_module.unescape(u) for u in SITE_PDF_RE.findall(html_src)]):
            t = (reports.get(fid) or {}).get("text") or ""
            if t.strip():
                docs.append(("pdf", re.sub(r"\s+", " ", t)))
        seen = set()
        for kind, body in docs:
            for s in re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Þ“\"«])", body):
                keys = []
                for m in rx.finditer(s):
                    k = names[m.group(1).lower()]
                    if k not in keys:
                        keys.append(k)
                if len(keys) >= 2 and len(s) < 800 and s[:100] not in seen:
                    seen.add(s[:100])
                    out.append({"article": a["id"], "entities": keys, "s": s, "kind": kind})
    return out


def ask(api_key: str, types: dict, batch: list[dict], offset: int) -> list[dict]:
    lines = ["Types : " + ", ".join(f"{k} ({v['fr']})" for k, v in types.items()), ""]
    for i, s in enumerate(batch):
        lines.append(f"[{offset + i}] entités : {', '.join(s['entities'])}\n{s['s']}")
    body = {"model": MODEL, "max_tokens": 4000, "system": SYSTEM,
            "messages": [{"role": "user", "content": "\n".join(lines)}]}
    headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"}
    for attempt in range(4):
        try:
            r = requests.post(API_URL, headers=headers, json=body, timeout=180)
            if r.status_code in (429, 529):
                time.sleep(15 * (attempt + 1))
                continue
            r.raise_for_status()
            text = "".join(b.get("text", "") for b in r.json().get("content", []))
            m = re.search(r"\[.*\]", text, re.S)
            return json.loads(m.group(0)) if m else []
        except Exception as e:
            print(f"  essai {attempt + 1} : {e}")
            time.sleep(5)
    return []


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--series", required=True)
    ap.add_argument("--prefix", default="rel", help="préfixe des identifiants (ex. mdg → mdg-001)")
    ap.add_argument("--dry-run", action="store_true", help="liste les phrases sans appeler Claude")
    args = ap.parse_args()

    doc = json.loads(Path("curation/relations.json").read_text("utf-8"))
    types, rels = doc["types"], doc["relations"]
    covered = None
    if args.series.lower() in ALL:
        arts = {a["id"]: a for a in json.loads(Path("data/data.json").read_text("utf-8"))["articles"]}
        covered = {(arts[r["article"]].get("group") or r["article"]) for r in rels if r.get("article") in arts}
    sentences = series_sentences(args.series.lower() if args.series.lower() in ALL else args.series, covered)
    print(f"[relations] {len(sentences)} phrases relient au moins deux entités")
    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if args.dry_run or not api_key:
        print("[relations] pas d'appel à Claude (" + ("--dry-run" if args.dry_run else "clé API absente") + ")")
        return 0

    seen = {(r["source"], r["type"], r["target"]) for r in rels}
    n = sum(1 for r in rels if r["id"].startswith(args.prefix + "-"))
    added = 0
    for start in range(0, len(sentences), BATCH):
        batch = sentences[start:start + BATCH]
        for p in ask(api_key, types, batch, start):
            i = p.get("sentence")
            if not isinstance(i, int) or not (start <= i < start + len(batch)):
                continue
            s = sentences[i]
            src, typ, tgt = p.get("source"), p.get("type"), p.get("target")
            if typ not in types or src not in s["entities"] or tgt not in s["entities"] or src == tgt:
                continue
            if (src, typ, tgt) in seen:
                continue
            seen.add((src, typ, tgt))
            n += 1
            added += 1
            ev = s["s"] if len(s["s"]) <= 420 else s["s"][:417].rsplit(" ", 1)[0] + "…"
            rel = {"id": f"{args.prefix}-{n:03d}", "source": src, "type": typ, "target": tgt,
                   "period": p.get("period") or "", "article": s["article"], "evidence": ev,
                   "status": "proposed", "by": "claude"}
            if s.get("kind") == "pdf":
                rel["from"] = "rapport PDF"
            rels.append(rel)
    Path("curation/relations.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2), "utf-8")
    print(f"[relations] {added} relation(s) proposée(s) ajoutée(s) à curation/relations.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
