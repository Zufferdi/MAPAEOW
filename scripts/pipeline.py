#!/usr/bin/env python3
"""
INPACT Investigation Mapper — Pipeline d'extraction
====================================================

Récupère les articles via l'API REST WordPress.com,
extrait les lieux mentionnés (NER multilingue FR/EN/RU/AR),
les géocode via Nominatim, applique 3 filtres automatiques anti-bruit,
et produit `data/data.json`.

Usage :
    python scripts/pipeline.py
    python scripts/pipeline.py --refresh           # ignore le cache d'articles
    python scripts/pipeline.py --regeocode         # ré-interroge Nominatim
    python scripts/pipeline.py --min-mentions 1    # garder même les lieux mentionnés 1× (par défaut 2)
    python scripts/pipeline.py --no-prefix-filter  # désactive le filtre rues/bâtiments
    python scripts/pipeline.py --no-type-filter    # désactive le filtre par type Nominatim
"""

from __future__ import annotations

import argparse
import html as html_module
import io
import json
import os
import re
import sys
import time
import unicodedata
from dataclasses import dataclass, field, asdict
from pathlib import Path

import requests
from bs4 import BeautifulSoup
from tqdm import tqdm

from passages import clean_report_text  # garde-fous : rapports en allemand, listes nominatives
from translations import group_translations

# ----------------------------------------------------------------------
# Config
# ----------------------------------------------------------------------
# Adresse officielle de l'API, annoncée par le site (en-tête Link: <…/wp-json/>)
WP_API_BASE = "https://alleyesonwagner.org/wp-json/wp/v2"
USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
NOMINATIM_DELAY = 1.1
# La politique d'usage de Nominatim exige un User-Agent qui identifie l'application
# (pas un navigateur générique). Distinct de USER_AGENT, utilisé pour le site WordPress.
NOMINATIM_USER_AGENT = "MAPAEOW/1.0 (+https://github.com/Zufferdi/MAPAEOW)"
NOMINATIM_MAX_FAILURES = 5   # échecs consécutifs avant de considérer Nominatim indisponible
# Garde-fou : on ne publie pas si la carte ou l'index perd brutalement de sa substance.
MAX_DROP_RATIO = 0.30        # baisse maximale tolérée d'un run à l'autre (30 %)
HTTP_TIMEOUT = 30
# Rythme d'appel au site WordPress : l'hébergeur accepte moins de 2 requêtes/s.
# On reste à 1 requête/s maximum, avec une marge de sécurité.
WP_MIN_INTERVAL = 1.0      # secondes minimum entre deux requêtes vers le site
WP_MAX_RETRIES = 4         # nouvelles tentatives sur 429 / 503 / erreur réseau
MIN_PLACE_LEN = 3
MAX_PLACE_LEN = 60

CACHE_DIR = Path("cache")
ARTICLES_CACHE = CACHE_DIR / "articles.json"
GEOCODE_CACHE = CACHE_DIR / "geocode.json"
CATEGORIES_CACHE = CACHE_DIR / "categories.json"
REPORTS_CACHE = CACHE_DIR / "reports.json"  # texte extrait des PDFs Google Drive
ALIASES_FILE = Path("curation/place_aliases.json")
OUTPUT_FILE = Path("data/data.json")

# Regex pour détecter les liens Google Drive dans le HTML des articles
# Match : /file/d/{ID}/view, /file/d/{ID}/edit, /open?id={ID}, /uc?id={ID}
DRIVE_LINK_RE = re.compile(
    r"drive\.google\.com/(?:file/d/|open\?id=|uc\?(?:export=download&)?id=)([a-zA-Z0-9_-]{20,})"
)
MAX_PDF_SIZE = 50 * 1024 * 1024  # 50 Mo : sécurité contre PDFs énormes

# ----------------------------------------------------------------------
# Filtres anti-bruit
# ----------------------------------------------------------------------
# Préfixes typiques de noms qui ne sont pas des "lieux d'enquête" pertinents.
STREET_BUILDING_PREFIXES = (
    # rues
    "rue ", "avenue ", "boulevard ", "place ", "impasse ", "allée ", "allee ",
    "chemin ", "quai ", "route ", "voie ", "cours ", "sentier ",
    "street ", "road ", "square ", "lane ",
    "calle ", "plaza ", "avenida ",
    "улица ", "проспект ", "площадь ",  # russe
    # bâtiments
    "hôtel ", "hotel ", "palais ", "palace ", "stade ", "stadium ",
    "aéroport ", "airport ", "gare ", "station ", "ambassade ", "embassy ",
    "musée ", "museum ", "tour ", "cathédrale ", "cathedral ", "mosquée ", "mosque ",
    "université ", "university ", "lycée ", "collège ",
    "restaurant ", "café ", "bar ", "club ",
    "monsieur ", "madame ", "saint-", "sainte-",  # noms propres mal taggés
)

# Types Nominatim qu'on garde (les autres = filtrés)
# Liste basée sur la doc Nominatim : https://nominatim.org/release-docs/develop/api/Output/
ALLOWED_NOMINATIM_TYPES = {
    # places (le plus important)
    "country", "state", "region", "province", "county", "district",
    "city", "town", "village", "municipality", "island", "archipelago",
    # Exclus volontairement : hamlet, neighbourhood, suburb, quarter, borough, locality.
    # Sur la carte, ces types n'ont produit que des erreurs (« la Terre » -> hameau de
    # Charente-Maritime, « La Chine » -> hameau breton, « l'Europe » -> quartier de Dinan,
    # « Ndanga » -> faubourg angolais). Un vrai lieu de ce type passe par un override.
    "continent", "ocean", "sea", "bay",
    # boundary
    "administrative", "national_park", "protected_area",
    # natural / désigné mais utile pour zones de conflit
    "peak", "mountain_range", "desert", "plateau", "valley",
}

# Catégories blacklist par défaut (organisations, médias, mois...)
DEFAULT_BLACKLIST = {
    "africa corps", "wagner", "africa", "wagner group", "afrique", "europe",
    "ouest", "est", "nord", "sud", "north", "south", "east", "west",
    "occident", "occidentaux", "western", "europeans",
    "facebook", "twitter", "x", "instagram", "telegram", "tiktok", "youtube",
    "afp", "reuters", "ap", "rfi", "tass",
    "ue", "ua", "un", "onu", "otan", "nato", "eu", "cedeao", "ecowas",
    "minusma", "fla", "jnim", "famas", "fama", "is", "is-s", "iss", "aqim",
    "google", "openstreetmap", "osm",
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
    "россия", "сша", "запад", "европа", "африка", "восток",
    "روسيا", "أمريكا", "أفريقيا",
}

DEFAULT_ALIASES = {
    "Sevare": "Sévaré",
    "Severe": "Sévaré",
    "Bamako Mali": "Bamako",
    "Tin-Zaouatene": "Tin Zaouaten",
    "Tin Zaouatene": "Tin Zaouaten",
    "Côte-d'Ivoire": "Côte d'Ivoire",
    "Cote d'Ivoire": "Côte d'Ivoire",
    "Cote-d'Ivoire": "Côte d'Ivoire",
    "Russian Federation": "Russie",
    "Russia": "Russie",
    "Россия": "Russie",
    "Москва": "Moscou",
    "Moscow": "Moscou",
    "Алабуга": "Alabuga",
    "Burkina-Faso": "Burkina Faso",
    "République du Mali": "Mali",
    "République du Niger": "Niger",
}

# ----------------------------------------------------------------------
# Modèles
# ----------------------------------------------------------------------
@dataclass
class Article:
    id: str
    title: str
    url: str
    date: str
    category: str
    lang: str
    excerpt: str
    group: str = ""   # id commun aux traductions d'une même enquête (scripts/translations.py)
    image: str = ""   # image principale de l'article (fournie par le site)
    text: str = ""
    # Source hors site (livre) : métadonnées publiques ; vide pour les articles du site
    source: dict = field(default_factory=dict)

    def to_public(self) -> dict:
        d = asdict(self)
        d.pop("text", None)
        if not d.get("source"):
            d.pop("source", None)
        return d


@dataclass
class Place:
    id: str
    name: str
    country: str
    lat: float
    lng: float
    articles: list[str] = field(default_factory=list)
    core: list[str] = field(default_factory=list)   # enquêtes centrées sur ce lieu (voir mark_core_articles)


# ----------------------------------------------------------------------
# WP REST API
# ----------------------------------------------------------------------
_wp_last_request = 0.0


class WPUnavailable(Exception):
    """Le site n'a pas renvoyé de JSON (filtre de sécurité, page d'accueil servie à la place…)."""


def wp_json(r: requests.Response):
    """Décode la réponse JSON de l'API, ou lève WPUnavailable si le site a renvoyé autre chose."""
    ctype = r.headers.get("content-type", "")
    if "json" not in ctype.lower():
        raise WPUnavailable(f"réponse non-JSON (HTTP {r.status_code}, {ctype or 'type inconnu'}), "
                            f"début : {r.text[:120]!r}")
    return r.json()


def wp_get(path: str, params: dict) -> requests.Response:
    """GET vers l'API WordPress, limité à 1 requête/s.

    Toutes les requêtes vers le site passent par ici. En cas de 429 (trop de
    requêtes) ou 503 (service indisponible), on attend le délai Retry-After du
    serveur (ou un délai croissant) puis on réessaie, sans jamais accélérer.
    """
    global _wp_last_request
    delay = 5.0
    for attempt in range(WP_MAX_RETRIES + 1):
        wait = WP_MIN_INTERVAL - (time.monotonic() - _wp_last_request)
        if wait > 0:
            time.sleep(wait)
        _wp_last_request = time.monotonic()
        try:
            r = requests.get(
                f"{WP_API_BASE}/{path}",
                params=params,
                headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
                timeout=HTTP_TIMEOUT,
            )
        except requests.RequestException as e:
            if attempt == WP_MAX_RETRIES:
                raise WPUnavailable(f"site injoignable ({e})")
            print(f"  [wp] erreur réseau ({e}), nouvelle tentative dans {delay:.0f} s")
            time.sleep(delay)
            delay *= 2
            continue
        if r.status_code in (429, 503) and attempt < WP_MAX_RETRIES:
            retry_after = r.headers.get("Retry-After", "")
            pause = float(retry_after) if retry_after.isdigit() else delay
            print(f"  [wp] {r.status_code} reçu, pause de {pause:.0f} s avant nouvelle tentative")
            time.sleep(pause)
            delay *= 2
            continue
        return r
    return r


def fetch_categories() -> dict[int, str]:
    cats = {}
    page = 1
    while True:
        # Pas de _fields : le proxy du site renvoie sa page d'accueil (HTML)
        # pour certaines listes de champs. On filtre les champs ici.
        r = wp_get("categories", {"per_page": 20, "page": page})
        if r.status_code == 400:
            break
        if r.status_code != 200:
            # 403 (filtre de sécurité du site), 429, 5xx : on garde les articles en cache
            raise WPUnavailable(f"le site a répondu HTTP {r.status_code}")
        batch = wp_json(r)
        if not batch:
            break
        for c in batch:
            cats[c["id"]] = html_module.unescape(c["name"])
        if len(batch) < 20:
            break
        page += 1
    CACHE_DIR.mkdir(exist_ok=True)
    CATEGORIES_CACHE.write_text(json.dumps(cats, ensure_ascii=False), "utf-8")
    return cats


def categories_fallback(raw_posts: list[dict]) -> dict[int, str]:
    """Catégories sans appeler le site : cache, sinon reconstruites depuis data/data.json."""
    if CATEGORIES_CACHE.exists():
        return {int(k): v for k, v in json.loads(CATEGORIES_CACHE.read_text("utf-8")).items()}
    cats: dict[int, str] = {}
    if OUTPUT_FILE.exists():
        by_slug = {a["id"]: a.get("category") for a in json.loads(OUTPUT_FILE.read_text("utf-8")).get("articles", [])}
        for p in raw_posts:
            ids = p.get("categories") or []
            if ids and by_slug.get(p.get("slug")):
                cats.setdefault(ids[0], by_slug[p["slug"]])
    return cats


POST_FIELDS = ("id", "date", "modified", "link", "slug", "title", "categories", "content", "excerpt",
               "jetpack_featured_media_url")


def fetch_all_posts(cache_articles: bool) -> list[dict]:
    if cache_articles and ARTICLES_CACHE.exists():
        print(f"[cache] {ARTICLES_CACHE} chargé")
        return json.loads(ARTICLES_CACHE.read_text("utf-8"))

    posts = []
    page = 1
    print(f"[wp] récupération des articles depuis {WP_API_BASE}/posts")
    while True:
        # Pas de _fields (voir fetch_categories) : on garde les champs utiles ici.
        r = wp_get("posts", {"per_page": 20, "page": page})
        if r.status_code == 400:
            break
        if r.status_code != 200:
            # 403 (filtre de sécurité du site), 429, 5xx : on garde les articles en cache
            raise WPUnavailable(f"le site a répondu HTTP {r.status_code}")
        batch = wp_json(r)
        if not batch:
            break
        posts.extend({k: b[k] for k in POST_FIELDS if k in b} for b in batch)
        print(f"  page {page} : {len(batch)} articles (cumul {len(posts)})")
        if len(batch) < 20:
            break
        page += 1

    # Garde-fou : une liste plus courte que le cache = réponse partielle du site
    if ARTICLES_CACHE.exists():
        n_old = len(json.loads(ARTICLES_CACHE.read_text("utf-8")))
        if len(posts) < n_old:
            raise WPUnavailable(f"{len(posts)} articles reçus contre {n_old} en cache")
    CACHE_DIR.mkdir(exist_ok=True)
    ARTICLES_CACHE.write_text(json.dumps(posts, ensure_ascii=False), "utf-8")
    return posts
    

UNCATEGORIZED = {"Non classé", "Uncategorized", "Без рубрики", "—"}
ARTICLE_CATEGORIES_FILE = Path(__file__).resolve().parent.parent / "curation" / "article_categories.json"


def fill_missing_categories(articles: list) -> int:
    """Article « Non classé » : catégorie d'une de ses traductions, sinon celle de
    curation/article_categories.json (slug → catégorie). Retourne le nombre encore non classés."""
    by_group: dict[str, list] = {}
    for a in articles:
        by_group.setdefault(a.group or a.id, []).append(a)
    manual = {}
    if ARTICLE_CATEGORIES_FILE.exists():
        manual = {k: v for k, v in json.loads(ARTICLE_CATEGORIES_FILE.read_text("utf-8")).items()
                  if not k.startswith("_")}
    left = 0
    for a in articles:
        if a.id in manual:
            a.category = manual[a.id]
            continue
        if a.category not in UNCATEGORIZED:
            continue
        other = next((m.category for m in by_group[a.group or a.id] if m.category not in UNCATEGORIZED), None)
        if other:
            a.category = other
        else:
            left += 1
    return left


CONTENT_IMG_RE = re.compile(r'<img[^>]+src="(https?://[^"]+?\.(?:jpe?g|png|webp))[^"]*"', re.I)


def article_image(post: dict, content_html: str) -> str:
    """Image de l'article : image principale déclarée, sinon première image du contenu."""
    featured = (post.get("jetpack_featured_media_url") or "").strip()
    if featured:
        return featured
    for src in CONTENT_IMG_RE.findall(content_html or ""):
        if "emoji" not in src and "gravatar" not in src:
            return src
    return ""


CORE_MIN_MENTIONS = 5


# ----------------------------------------------------------------------
# Sources hors site : le livre « La Méthode Wagner » (sources/*.json)
# ----------------------------------------------------------------------
SOURCES_DIR = Path(__file__).resolve().parent.parent / "sources"


def load_book_sources() -> tuple[list, dict]:
    """Chapitres de livre, sous forme d'articles sans texte, et leurs mentions déjà
    extraites (scripts/build_book_source.py). Le texte du livre n'est pas dans le dépôt."""
    arts, mentions = [], {}
    for f in sorted(SOURCES_DIR.glob("*.json")):
        doc = json.loads(f.read_text("utf-8"))
        book = doc.get("book") or {}
        for ch in doc.get("chapters", []):
            a, b = ch["pages"]
            kind = book.get("type", "livre")
            src = {"type": kind, "book": book["id"], "book_title": book["title"],
                   "authors": book.get("authors", []), "publisher": book.get("publisher", ""),
                   "chapter": ch["title"], "part": ch.get("part", ""), "pages": f"{a}–{b}"}
            if kind == "onu":
                # Rapport de l'ONU : public ; pages où chaque lieu / acteur apparaît, pour y renvoyer
                src.update({"symbol": book.get("symbol", ""), "pdf": book.get("pdf", ""),
                            "title_en": book.get("title_en", ""),
                            "place_pages": ch.get("place_pages", {}), "entity_pages": ch.get("entity_pages", {})})
            arts.append(Article(
                id=ch["id"], title=book["title"] if kind == "onu" else f"{book['title']} — {ch['title']}",
                url=book.get("url", ""),
                date=book["date"], category=book.get("category", "Livre"), lang=book.get("lang", "fr"),
                excerpt=ch.get("summary", ""), group=ch["id"],
                source=src,
            ))
            mentions[ch["id"]] = ch
        # Lieux relus à la main : gardés même s'ils ne sont cités que dans un chapitre
        mentions.setdefault("_reviewed_places", set()).update(doc.get("reviewed_places", []))
    return arts, mentions


def mark_core_articles(places: list, articles: list, aliases: dict[str, str],
                       book_mentions: dict | None = None) -> int:
    """Pour chaque lieu, les enquêtes qui portent vraiment sur lui : lieu cité dans le
    titre ou le chapeau, ou au moins CORE_MIN_MENTIONS fois dans le texte (rapports
    compris). Les autres le citent en passant."""
    variants: dict[str, set[str]] = {}
    for variant, canon in aliases.items():
        variants.setdefault(canon, set()).add(variant)
    by_id = {a.id: a for a in articles}
    n = 0
    for place in places:
        names = {place.name} | variants.get(place.name, set())
        pats = [re.compile(r"(?<!\w)" + re.escape(v) + r"(?!\w)", re.I) for v in names if len(v) >= 3]
        place.core = []
        for aid in place.articles:
            a = by_id.get(aid)
            if not a:
                continue
            if book_mentions and aid in book_mentions:   # chapitre de livre : compté à l'avance
                if place.name in book_mentions[aid].get("core_places", []):
                    place.core.append(aid)
                continue
            head = f"{a.title} {a.excerpt}"
            if any(pt.search(head) for pt in pats) or \
               sum(len(pt.findall(a.text)) for pt in pats) >= CORE_MIN_MENTIONS:
                place.core.append(aid)
        n += len(place.core)
    return n


def post_to_article(post: dict, categories: dict[int, str]) -> Article:
    title = clean_html(post["title"]["rendered"])
    content_html = post["content"]["rendered"]
    text = clean_html(content_html)
    excerpt = clean_html(post.get("excerpt", {}).get("rendered", ""))[:280]
    # Première catégorie qui n'est pas « Non classé » (le site en ajoute une par langue)
    names = [categories.get(c) for c in (post.get("categories") or [])]
    names = [n for n in names if n]
    category = next((n for n in names if n not in UNCATEGORIZED), names[0] if names else "—")
    lang = detect_language(text)
    return Article(
        id=post.get("slug") or str(post["id"]),
        title=title, url=post["link"], date=post["date"][:10],
        category=category, lang=lang, excerpt=excerpt, text=text,
        image=article_image(post, content_html),
    )


def clean_html(html: str) -> str:
    soup = BeautifulSoup(html or "", "html.parser")
    for s in soup(["script", "style"]):
        s.decompose()
    return re.sub(r"\s+", " ", soup.get_text(" ", strip=True))


# ----------------------------------------------------------------------
# Google Drive — extraction des PDFs liés dans les articles
# ----------------------------------------------------------------------
# Méthode d'extraction du texte des PDF. pdfplumber respecte bien mieux les espaces
# que pypdf (5 fois moins de mots collés sur les rapports AEOW, comparaison de déc. 2026)
# et est sous licence MIT. Les entrées du cache extraites avec une autre méthode sont
# ré-extraites automatiquement une fois.
PDF_EXTRACTOR = "pdfplumber"


def extract_pdf_text(buf: io.BytesIO) -> str:
    """Texte d'un PDF : pdfplumber, avec repli sur pypdf si besoin."""
    try:
        import pdfplumber
        with pdfplumber.open(buf) as pdf:
            pages = []
            for page in pdf.pages:
                try:
                    pages.append(page.extract_text(x_tolerance=1.5) or "")
                except Exception:
                    pages.append("")
        text = "\n".join(pages)
    except Exception as e:
        print(f"  ⚠  pdfplumber indisponible ou en échec ({e}), repli sur pypdf")
        from pypdf import PdfReader
        buf.seek(0)
        text = "\n".join((p.extract_text() or "") for p in PdfReader(buf).pages)
    return re.sub(r"\s+", " ", text).strip()


def load_reports_cache() -> dict:
    """Cache des textes déjà extraits, keyé par ID Drive."""
    if REPORTS_CACHE.exists():
        return json.loads(REPORTS_CACHE.read_text("utf-8"))
    return {}


def save_reports_cache(cache: dict) -> None:
    CACHE_DIR.mkdir(exist_ok=True)
    REPORTS_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), "utf-8")


MANUAL_REPORTS_DIR = Path("rapports")  # PDF déposés à la main : rapports/<ID Drive>.pdf


def fetch_drive_pdf_text(file_id: str) -> str:
    """Texte d'un rapport PDF lié depuis Google Drive. Si le PDF a été déposé à la main
    dans rapports/<ID Drive>.pdf (Drive refuse parfois le téléchargement automatique),
    c'est lui qui est lu ; sinon il est téléchargé depuis Drive.
    Retourne '' en cas d'échec (PDF privé, fichier non-PDF, etc.)."""
    manual = MANUAL_REPORTS_DIR / f"{file_id}.pdf"
    if manual.exists():
        print(f"  ↳ PDF déposé à la main : {manual}")
        try:
            with manual.open("rb") as fh:
                return extract_pdf_text(io.BytesIO(fh.read()))
        except Exception as e:
            print(f"  ⚠  parsing {manual} échec : {e}")
            return ""
    base_url = f"https://drive.google.com/uc?export=download&id={file_id}"
    sess = requests.Session()
    try:
        r = sess.get(base_url, timeout=60, allow_redirects=True, stream=True)
        r.raise_for_status()
    except Exception as e:
        print(f"  ⚠  download Drive {file_id!r} échec : {e}")
        return ""

    # Si Drive renvoie une page HTML (gros fichiers : « impossible d'analyser ce fichier »),
    # on suit le formulaire de confirmation, puis on tente le téléchargement direct.
    ctype = r.headers.get("Content-Type", "")
    if "text/html" in ctype:
        body = r.text[:200000]
        attempts = []
        form = re.search(r'<form[^>]+action="([^"]+)"', body)
        if form:
            params = dict(re.findall(r'<input[^>]+type="hidden"[^>]+name="([^"]+)"[^>]+value="([^"]*)"', body))
            attempts.append((html_module.unescape(form.group(1)), params))
        token = re.search(r'confirm=([0-9A-Za-z_-]+)', body)
        if token:
            attempts.append((base_url, {"confirm": token.group(1)}))
        attempts.append(("https://drive.usercontent.google.com/download",
                         {"id": file_id, "export": "download", "confirm": "t"}))
        for url, params in attempts:
            try:
                r = sess.get(url, params=params, timeout=180, allow_redirects=True, stream=True)
                r.raise_for_status()
            except Exception as e:
                print(f"  ⚠  download Drive {file_id!r} ({url}) échec : {e}")
                continue
            if "text/html" not in r.headers.get("Content-Type", ""):
                break
        else:
            print(f"  ⚠  Drive renvoie toujours une page HTML pour {file_id!r} (fichier privé ou trop gros pour l'analyse antivirus)"
                  f" — solution : télécharger le PDF et le déposer dans rapports/{file_id}.pdf")
            return ""

    # Limite de taille
    content_length = int(r.headers.get("Content-Length") or 0)
    if content_length > MAX_PDF_SIZE:
        print(f"  ⚠  PDF Drive {file_id!r} trop gros ({content_length // 1024 // 1024} Mo), skip")
        return ""

    # Lire le contenu en mémoire (avec garde-fou)
    buf = io.BytesIO()
    total = 0
    for chunk in r.iter_content(chunk_size=64 * 1024):
        buf.write(chunk)
        total += len(chunk)
        if total > MAX_PDF_SIZE:
            print(f"  ⚠  PDF Drive {file_id!r} dépasse {MAX_PDF_SIZE // 1024 // 1024} Mo en streaming, skip")
            return ""

    buf.seek(0)
    # Vérifie que c'est bien un PDF
    head = buf.read(8)
    buf.seek(0)
    if not head.startswith(b"%PDF"):
        print(f"  ⚠  Drive {file_id!r} : pas un PDF (signature : {head[:8]!r})")
        return ""

    # Extraire le texte
    try:
        return extract_pdf_text(buf)
    except Exception as e:
        print(f"  ⚠  parsing PDF {file_id!r} échec : {e}")
        return ""


# Rapports PDF publiés par AEOW sur son propre site (wp-content/uploads). Les PDF d'autres
# sites (ONU, ONG, journaux officiels) sont des sources citées : on ne les lit pas.
# Rapports à ne pas lire (partenaires, pièces justificatives, documents russes) :
# curation/reports_skip.json. Seuls les rapports d'AEOW / INPACT nourrissent la carte.
REPORTS_SKIP_FILE = Path(__file__).resolve().parent.parent / "curation" / "reports_skip.json"


def load_reports_skip() -> set[str]:
    if REPORTS_SKIP_FILE.exists():
        return {k for k in json.loads(REPORTS_SKIP_FILE.read_text("utf-8")) if not k.startswith("_")}
    return set()


SITE_PDF_SKIP = load_reports_skip()
SITE_PDF_RE = re.compile(r'href="(https://alleyesonwagner\.org/wp-content/uploads/[^"]+?\.pdf)"', re.I)


def fetch_site_pdf_text(url: str) -> str:
    """Télécharge un PDF hébergé sur alleyesonwagner.org (même limite : 1 requête/s)."""
    global _wp_last_request
    wait = WP_MIN_INTERVAL - (time.monotonic() - _wp_last_request)
    if wait > 0:
        time.sleep(wait)
    _wp_last_request = time.monotonic()
    try:
        r = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=120, stream=True)
        r.raise_for_status()
    except Exception as e:
        print(f"  ⚠  PDF du site {url} : échec ({e})")
        return ""
    buf = io.BytesIO()
    for chunk in r.iter_content(chunk_size=64 * 1024):
        buf.write(chunk)
        if buf.tell() > MAX_PDF_SIZE:
            print(f"  ⚠  PDF du site {url} trop gros, ignoré")
            return ""
    buf.seek(0)
    if not buf.read(5).startswith(b"%PDF"):
        print(f"  ⚠  {url} : le site n'a pas renvoyé un PDF")
        return ""
    buf.seek(0)
    try:
        return extract_pdf_text(buf)
    except Exception as e:
        print(f"  ⚠  parsing {url} échec : {e}")
        return ""


def fetch_report_text(ref: str) -> str:
    """ref : identifiant Drive, ou adresse d'un PDF du site."""
    return fetch_site_pdf_text(ref) if ref.startswith("http") else fetch_drive_pdf_text(ref)


def extract_drive_links(html: str) -> list[str]:
    """Retourne la liste des IDs Drive uniques trouvés dans le HTML."""
    if not html:
        return []
    ids = DRIVE_LINK_RE.findall(html)
    # Déduppe en préservant l'ordre
    seen = set()
    unique = []
    for fid in ids:
        if fid not in seen:
            seen.add(fid)
            unique.append(fid)
    return unique


def enrich_articles_with_drive_reports(articles: list, raw_posts: list[dict],
                                       reports_cache: dict, refresh: bool) -> tuple[int, int]:
    """Pour chaque article qui contient des liens Google Drive, télécharge les PDFs
    et concatène leur texte au texte de l'article. Mise à jour in place.
    Retourne (nb_articles_enrichis, nb_pdfs_extraits)."""
    n_articles = 0
    n_pdfs = 0
    # Map id article → html brut (pour chercher les liens Drive)
    raw_html_by_slug = {}
    for post in raw_posts:
        slug = post.get("slug") or str(post["id"])
        raw_html_by_slug[slug] = post.get("content", {}).get("rendered", "")

    tried_this_run: set[str] = set()
    for art in articles:
        raw_html = raw_html_by_slug.get(art.id, "")
        drive_ids = [d for d in extract_drive_links(raw_html) if d not in SITE_PDF_SKIP]
        drive_ids += [u for u in (html_module.unescape(x) for x in dict.fromkeys(SITE_PDF_RE.findall(raw_html or "")))
                      if u not in SITE_PDF_SKIP]
        if not drive_ids:
            continue

        added = []
        for fid in drive_ids:
            # Un PDF dont le texte est vide (téléchargement raté, scan) est retenté à chaque run
            cached_ok = (fid in reports_cache and reports_cache[fid].get("extractor") == PDF_EXTRACTOR
                         and bool((reports_cache[fid].get("text") or "").strip()))
            if fid in tried_this_run and not cached_ok:
                continue   # déjà tenté (en vain) pour une autre version de l'enquête
            if cached_ok and not refresh:
                # Déjà extrait
                cached = reports_cache[fid]
                if cached.get("text") and clean_report_text(cached["text"]):
                    added.append(clean_report_text(cached["text"]))
            else:
                tried_this_run.add(fid)
                print(f"[drive] téléchargement PDF {fid} (article : {art.id})")
                text = fetch_report_text(fid)
                old = reports_cache.get(fid, {})
                if not text and old.get("text"):
                    # Téléchargement raté : on garde l'ancien texte (re-tenté au prochain run)
                    print(f"  ↳ échec, ancien texte conservé pour {fid}")
                    added.append(clean_report_text(old["text"]))
                    continue
                reports_cache[fid] = {
                    "text": text,
                    "extractor": PDF_EXTRACTOR,
                    "extracted_at": time.strftime("%Y-%m-%d"),
                    "article_slug": art.id,
                    "char_count": len(text),
                }
                if text:
                    if clean_report_text(text):
                        added.append(clean_report_text(text))
                    n_pdfs += 1
                # Pause courtoisie entre downloads
                time.sleep(1.0)

        if added:
            art.text = (art.text + "\n\n" + "\n\n".join(added)).strip()
            n_articles += 1
            print(f"  + {len(drive_ids)} rapport(s) ajouté(s) à {art.id!r} "
                  f"(+{sum(len(t) for t in added)} chars)")

    return n_articles, n_pdfs


# ----------------------------------------------------------------------
# Détection de langue
# ----------------------------------------------------------------------
def detect_language(text: str) -> str:
    sample = text[:8000]
    if not sample:
        return "en"
    cyrillic = sum(1 for c in sample if "\u0400" <= c <= "\u04ff")
    arabic = sum(1 for c in sample if "\u0600" <= c <= "\u06ff")
    total_letters = sum(1 for c in sample if c.isalpha()) or 1
    if cyrillic / total_letters > 0.3:
        return "ru"
    if arabic / total_letters > 0.3:
        return "ar"
    s = sample.lower()
    fr = sum(s.count(w) for w in (" le ", " la ", " des ", " une ", " est ", " avec ", " dans ", " pour "))
    en = sum(s.count(w) for w in (" the ", " and ", " of ", " is ", " with ", " in ", " has ", " for "))
    return "fr" if fr >= en else "en"


# ----------------------------------------------------------------------
# NER
# ----------------------------------------------------------------------
class NERModels:
    def __init__(self):
        self._cache: dict[str, object] = {}
        try:
            import spacy
            self.spacy = spacy
        except ImportError:
            sys.exit("⚠  installe spaCy : pip install spacy")

    def get(self, lang: str):
        if lang in self._cache:
            return self._cache[lang]
        candidates = {
            "fr": ["fr_core_news_lg", "fr_core_news_md"],
            "en": ["en_core_web_lg", "en_core_web_md"],
            "ru": ["ru_core_news_lg", "ru_core_news_md"],
            "ar": ["xx_ent_wiki_sm"],
        }.get(lang, ["xx_ent_wiki_sm"])
        for name in candidates:
            try:
                model = self.spacy.load(name)
                model.max_length = 2_000_000
                self._cache[lang] = model
                print(f"[ner] modèle {name} chargé pour lang={lang}")
                return model
            except OSError:
                continue
        print(f"⚠  aucun modèle disponible pour lang={lang}, articles sautés")
        self._cache[lang] = None
        return None


def normalize_name(name: str) -> str:
    name = name.strip().strip(".,;:!?\"'()[]{}«»").strip()
    return re.sub(r"\s+", " ", name)


def slugify(name: str) -> str:
    nfkd = unicodedata.normalize("NFKD", name).encode("ASCII", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", nfkd.lower()).strip("-") or f"x{abs(hash(name))%99999}"


def has_street_or_building_prefix(name: str) -> bool:
    """Filtre 1 : rejette les noms commençant par 'rue', 'hôtel', 'street'..."""
    lower = name.lower()
    return any(lower.startswith(p) for p in STREET_BUILDING_PREFIXES)


def extract_places(article: Article, ner: NERModels, blacklist: set[str], aliases: dict[str, str], use_prefix_filter: bool) -> set[str]:
    """Extrait les lieux d'un article (compatibilité). Pour aussi extraire
    les personnes/orgs en une seule passe NER, utiliser extract_entities()."""
    places, _ = extract_places_and_entities(article, ner, blacklist, aliases, use_prefix_filter)
    return places


def extract_places_and_entities(article: Article, ner: NERModels,
                                 blacklist: set[str], aliases: dict[str, str],
                                 use_prefix_filter: bool) -> tuple[set[str], list[tuple[str, str]]]:
    """Une seule passe NER pour les lieux ET les personnes/organisations.
    Retourne (set des lieux canoniques, liste de (name, type) pour les entités).
    Les entités gardent leur casse d'origine pour préserver les noms propres."""
    nlp = ner.get(article.lang)
    if nlp is None:
        return set(), []

    places: set[str] = set()
    entity_hits: list[tuple[str, str]] = []  # (name, type) pour personnes/orgs
    text = article.text
    for start in range(0, len(text), 800_000):
        chunk = text[start:start + 800_000]
        doc = nlp(chunk)
        for ent in doc.ents:
            label = ent.label_
            # Lieux
            if label in {"GPE", "LOC"}:
                name = normalize_name(ent.text)
                if not (MIN_PLACE_LEN <= len(name) <= MAX_PLACE_LEN):
                    continue
                if name.lower() in blacklist:
                    continue
                if name.isdigit() or re.match(r"^\d", name):
                    continue
                if use_prefix_filter and has_street_or_building_prefix(name):
                    continue
                canon = aliases.get(name, name)
                places.add(canon)
            # Personnes / organisations
            elif label in {"PERSON", "PER", "ORG"}:
                name = normalize_name(ent.text)
                # Appel de note collé au nom (« Mikhail Lyapin46 » -> « Mikhail Lyapin »)
                name = re.sub(r"(?<=[a-zà-ÿ])\d{1,3}$", "", name).strip()
                if not (MIN_PLACE_LEN <= len(name) <= MAX_PLACE_LEN):
                    continue
                # Type unifié : PERSON pour personnes (PER ou PERSON selon modèle), ORG pour orgs
                ent_type = "PERSON" if label in {"PERSON", "PER"} else "ORG"
                # Mots collés par l'extraction PDF : pour une personne, on sépare
                # (« HamadounKouffa » -> « Hamadoun Kouffa ») ; sinon on écarte (« HabéinAbidjan »)
                glued = re.compile(r"(?<=[a-zà-ÿ]{2})(?=[A-ZÀ-Þ][a-zà-ÿ])")
                if any(glued.search(w) for w in name.split()):
                    if ent_type != "PERSON":
                        continue
                    name = glued.sub(" ", name)
                if any(len(w) > 22 for w in name.split()):
                    continue
                entity_hits.append((name, ent_type))
    return places, entity_hits


# ----------------------------------------------------------------------
# Géocodage
# ----------------------------------------------------------------------
def load_geocode_cache() -> dict:
    if GEOCODE_CACHE.exists():
        return json.loads(GEOCODE_CACHE.read_text("utf-8"))
    return {}


def save_geocode_cache(cache: dict) -> None:
    CACHE_DIR.mkdir(exist_ok=True)
    GEOCODE_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), "utf-8")


_nominatim_failures = 0


def geocode(name: str, cache: dict, fallback: dict | None = None) -> dict | None:
    """Retourne {lat, lng, country, type, class, display} ou None.

    Seule une réponse valide de Nominatim est mise en cache (y compris « aucun
    résultat »). Un refus ou une erreur (429, 403, page HTML, réseau…) n'est JAMAIS
    enregistré : on renvoie alors l'ancienne valeur connue (`fallback`), pour ne pas
    effacer de bonnes coordonnées. Après plusieurs échecs consécutifs, on cesse
    d'interroger Nominatim pour ce run.
    """
    global _nominatim_failures
    key = name.lower()
    if key in cache:
        return cache[key]
    old = (fallback or {}).get(key)
    if _nominatim_failures >= NOMINATIM_MAX_FAILURES:
        if old is not None:
            cache[key] = old
        return old
    try:
        r = requests.get(
            NOMINATIM_URL,
            params={"q": name, "format": "json", "limit": 1, "addressdetails": 1, "accept-language": "fr,en"},
            headers={"User-Agent": NOMINATIM_USER_AGENT},
            timeout=HTTP_TIMEOUT,
        )
        time.sleep(NOMINATIM_DELAY)
        r.raise_for_status()
        if "json" not in r.headers.get("content-type", "").lower():
            raise ValueError(f"réponse non-JSON ({r.headers.get('content-type', '?')})")
        data = r.json()
        _nominatim_failures = 0
    except Exception as e:
        _nominatim_failures += 1
        print(f"  ⚠  géocodage {name!r} : {e} — ancienne valeur conservée")
        if _nominatim_failures == NOMINATIM_MAX_FAILURES:
            print(f"::warning title=Nominatim indisponible::{NOMINATIM_MAX_FAILURES} échecs consécutifs, "
                  f"le run continue avec le cache de géocodage existant.")
        if old is not None:
            cache[key] = old
        return old
    if not data:
        cache[key] = None
        return None
    hit = data[0]
    addr = hit.get("address", {})
    country = addr.get("country") or addr.get("country_code", "").upper() or "—"
    result = {
        "lat": float(hit["lat"]),
        "lng": float(hit["lon"]),
        "country": country,
        "display": hit.get("display_name", name),
        "type": hit.get("type", ""),       # ex: "city", "village", "highway"
        "class": hit.get("class", ""),     # ex: "place", "boundary", "amenity"
    }
    cache[key] = result
    return result


# ----------------------------------------------------------------------
# Aliases
# ----------------------------------------------------------------------
def load_aliases_and_blacklist() -> tuple[dict[str, str], set[str], dict[str, dict]]:
    if not ALIASES_FILE.exists():
        ALIASES_FILE.write_text(
            json.dumps({
                "_doc": "aliases (variante->canonique), blacklist (faux positifs), overrides (lat/lng forcés)",
                "aliases": DEFAULT_ALIASES,
                "blacklist": sorted(DEFAULT_BLACKLIST),
                "overrides": {},
            }, ensure_ascii=False, indent=2),
            "utf-8",
        )
    cfg = json.loads(ALIASES_FILE.read_text("utf-8"))
    aliases = cfg.get("aliases", {})
    blacklist = {b.lower() for b in cfg.get("blacklist", [])} | DEFAULT_BLACKLIST
    overrides = cfg.get("overrides", {})
    return aliases, blacklist, overrides


# ----------------------------------------------------------------------
# Entities (PERSON / ORG) - extraction et curation
# ----------------------------------------------------------------------
ENTITIES_FILE = Path("data/entities.json")
ENTITIES_CURATION = Path("curation/entities_curation.json")  # JSON plutôt que YAML pour rester sans dep

# Blacklist par défaut : médias, journalistes connus, partenaires AEOW.
# Extensible via curation/entities_curation.json (key = nom normalisé, value: {keep: false}).
DEFAULT_ENTITY_BLACKLIST = {
    # Médias / agences
    "afp", "reuters", "ap", "bbc", "cnn", "rfi", "tass", "ria novosti",
    "le monde", "the new york times", "the washington post", "the guardian",
    "le figaro", "libération", "mediapart", "rfe/rl", "radio free europe",
    "radio liberty", "der spiegel", "die zeit", "the wall street journal",
    "financial times", "ft", "bloomberg", "voice of america", "voa",
    "courrier international", "france 24", "tv5 monde", "deutsche welle",
    "novaya gazeta", "moscow times", "the moscow times", "meduza",
    "rt", "russia today", "sputnik", "channel one",
    # Partenaires AEOW connus
    "all eyes on wagner", "aeow", "inpact", "openfacto", "open facto",
    "forbidden stories", "bellingcat", "the continent", "eic", "eic.network",
    "european investigative collaborations",
    "dossier centre", "dossier center", "istories", "openDemocracy",
    # Plateformes / outils mentionnés mais pas des "sujets"
    "google", "facebook", "twitter", "x", "instagram", "telegram", "tiktok",
    "youtube", "whatsapp", "signal", "wikipedia", "wikileaks",
    "openstreetmap", "osm", "google maps", "google earth", "google drive",
    "linkedin",
    # Génériques institutionnels (rarement éclairants en eux-mêmes)
    "european union", "union européenne", "ue", "eu", "european commission",
    "commission européenne", "european parliament", "parlement européen",
    "united nations", "nations unies", "onu", "un", "nato", "otan",
    "african union", "union africaine",
}


def normalize_entity_key(name: str) -> str:
    """Clé canonique pour merger les variantes d'une même entité."""
    s = name.strip().lower()
    s = re.sub(r"[^\w\s-]", "", s)  # retire ponctuation
    s = re.sub(r"\s+", " ", s).strip()
    return s


def load_entities_curation() -> dict:
    """Lit curation/entities_curation.json. Le fichier ne contient QUE les entités où
    l'utilisateur a fait une intervention manuelle (γ-light) :
      {
        "key": {
          "keep": false,                    # blacklister
          "aliases": ["alt name 1", ...],   # noms à fusionner sous cette clé
          "canonical_name": "Nom propre",   # forcer un nom d'affichage
          "type": "PERSON" | "ORG",         # forcer le type si ambigu
          "notes": "Texte libre"
        },
        ...
      }
    Les entités absentes de ce fichier sont gérées en mode auto.
    """
    if not ENTITIES_CURATION.exists():
        return {}
    try:
        return json.loads(ENTITIES_CURATION.read_text("utf-8"))
    except Exception as e:
        print(f"⚠  curation/entities_curation.json illisible : {e}")
        return {}


def build_entities(articles: list, place_to_articles: dict[str, list[str]],
                    ner: NERModels, blacklist: set[str], aliases: dict[str, str],
                    use_prefix_filter: bool, min_mentions: int) -> dict:
    """Génère le dataset entities en réutilisant la passe NER faite pour les lieux.
    Mais comme `extract_places` ne retourne que les lieux, on relance NER ici.
    Pour économiser : on demande UNE passe avec les deux types d'extraction."""
    curation = load_entities_curation()
    # Reverse alias map : pour chaque variante listée dans curation, retrouve la clé canonique
    alias_to_key: dict[str, str] = {}
    for key, info in curation.items():
        for alt in info.get("aliases", []):
            alias_to_key[normalize_entity_key(alt)] = key
        # Le nom canonique lui-même
        if info.get("canonical_name"):
            alias_to_key[normalize_entity_key(info["canonical_name"])] = key

    # Compteurs
    entity_data: dict[str, dict] = {}  # key -> {name, type, count, articles, langs}
    print("\n[entities] extraction des personnes et organisations…")
    for art in tqdm(articles):
        _, hits = extract_places_and_entities(art, ner, blacklist, aliases, use_prefix_filter)
        # Dédupe par article : on compte 1 mention par article même si l'entité apparaît 5x
        seen_in_article: dict[str, str] = {}  # key -> type (premier vu)
        for name, etype in hits:
            norm = normalize_entity_key(name)
            if not norm:
                continue
            # Skip si dans la blacklist d'entités
            if norm in DEFAULT_ENTITY_BLACKLIST:
                continue
            # Résolution alias via curation
            canonical_key = alias_to_key.get(norm, norm)
            # Skip si l'entité curée est marquée keep=false
            curated = curation.get(canonical_key, {})
            if curated.get("keep") is False:
                continue
            if canonical_key not in seen_in_article:
                seen_in_article[canonical_key] = etype

        for canonical_key, etype in seen_in_article.items():
            curated = curation.get(canonical_key, {})
            display_name = curated.get("canonical_name") or _restore_display_name(canonical_key, hits)
            forced_type = curated.get("type")
            if canonical_key not in entity_data:
                entity_data[canonical_key] = {
                    "key": canonical_key,
                    "name": display_name,
                    "type": forced_type or etype,
                    "count": 0,
                    "articles": [],
                    "langs": {},
                    "notes": curated.get("notes", ""),
                    "curated": bool(curated),
                }
            ent = entity_data[canonical_key]
            ent["count"] += 1
            ent["articles"].append(art.id)
            ent["langs"][art.lang] = ent["langs"].get(art.lang, 0) + 1

    # Filtre fréquence : on garde seulement les entités mentionnées au moins min_mentions fois,
    # SAUF si l'entité a été curée (note ou alias définis)
    before = len(entity_data)
    filtered = {
        k: v for k, v in entity_data.items()
        if v["count"] >= min_mentions or v["curated"]
    }
    dropped = before - len(filtered)
    print(f"[entities] {before} entités candidates, {dropped} écartées par fréquence (<{min_mentions}), "
          f"{len(filtered)} retenues")

    # Calcul des lieux co-mentionnés pour chaque entité
    # Un lieu est "co-mentionné" avec une entité s'il apparaît dans un des articles où l'entité est mentionnée
    place_articles_set: dict[str, set[str]] = {p: set(ids) for p, ids in place_to_articles.items()}
    for key, ent in filtered.items():
        ent_articles = set(ent["articles"])
        cooc: list[tuple[str, int]] = []
        for place, art_ids in place_articles_set.items():
            shared = len(ent_articles & art_ids)
            if shared > 0:
                cooc.append((place, shared))
        cooc.sort(key=lambda x: -x[1])
        # On garde le top 30 pour ne pas exploser le JSON
        ent["co_places"] = [{"place": p, "count": c} for p, c in cooc[:30]]

    # Calcul des dates first/last seen
    article_dates = {a.id: a.date for a in articles}
    for ent in filtered.values():
        dates = [article_dates.get(aid) for aid in ent["articles"]]
        dates = [d for d in dates if d]
        if dates:
            ent["first_seen"] = min(dates)
            ent["last_seen"] = max(dates)
        else:
            ent["first_seen"] = ent["last_seen"] = None

    return filtered


def _restore_display_name(key: str, hits: list[tuple[str, str]]) -> str:
    """Choisit un display name correctement capitalisé parmi les variantes vues."""
    candidates = [name for name, _ in hits if normalize_entity_key(name) == key]
    if not candidates:
        return key.title()
    # On prend la variante la plus longue (souvent la plus complète : "Yevgeny Prigozhin" > "Prigozhin")
    # Si égalité, celle avec le plus de majuscules (= mieux capitalisée)
    candidates.sort(key=lambda s: (-len(s), -sum(1 for c in s if c.isupper())))
    return candidates[0]


def write_entities_outputs(entities: dict, articles_count: int) -> None:
    """Écrit data/entities.json (consommé par UI) et un template curation/entities_curation.json
    si pas encore présent."""
    out = {
        "_meta": {
            "generated": time.strftime("%Y-%m-%d"),
            "entities_count": len(entities),
            "articles_count": articles_count,
        },
        "entities": sorted(entities.values(), key=lambda e: -e["count"]),
    }
    ENTITIES_FILE.write_text(json.dumps(out, ensure_ascii=False, indent=2), "utf-8")
    print(f"✓ {ENTITIES_FILE} écrit ({len(entities)} entités)")

    # Génère un template de curation aidant si pas existant
    if not ENTITIES_CURATION.exists():
        template = {
            "_doc": "Curation manuelle des entités (γ-light). Format : key -> {keep, aliases, canonical_name, type, notes}. Une entité absente de ce fichier est gérée en mode auto. Exemple :",
            "_example": {
                "prigozhin": {
                    "keep": True,
                    "aliases": ["Yevgeny Prigozhin", "Evgueni Prigojine", "Пригожин"],
                    "canonical_name": "Yevgeny Prigozhin",
                    "type": "PERSON",
                    "notes": "Fondateur de Wagner Group, mort en août 2023."
                }
            }
        }
        ENTITIES_CURATION.write_text(json.dumps(template, ensure_ascii=False, indent=2), "utf-8")
        print(f"  ↳ {ENTITIES_CURATION} template créé (édite-le pour enrichir)")


# ----------------------------------------------------------------------
# Garde-fou de publication
# ----------------------------------------------------------------------
def guard_against_drop(path: Path, field_name: str, new_count: int, label: str) -> None:
    """Arrête le run (sans rien écrire) si le nombre d'éléments chute brutalement.

    Protège la carte publiée contre un service externe en panne ou un blocage
    (ex. : Nominatim refusant GitHub, qui avait fait passer la carte de 193 à 27 lieux).
    Pour publier quand même une baisse voulue : variable d'environnement ALLOW_DROP=1.
    """
    if os.environ.get("ALLOW_DROP") == "1" or not path.exists():
        return
    try:
        old_count = len(json.loads(path.read_text("utf-8")).get(field_name, []))
    except Exception:
        return
    if old_count and new_count < old_count * (1 - MAX_DROP_RATIO):
        msg = (f"{path} : {new_count} {label} contre {old_count} au run précédent "
               f"(baisse de plus de {int(MAX_DROP_RATIO * 100)} %). Rien n'est publié. "
               f"Vérifiez les avertissements ci-dessus (Nominatim, WordPress, Drive). "
               f"Si la baisse est voulue, relancez avec ALLOW_DROP=1.")
        print(f"::error title=Baisse anormale, publication annulée::{msg}")
        raise SystemExit(1)


# ----------------------------------------------------------------------
# Pipeline principal
# ----------------------------------------------------------------------
def run(refresh_articles: bool, regeocode: bool, min_mentions: int,
        use_prefix_filter: bool, use_type_filter: bool) -> None:
    CACHE_DIR.mkdir(exist_ok=True)

    # Le site peut refuser l'API depuis GitHub Actions (filtre de sécurité qui renvoie
    # la page d'accueil) : on continue alors avec les articles et catégories en cache.
    try:
        raw_posts = fetch_all_posts(cache_articles=not refresh_articles)
    except WPUnavailable as e:
        if not ARTICLES_CACHE.exists():
            raise
        print(f"::warning title=WordPress inaccessible::Articles non rafraîchis ({e}). "
              f"Le run continue avec les articles en cache.")
        raw_posts = json.loads(ARTICLES_CACHE.read_text("utf-8"))
    try:
        # Hors --refresh, aucun appel au site : catégories en cache (écrites par
        # le bouton favori ou par un run précédent).
        if not refresh_articles and CATEGORIES_CACHE.exists():
            categories = categories_fallback(raw_posts)
        else:
            categories = fetch_categories()
    except WPUnavailable as e:
        print(f"::warning title=WordPress inaccessible::Catégories non rafraîchies ({e}). "
              f"Utilisation du cache.")
        categories = categories_fallback(raw_posts)
    articles = [post_to_article(p, categories) for p in raw_posts]

    # Traductions : un même identifiant de groupe pour les versions FR/EN/RU d'une enquête
    html_by_id = {(p.get("slug") or str(p["id"])): p.get("content", {}).get("rendered", "") for p in raw_posts}
    groups = group_translations([
        {"id": a.id, "lang": a.lang, "date": a.date, "title": a.title, "html": html_by_id.get(a.id, "")}
        for a in articles
    ])
    for a in articles:
        a.group = groups.get(a.id, a.id)
    print(f"[traductions] {len(articles)} articles = {len(set(groups.values()))} enquêtes distinctes")
    # Livre « La Méthode Wagner » : un article par chapitre, mentions déjà extraites
    book_articles, book_mentions = load_book_sources()
    if book_articles:
        articles.extend(book_articles)
        print(f"[livre] {len(book_articles)} chapitre(s) ajouté(s) comme sources")
    left = fill_missing_categories(articles)
    if left:
        print(f"::warning title=Articles non classés::{left} article(s) sans catégorie : "
              f"ajouter leur slug dans curation/article_categories.json")

    lang_counts: dict[str, int] = {}
    for a in articles:
        lang_counts[a.lang] = lang_counts.get(a.lang, 0) + 1
    print(f"[wp] {len(articles)} articles parsés. Langues : "
          f"{', '.join(f'{k}={v}' for k,v in sorted(lang_counts.items()))}")

    # Enrichissement : télécharger les PDFs Google Drive liés dans les articles
    # et concaténer leur texte au texte de l'article (option A : fusion).
    print("\n[drive] recherche de liens Google Drive dans les articles…")
    reports_cache = load_reports_cache()
    for ref in SITE_PDF_SKIP & set(reports_cache):   # rapports écartés : texte retiré du cache
        reports_cache.pop(ref)
        print(f"[drive] rapport écarté (curation/reports_skip.json) : {ref}")
    n_enriched, n_new_pdfs = enrich_articles_with_drive_reports(
        # Les PDF déjà extraits ne sont pas re-téléchargés, même avec --refresh
        articles, raw_posts, reports_cache, refresh=False
    )
    save_reports_cache(reports_cache)
    cached_count = sum(1 for v in reports_cache.values() if v.get("text"))
    print(f"[drive] {n_enriched} article(s) enrichi(s), {n_new_pdfs} PDF(s) nouvellement extraits, "
          f"{cached_count} PDF(s) en cache au total")

    print(f"\n[filtres] préfixes={'ON' if use_prefix_filter else 'OFF'} · "
          f"types Nominatim={'ON' if use_type_filter else 'OFF'} · "
          f"min mentions={min_mentions}")

    ner = NERModels()
    aliases, blacklist, overrides = load_aliases_and_blacklist()
    entity_curation = load_entities_curation()
    # Homonymes : "homonyms": {"clé cible": [slugs d'articles]} dans l'entrée d'une entité.
    # Dans ces articles, le nom désigne la personne de la clé cible, pas celle de l'entrée.
    homonym_map: dict[tuple[str, str], str] = {}
    for key, info in entity_curation.items():
        if isinstance(info, dict):
            for target, slugs in (info.get("homonyms") or {}).items():
                for slug in slugs:
                    homonym_map[(key, slug)] = target
    # Liste noire compacte (bruit d'extraction, lieux, objets) : "_blacklist": [clés]
    entity_blacklist = {normalize_entity_key(x) for x in entity_curation.get("_blacklist", [])}
    # Reverse alias map pour entités
    entity_alias_to_key: dict[str, str] = {}
    for key, info in entity_curation.items():
        if not isinstance(info, dict):
            continue
        for alt in info.get("aliases", []):
            entity_alias_to_key[normalize_entity_key(alt)] = key
        if info.get("canonical_name"):
            entity_alias_to_key[normalize_entity_key(info["canonical_name"])] = key

    # Étape 1 : extraction NER (lieux + entités personnes/orgs en une seule passe)
    place_to_articles: dict[str, list[str]] = {}
    entity_data: dict[str, dict] = {}  # key -> agrégat
    print("\n[ner] extraction des lieux et entités par article…")
    for art in tqdm(articles):
        if art.id in book_mentions:
            # Chapitre de livre : lieux et entités relus et extraits à l'avance
            bm = book_mentions[art.id]
            places = [p for p in bm.get("places", []) if p.lower() not in blacklist]
            entity_hits = [(k, (entity_curation.get(k) or {}).get("type", "ORG")
                            if isinstance(entity_curation.get(k), dict) else "ORG")
                           for k in bm.get("entities", [])]
        else:
            places, entity_hits = extract_places_and_entities(
                art, ner, blacklist, aliases, use_prefix_filter
            )
        # Lieux
        for place in places:
            place_to_articles.setdefault(place, []).append(art.id)
        # Entités : dédup par article (1 mention par article max)
        seen_keys: dict[str, str] = {}  # key -> type (premier vu)
        seen_names: dict[str, str] = {}  # key -> nom le mieux capitalisé vu
        for name, etype in entity_hits:
            norm = normalize_entity_key(name)
            if not norm or norm in DEFAULT_ENTITY_BLACKLIST or norm in entity_blacklist:
                continue
            canonical_key = entity_alias_to_key.get(norm, norm)
            canonical_key = homonym_map.get((canonical_key, art.id), canonical_key)
            curated = entity_curation.get(canonical_key, {})
            if isinstance(curated, dict) and curated.get("keep") is False:
                continue
            if canonical_key not in seen_keys:
                seen_keys[canonical_key] = etype
                seen_names[canonical_key] = name
            else:
                # Garde la variante la plus longue / la mieux capitalisée
                prev = seen_names[canonical_key]
                if (len(name), sum(1 for c in name if c.isupper())) > \
                   (len(prev), sum(1 for c in prev if c.isupper())):
                    seen_names[canonical_key] = name
        for canonical_key, etype in seen_keys.items():
            curated = entity_curation.get(canonical_key, {})
            curated = curated if isinstance(curated, dict) else {}
            if canonical_key not in entity_data:
                entity_data[canonical_key] = {
                    "key": canonical_key,
                    "name": curated.get("canonical_name") or seen_names[canonical_key],
                    "type": curated.get("type") or etype,
                    "count": 0,
                    "articles": [],
                    "langs": {},
                    "name_en": curated.get("name_en", ""),
                    "notes": curated.get("notes", ""),
                    "curated": bool(curated),
                }
            ent = entity_data[canonical_key]
            ent["count"] += 1
            ent["articles"].append(art.id)
            ent["langs"][art.lang] = ent["langs"].get(art.lang, 0) + 1
            # Met à jour le name si on rencontre une variante mieux capitalisée
            if not curated.get("canonical_name"):
                cur = ent["name"]
                cand = seen_names[canonical_key]
                if (len(cand), sum(1 for c in cand if c.isupper())) > \
                   (len(cur), sum(1 for c in cur if c.isupper())):
                    ent["name"] = cand
    # Détection forcée : noms que la reconnaissance automatique manque (marques en un mot,
    # noms rares). Champ "detect" d'une entité curée : liste de noms exacts, cherchés tels
    # quels (mot entier, sans tenir compte de la casse) dans le titre et le texte des enquêtes.
    n_forced = 0
    for key, info in entity_curation.items():
        if not isinstance(info, dict) or info.get("keep") is False or not info.get("detect"):
            continue
        pats = [re.compile(r"(?<!\w)" + re.escape(n) + r"(?!\w)", re.I) for n in info["detect"] if len(n) >= 3]
        for art in articles:
            text = f"{art.title} {art.text}"
            if not any(pt.search(text) for pt in pats):
                continue
            ent = entity_data.setdefault(key, {
                "key": key, "name": info.get("canonical_name") or info["detect"][0],
                "type": info.get("type") or "ORG", "count": 0, "articles": [], "langs": {},
                "name_en": info.get("name_en", ""), "notes": info.get("notes", ""), "curated": True,
            })
            if art.id in ent["articles"]:
                continue
            ent["count"] += 1
            ent["articles"].append(art.id)
            ent["langs"][art.lang] = ent["langs"].get(art.lang, 0) + 1
            n_forced += 1
    if n_forced:
        print(f"[ner] détection forcée (champ detect) : {n_forced} mentions ajoutées")
    print(f"[ner] {len(place_to_articles)} lieux uniques · {len(entity_data)} entités candidates")

    # Étape 2 : filtre par fréquence (avant géocodage = on évite des appels Nominatim inutiles)
    before_freq = len(place_to_articles)
    if min_mentions > 1:
        place_to_articles = {
            name: ids for name, ids in place_to_articles.items()
            if len(set(ids)) >= min_mentions or name in overrides
            or name in book_mentions.get("_reviewed_places", ())
        }
        dropped_freq = before_freq - len(place_to_articles)
        print(f"[filtre fréquence] {dropped_freq} lieux écartés (mentionnés < {min_mentions} fois)")
    else:
        dropped_freq = 0

    # Étape 3 : géocodage + filtre type Nominatim
    # Avec --regeocode, on ré-interroge Nominatim mais l'ancien cache sert de secours
    # si un lieu ne peut pas être géocodé (refus, erreur réseau…).
    previous_geocode = load_geocode_cache()
    geocode_cache = {} if regeocode else dict(previous_geocode)
    geocoded: list[Place] = []
    rejected_by_type: list[tuple[str, str, str]] = []  # (name, class, type)
    print(f"\n[geo] géocodage Nominatim (≈1 req/s, {len(place_to_articles)} lieux)…")
    try:
        for name, art_ids in tqdm(sorted(place_to_articles.items())):
            if name in overrides:
                ov = overrides[name]
                geocoded.append(Place(
                    id=slugify(name), name=name, country=ov.get("country", "—"),
                    lat=float(ov["lat"]), lng=float(ov["lng"]),
                    articles=sorted(set(art_ids)),
                ))
                continue
            res = geocode(name, geocode_cache, fallback=previous_geocode)
            if not res:
                continue
            # Filtre type Nominatim : on ne garde que villes / régions / pays
            if use_type_filter:
                osm_type = res.get("type", "")
                if osm_type and osm_type not in ALLOWED_NOMINATIM_TYPES:
                    rejected_by_type.append((name, res.get("class", ""), osm_type))
                    continue
            geocoded.append(Place(
                id=slugify(name), name=name, country=res["country"],
                lat=res["lat"], lng=res["lng"],
                articles=sorted(set(art_ids)),
            ))
    finally:
        save_geocode_cache(
            # Nominatim indisponible : on garde tout l'ancien cache, complété du nouveau
            {**previous_geocode, **geocode_cache} if _nominatim_failures >= NOMINATIM_MAX_FAILURES
            else geocode_cache)

    print(f"\n[geo] {len(geocoded)} lieux géocodés et retenus")
    n_core = mark_core_articles(geocoded, articles, aliases, book_mentions)
    print(f"[geo] {n_core} liens lieu-enquête marqués comme centraux (titre, chapeau ou ≥ {CORE_MIN_MENTIONS} mentions)")
    if rejected_by_type:
        print(f"[filtre type] {len(rejected_by_type)} lieux écartés (mauvais type Nominatim)")
        # Échantillon des 10 premiers pour info
        sample = rejected_by_type[:10]
        for name, cls, typ in sample:
            print(f"   - {name!r} ({cls}/{typ})")
        if len(rejected_by_type) > 10:
            print(f"   ... et {len(rejected_by_type) - 10} autres")

    # Output
    out = {
        "_meta": {
            "generated": time.strftime("%Y-%m-%d"),
            "source": WP_API_BASE,
            "articles_count": len(articles),
            "places_count": len(geocoded),
            "languages": lang_counts,
            "filters": {
                "min_mentions": min_mentions,
                "prefix_filter": use_prefix_filter,
                "type_filter": use_type_filter,
            },
            "filter_stats": {
                "dropped_by_frequency": dropped_freq,
                "dropped_by_type": len(rejected_by_type),
            },
            "reports": {
                "articles_with_drive_pdfs": n_enriched,
                "pdfs_indexed": cached_count,
            },
        },
        "articles": [a.to_public() for a in articles],
        "places": [asdict(p) for p in sorted(geocoded, key=lambda x: -len(x.articles))],
    }
    guard_against_drop(OUTPUT_FILE, "places", len(geocoded), "lieux")
    OUTPUT_FILE.write_text(json.dumps(out, ensure_ascii=False, indent=2), "utf-8")
    print(f"\n✓ {OUTPUT_FILE} écrit ({len(geocoded)} lieux, {len(articles)} enquêtes, "
          f"dont {n_enriched} enrichi(s) par PDF)")

    # ============================================================
    # Sortie entités
    # ============================================================
    print("\n[entities] finalisation…")
    # Filtre fréquence (mêmes règles que pour les lieux : >=min_mentions, sauf curées)
    before_ent = len(entity_data)
    place_keys = {normalize_entity_key(p) for p in place_to_articles} | \
                 {normalize_entity_key(p.name) for p in geocoded}

    def is_noise(k: str, v: dict) -> bool:
        if v["curated"]:
            return False
        # Un lieu pris pour une personne ou une organisation
        if k in place_keys:
            return True
        # Personne désignée par un seul mot (« Traoré », « Francis ») : trop ambigu
        if v["type"] == "PERSON" and len(k.split()) < 2:
            return True
        return False

    filtered_entities = {
        k: v for k, v in entity_data.items()
        if (v["count"] >= min_mentions or v["curated"]) and not is_noise(k, v)
    }
    dropped_ent = before_ent - len(filtered_entities)
    print(f"[entities] {dropped_ent} entités écartées (mentionnées < {min_mentions} fois et non curées)")

    # Calcul des dates first/last seen
    article_dates = {a.id: a.date for a in articles}
    # Calcul des lieux co-mentionnés (lieux qui apparaissent dans les articles où l'entité est citée)
    place_articles_set: dict[str, set[str]] = {p: set(ids) for p, ids in place_to_articles.items()}
    geocoded_names = {pl.name: pl for pl in geocoded}  # pour ne garder que les lieux finalement géocodés
    for ent in filtered_entities.values():
        ent_articles = set(ent["articles"])
        # Co-mentions
        cooc: list[tuple[str, int]] = []
        for place, art_ids in place_articles_set.items():
            if place not in geocoded_names:
                continue  # ignore les lieux écartés par filtre type
            shared = len(ent_articles & art_ids)
            if shared > 0:
                cooc.append((place, shared))
        cooc.sort(key=lambda x: -x[1])
        ent["co_places"] = [
            {"place": p, "place_id": geocoded_names[p].id, "count": c}
            for p, c in cooc[:30]
        ]
        # First / last seen
        dates = [article_dates.get(aid) for aid in ent["articles"]]
        dates = [d for d in dates if d]
        ent["first_seen"] = min(dates) if dates else None
        ent["last_seen"] = max(dates) if dates else None

    # Co-mentions entité↔entité (top 10 par entité, pour suggestions de fiches liées)
    for ent in filtered_entities.values():
        ent_articles = set(ent["articles"])
        cooc_e: list[tuple[str, str, int]] = []
        for other_key, other_ent in filtered_entities.items():
            if other_key == ent["key"]:
                continue
            shared = len(ent_articles & set(other_ent["articles"]))
            if shared > 0:
                cooc_e.append((other_key, other_ent["name"], shared))
        cooc_e.sort(key=lambda x: -x[2])
        ent["co_entities"] = [
            {"key": k, "name": n, "count": c} for k, n, c in cooc_e[:10]
        ]

    # Date de décès (curation, champ « deceased » : AAAA-MM-JJ), affichée dans l'index
    for key, ent in filtered_entities.items():
        info = entity_curation.get(key)
        if isinstance(info, dict) and info.get("deceased"):
            ent["deceased"] = info["deceased"]
        # Date de la dernière relecture de la note (curation, champ « verifie » : AAAA-MM-JJ)
        if isinstance(info, dict) and info.get("verifie"):
            ent["verifie"] = info["verifie"]
        # Variantes du nom (liens approchés et recherche dans l'index)
        if isinstance(info, dict) and info.get("aliases"):
            ent["aliases"] = sorted({a.strip(" -–'’") for a in info["aliases"] if len(a.strip()) >= 3})

    # Écriture data/entities.json
    entities_out = {
        "_meta": {
            "generated": time.strftime("%Y-%m-%d"),
            "source": WP_API_BASE,
            "articles_count": len(articles),
            "entities_count": len(filtered_entities),
            "filter_stats": {
                "candidates": before_ent,
                "dropped_by_frequency": dropped_ent,
            },
            "type_breakdown": {
                "PERSON": sum(1 for e in filtered_entities.values() if e["type"] == "PERSON"),
                "ORG": sum(1 for e in filtered_entities.values() if e["type"] == "ORG"),
            },
        },
        "entities": sorted(filtered_entities.values(), key=lambda e: -e["count"]),
    }
    guard_against_drop(ENTITIES_FILE, "entities", len(filtered_entities), "entités")
    ENTITIES_FILE.write_text(json.dumps(entities_out, ensure_ascii=False, indent=2), "utf-8")
    print(f"✓ {ENTITIES_FILE} écrit ({len(filtered_entities)} entités)")

    # Crée un template de curation si pas existant
    if not ENTITIES_CURATION.exists():
        template = {
            "_doc": "Curation manuelle des entités (γ-light). Format : key -> {keep, aliases, canonical_name, type, notes}. Une entité absente de ce fichier est gérée en mode auto.",
            "_example_prigozhin": {
                "keep": True,
                "aliases": ["Yevgeny Prigozhin", "Evgueni Prigojine", "Пригожин"],
                "canonical_name": "Yevgeny Prigozhin",
                "type": "PERSON",
                "notes": "Fondateur de Wagner Group, mort en août 2023."
            }
        }
        ENTITIES_CURATION.write_text(json.dumps(template, ensure_ascii=False, indent=2), "utf-8")
        print(f"  ↳ {ENTITIES_CURATION} template créé")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--refresh", action="store_true", help="Ignore le cache d'articles")
    parser.add_argument("--regeocode", action="store_true", help="Ignore le cache de géocodage")
    parser.add_argument("--min-mentions", type=int, default=2,
                        help="Garde seulement les lieux mentionnés au moins N fois (défaut: 2)")
    parser.add_argument("--no-prefix-filter", action="store_true",
                        help="Désactive le filtre par préfixe (rues, bâtiments)")
    parser.add_argument("--no-type-filter", action="store_true",
                        help="Désactive le filtre par type Nominatim (villes/régions/pays)")
    args = parser.parse_args()
    run(
        refresh_articles=args.refresh,
        regeocode=args.regeocode,
        min_mentions=max(1, args.min_mentions),
        use_prefix_filter=not args.no_prefix_filter,
        use_type_filter=not args.no_type_filter,
    )


if __name__ == "__main__":
    main()
