"""
Outils partagés sur le texte du corpus (articles + rapports PDF en cache).
===========================================================================

- clean_report_text : prépare le texte d'un PDF avant extraction (utilisé par
  scripts/pipeline.py) : ignore les rapports en allemand et retire les listes
  nominatives (nom + date de naissance + âge), comme la liste des recrues
  africaines du rapport « Le business du désespoir ».
- load_corpus / find_passages : retrouvent, dans le texte intégral, les passages
  qui citent un lieu ou une entité (utilisé par les scripts de résumés).

Sans dépendance lourde (pas de spaCy) : importable par tous les scripts.
"""

from __future__ import annotations

import ast
import html
import json
import re
from pathlib import Path

ARTICLES_CACHE = Path("cache/articles.json")
REPORTS_CACHE = Path("cache/reports.json")

# Listes nominatives : « Prénom Nom 13/10/1993 32 » (date de naissance + âge).
NOMINATIVE_LIST_RE = re.compile(
    r"(?:[A-ZÀ-ÖØ-Þ][\w'’.-]*\s+){1,7}\d{1,2}/\d{1,2}/(?:19|20)\d{2}\s+\d{1,3}\b"
)
# Rapports en allemand : aucun modèle spaCy allemand n'est chargé, le NER n'y produit
# que des fragments. Ces rapports traduisent des enquêtes déjà publiées en FR/EN.
GERMAN_STOPWORDS = {"der", "die", "das", "und", "nicht", "mit", "auf", "wurde", "sich", "eine", "einer", "dass"}


def is_german(text: str) -> bool:
    words = re.findall(r"[a-zäöüß]+", text[:20000].lower())
    if len(words) < 200:
        return False
    return sum(w in GERMAN_STOPWORDS for w in words) / len(words) > 0.06


def clean_report_text(text: str) -> str:
    """Ignore les rapports en allemand et retire les listes nominatives."""
    if not text or is_german(text):
        return ""
    return NOMINATIVE_LIST_RE.sub(" ", text)


def _html_to_text(value) -> str:
    if isinstance(value, dict):
        value = value.get("rendered", "")
    elif isinstance(value, str) and value.startswith("{"):
        try:
            value = ast.literal_eval(value).get("rendered", "")
        except Exception:
            pass
    value = re.sub(r"<[^>]+>", " ", value or "")
    return re.sub(r"\s+", " ", html.unescape(value)).strip()


def load_corpus() -> dict[str, str]:
    """slug d'article -> texte intégral (article + rapports PDF liés, nettoyés)."""
    corpus: dict[str, str] = {}
    if ARTICLES_CACHE.exists():
        for post in json.loads(ARTICLES_CACHE.read_text("utf-8")):
            corpus[post.get("slug", "")] = _html_to_text(post.get("content", ""))
    if REPORTS_CACHE.exists():
        for rep in json.loads(REPORTS_CACHE.read_text("utf-8")).values():
            slug = rep.get("article_slug")
            text = clean_report_text(rep.get("text", ""))
            if slug and text:
                corpus[slug] = corpus.get(slug, "") + " " + re.sub(r"\s+", " ", text)
    return corpus


def find_passages(corpus: dict[str, str], slugs: list[str], names: list[str],
                  max_passages: int = 8, width: int = 300) -> list[tuple[str, str]]:
    """Passages (slug, extrait) des articles `slugs` qui citent l'un des `names`.
    Un passage par occurrence, sans doublon, au plus `max_passages`."""
    patterns = [re.compile(r"(?<!\w)" + re.escape(n) + r"(?!\w)", re.I)
                for n in sorted({n for n in names if n and len(n) >= 3}, key=len, reverse=True)]
    out: list[tuple[str, str]] = []
    seen: set[str] = set()
    for slug in slugs:
        text = corpus.get(slug, "")
        for pat in patterns:
            for m in pat.finditer(text):
                start, end = max(0, m.start() - width), min(len(text), m.end() + width)
                snippet = text[start:end]
                sig = snippet[width - 30:width + 30].lower()
                if sig in seen:
                    continue
                seen.add(sig)
                out.append((slug, ("…" if start else "") + snippet + ("…" if end < len(text) else "")))
                if len(out) >= max_passages:
                    return out
                break  # une occurrence par nom et par article suffit
    return out
