"""Test de fumée du site : chaque page s'ouvre sans erreur JavaScript et affiche l'essentiel.

    pip install playwright && playwright install chromium
    python tests/smoke.py                 # sert le dépôt sur un port local et teste
    LEAFLET_DIR=/chemin/node_modules python tests/smoke.py   # sans accès à unpkg.com (copie locale)

Les tuiles de carte et les polices externes ne sont pas chargées (inutiles au test).
"""
from __future__ import annotations

import asyncio
import functools
import http.server
import os
import re
import sys
import threading
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
LEAFLET_DIR = os.environ.get("LEAFLET_DIR")

# page, élément attendu, texte attendu (facultatif)
PAGES = [
    ("index.html", ".leaflet-container", None),
    ("index.html?ui=en", ".leaflet-container", None),
    ("entities/", ".entity-row", None),
    ("entities/#entity=africa%20coprs", ".detail-name", "Africa Corps"),   # lien approché
    ("entities/?ui=en#entity=wagner%20group", ".detail-name", None),
    ("entities/chemin.html", "body", None),
    ("valider.html", "#counts", "validées"),
    ("corriger.html", "#counts", "à trancher"),
    ("etat.html", "main", None),
    ("actualiser.html", "body", None),
]


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


async def route(r):
    u = r.request.url
    if "127.0.0.1" in u:
        return await r.continue_()
    m = re.search(r"unpkg\.com/(leaflet(?:\.heat)?)@[^/]+/(.*)$", u)
    if m:
        if LEAFLET_DIR:
            return await r.fulfill(path=os.path.join(LEAFLET_DIR, m.group(1), m.group(2)))
        return await r.continue_()
    await r.fulfill(status=204, body="")      # tuiles, polices, statistiques, API GitHub : inutiles ici


async def main() -> int:
    srv = serve()
    base = f"http://127.0.0.1:{srv.server_address[1]}/"
    pays = sorted(p.name for p in (ROOT / "pays").glob("*.html") if not p.name.endswith(".en.html"))
    pages = PAGES + ([(f"pays/{pays[0]}", "h1", None)] if pays else [])
    failures = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for path, sel, text in pages:
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900})
            await ctx.route("**/*", route)
            page = await ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            try:
                await page.goto(base + path, wait_until="load", timeout=30000)
                await page.wait_for_selector(sel, timeout=15000)
                if text:
                    await page.wait_for_function(
                        "([s, t]) => [...document.querySelectorAll(s)].some(n => n.textContent.includes(t))",
                        arg=[sel, text], timeout=15000)
                await page.wait_for_timeout(500)
            except Exception as e:
                errors.append(f"{type(e).__name__}: {str(e).splitlines()[0]}")
            status = "✓" if not errors else "✗"
            print(f"{status} {path}" + ("" if not errors else "\n    " + "\n    ".join(errors[:5])))
            if errors:
                failures.append(path)
            await ctx.close()
        await browser.close()
    srv.shutdown()
    print(f"\n{len(pages) - len(failures)}/{len(pages)} pages sans erreur")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
