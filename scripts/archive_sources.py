"""Archive les enquêtes et leurs rapports PDF sur la Wayback Machine (Internet Archive).

Si une page ou un PDF disparaît, la copie archivée reste consultable. Pour chaque
adresse (article, rapport Google Drive), le script cherche une copie existante, sinon
demande un archivage. Le résultat est gardé dans cache/archives.json, et le lien vers
la copie de chaque article est ajouté à data/data.json (champ « archive »).

Les demandes d'archivage anonymes sont limitées : quelques-unes par run, espacées.
Les adresses restantes sont reprises au run suivant.

    python scripts/archive_sources.py [--max-new 12] [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from datetime import date
from pathlib import Path

import requests

CACHE = Path("cache/archives.json")
UA = "MAPAEOW/1.0 (+https://github.com/Zufferdi/MAPAEOW; archivage des sources)"
AVAILABLE = "https://archive.org/wayback/available"
SAVE = "https://web.archive.org/save/"
DRIVE_RE = re.compile(r"drive\.google\.com/(?:file/d/|open\?id=)([\w-]{20,})")


def snapshot_for(session: requests.Session, url: str) -> str:
    """Copie la plus récente déjà présente sur la Wayback Machine, ou ''."""
    try:
        r = session.get(AVAILABLE, params={"url": url}, timeout=30)
        r.raise_for_status()
        snap = (r.json().get("archived_snapshots") or {}).get("closest") or {}
        if snap.get("available") and str(snap.get("status", "200")).startswith("2"):
            return snap["url"].replace("http://", "https://", 1)
    except Exception as e:
        print(f"  recherche impossible pour {url} : {e}")
    return ""


def request_save(session: requests.Session, url: str) -> str:
    """Demande un archivage ; renvoie l'adresse de la copie si elle est connue tout de suite."""
    try:
        r = session.get(SAVE + url, timeout=90, allow_redirects=False)
        loc = r.headers.get("Content-Location") or r.headers.get("Location") or ""
        if loc.startswith("/web/"):
            return "https://web.archive.org" + loc
        if loc.startswith("https://web.archive.org/web/"):
            return loc
        if r.status_code in (429, 503):
            print("  Wayback Machine saturée : arrêt pour ce run")
            raise RuntimeError("rate limited")
    except RuntimeError:
        raise
    except Exception as e:
        print(f"  archivage impossible pour {url} : {e}")
    return ""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-new", type=int, default=12, help="demandes d'archivage maximum par run")
    ap.add_argument("--max-minutes", type=float, default=10,
                    help="durée maximale : au-delà, on s'arrête proprement (le reste au run suivant)")
    ap.add_argument("--dry-run", action="store_true", help="applique le cache sans rien demander")
    args = ap.parse_args()

    data = json.loads(Path("data/data.json").read_text("utf-8"))
    posts = json.loads(Path("cache/articles.json").read_text("utf-8")) if Path("cache/articles.json").exists() else []
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}

    urls = [a["url"] for a in data.get("articles", []) if a.get("url")]
    for p in posts:
        html = p.get("content", {}).get("rendered", "") if isinstance(p.get("content"), dict) else ""
        for fid in DRIVE_RE.findall(html):
            urls.append(f"https://drive.google.com/file/d/{fid}/view")
        for u in re.findall(r'href="(https://alleyesonwagner\.org/wp-content/uploads/[^"]+?\.pdf)"', html, re.I):
            urls.append(u.replace("&amp;", "&"))
    urls = list(dict.fromkeys(urls))
    todo = [u for u in urls if not cache.get(u, {}).get("snapshot")]
    print(f"[archive] {len(urls)} adresses, {len(urls) - len(todo)} déjà archivées, {len(todo)} à traiter")

    if todo and not args.dry_run:
        s = requests.Session()
        s.headers["User-Agent"] = UA
        saves = 0
        deadline = time.monotonic() + args.max_minutes * 60
        CACHE.parent.mkdir(exist_ok=True)

        def save_cache():
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True), "utf-8")

        try:
            for u in todo:
                if time.monotonic() > deadline:
                    print(f"[archive] durée maximale atteinte ({args.max_minutes:g} min), suite au prochain run")
                    break
                snap = snapshot_for(s, u)
                time.sleep(1.5)
                if not snap and saves < args.max_new:
                    snap = request_save(s, u)
                    saves += 1
                    time.sleep(8)
                cache[u] = {"snapshot": snap, "checked": date.today().isoformat()}
                save_cache()  # à chaque adresse : rien n'est perdu si le run est interrompu
                if snap:
                    print(f"  ✓ {u}")
        except RuntimeError:
            pass
        save_cache()
        print(f"[archive] {saves} demande(s) d'archivage envoyée(s)")

    n = 0
    for a in data.get("articles", []):
        snap = cache.get(a.get("url", ""), {}).get("snapshot")
        if snap:
            a["archive"] = snap
            n += 1
        else:
            a.pop("archive", None)
    Path("data/data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), "utf-8")
    done = sum(1 for u in urls if cache.get(u, {}).get("snapshot"))
    print(f"[archive] {n} articles avec copie archivée ; {done}/{len(urls)} adresses archivées au total")
    return 0


if __name__ == "__main__":
    sys.exit(main())
