#!/usr/bin/env python3
"""
Actualiser les articles de la carte depuis un ordinateur de l'équipe
=====================================================================

Le site alleyesonwagner.org refuse l'API aux serveurs de GitHub (filtre de
sécurité). Ce script récupère donc les articles depuis VOTRE ordinateur, puis
les envoie dans le dépôt : GitHub met alors la carte à jour tout seul.

Utilisation (dans le dossier du dépôt) :

    python actualiser_articles.py            # récupère et montre ce qui a changé
    python actualiser_articles.py --envoyer  # récupère puis envoie sur GitHub (git)

Sans --envoyer, déposez ensuite les deux fichiers du dossier cache/
(articles.json et categories.json) sur GitHub : voir ACTUALISER.md.

Aucune installation nécessaire : Python 3.8 ou plus suffit.
Le script reste à 1 requête par seconde, sous la limite fixée par l'hébergeur.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

SITE = "https://alleyesonwagner.org/wp-json/wp/v2"
# Champs gardés. On ne les demande PAS au site via _fields : son proxy renvoie
# alors sa page d'accueil (HTML) au lieu des données. On filtre ici.
FIELDS = ("id", "date", "modified", "link", "slug", "title", "categories", "content", "excerpt",
          "jetpack_featured_media_url")
PER_PAGE = 20
MIN_INTERVAL = 1.1          # secondes entre deux requêtes (limite hébergeur : < 2 req/s)
MAX_RETRIES = 4
USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
ARTICLES = CACHE / "articles.json"
CATEGORIES = CACHE / "categories.json"

try:  # accents corrects dans le terminal Windows
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

_last = 0.0


class SiteRefuse(Exception):
    pass


def get_json(site: str, path: str, params: dict):
    """GET limité à 1 requête/s, avec reprise sur 429/503 et erreurs réseau."""
    global _last
    url = f"{site}/{path}?{urllib.parse.urlencode(params)}"
    delay = 5.0
    for attempt in range(MAX_RETRIES + 1):
        wait = MIN_INTERVAL - (time.monotonic() - _last)
        if wait > 0:
            time.sleep(wait)
        _last = time.monotonic()
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                ctype = r.headers.get("Content-Type", "")
                body = r.read().decode("utf-8")
            if "json" not in ctype.lower():
                raise SiteRefuse(f"le site a renvoyé une page web au lieu des données ({ctype}).")
            return json.loads(body)
        except urllib.error.HTTPError as e:
            if e.code == 400:          # page au-delà de la dernière : fin de la liste
                return []
            if e.code in (429, 503) and attempt < MAX_RETRIES:
                ra = e.headers.get("Retry-After", "")
                pause = float(ra) if ra.isdigit() else delay
                print(f"  … le site demande de ralentir ({e.code}), pause de {pause:.0f} s")
                time.sleep(pause)
                delay *= 2
                continue
            raise
        except urllib.error.URLError as e:
            if attempt == MAX_RETRIES:
                raise
            print(f"  … erreur réseau ({e.reason}), nouvelle tentative dans {delay:.0f} s")
            time.sleep(delay)
            delay *= 2
    raise RuntimeError("échec après plusieurs tentatives")


def fetch_all(site: str, path: str, params: dict) -> list:
    items, page = [], 1
    while True:
        batch = get_json(site, path, {**params, "per_page": PER_PAGE, "page": page})
        if not batch:
            break
        items.extend(batch)
        if path == "posts":
            print(f"  page {page} : {len(batch)} articles (total {len(items)})")
        if len(batch) < PER_PAGE:
            break
        page += 1
    return items


def title_of(p: dict) -> str:
    t = p.get("title")
    return (t.get("rendered") if isinstance(t, dict) else str(t or "")).strip()


def fingerprint(p: dict) -> str:
    c = p.get("content")
    c = c.get("rendered") if isinstance(c, dict) else str(c or "")
    return hashlib.sha1((title_of(p) + c).encode("utf-8")).hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description="Actualise les articles de la carte depuis votre ordinateur.")
    ap.add_argument("--envoyer", action="store_true", help="envoie le résultat sur GitHub avec git (commit + push)")
    ap.add_argument("--site", default=SITE, help=argparse.SUPPRESS)  # pour les tests
    args = ap.parse_args()

    old = json.loads(ARTICLES.read_text("utf-8")) if ARTICLES.exists() else []
    old_by_slug = {p.get("slug"): p for p in old}

    print(f"Récupération des articles depuis {args.site} (1 requête par seconde)…")
    try:
        cats = [{"id": c["id"], "name": c["name"]} for c in fetch_all(args.site, "categories", {})]
        posts = [{k: p[k] for k in FIELDS if k in p} for p in fetch_all(args.site, "posts", {})]
    except SiteRefuse as e:
        print(f"\n✗ {e}\n  Vérifiez que vous lancez le script depuis un ordinateur de l'équipe, pas depuis GitHub.")
        return 1
    except Exception as e:
        print(f"\n✗ Impossible de joindre le site : {e}")
        return 1

    # Garde-fou : ne jamais remplacer le cache par une liste plus courte (site partiellement en panne…)
    if old and len(posts) < len(old):
        print(f"\n✗ Le site renvoie {len(posts)} articles, contre {len(old)} en cache. Rien n'est modifié.")
        print("  Réessayez plus tard ; si des articles ont vraiment été supprimés, prévenez la personne qui gère la carte.")
        return 1

    new = [p for p in posts if p.get("slug") not in old_by_slug]
    changed = [p for p in posts if p.get("slug") in old_by_slug
               and fingerprint(p) != fingerprint(old_by_slug[p["slug"]])]

    print(f"\n✓ {len(posts)} articles récupérés ({len(old)} en cache).")
    if new:
        print(f"\n{len(new)} nouvel(s) article(s) :")
        for p in sorted(new, key=lambda p: p.get("date", "")):
            print(f"  + {p.get('date', '')[:10]}  {title_of(p)}")
    if changed:
        print(f"\n{len(changed)} article(s) modifié(s) depuis la dernière actualisation :")
        for p in changed:
            print(f"  ~ {p.get('date', '')[:10]}  {title_of(p)}")
    if not new and not changed:
        print("Aucun changement : la carte est déjà à jour.")
        return 0

    CACHE.mkdir(exist_ok=True)
    ARTICLES.write_text(json.dumps(posts, ensure_ascii=False), "utf-8")
    CATEGORIES.write_text(json.dumps({str(c["id"]): c["name"] for c in cats}, ensure_ascii=False), "utf-8")
    print(f"\nFichiers mis à jour : {ARTICLES.relative_to(ROOT)} et {CATEGORIES.relative_to(ROOT)}")

    if not args.envoyer:
        print("\nÉtape suivante : déposez ces deux fichiers sur GitHub (voir ACTUALISER.md),")
        print("ou relancez avec --envoyer si git est installé.")
        return 0

    msg = f"📰 Actualisation des articles ({len(new)} nouveau(x), {len(changed)} modifié(s))"
    try:
        subprocess.run(["git", "-C", str(ROOT), "pull", "--rebase", "--autostash"], check=True)
        subprocess.run(["git", "-C", str(ROOT), "add", str(ARTICLES), str(CATEGORIES)], check=True)
        subprocess.run(["git", "-C", str(ROOT), "commit", "-m", msg], check=True)
        subprocess.run(["git", "-C", str(ROOT), "push"], check=True)
    except (subprocess.CalledProcessError, FileNotFoundError) as e:
        print(f"\n✗ L'envoi avec git a échoué ({e}). Les fichiers sont prêts : déposez-les à la main (ACTUALISER.md).")
        return 1
    print("\n✓ Envoyé. GitHub met la carte à jour (onglet Actions, environ 10 minutes).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
