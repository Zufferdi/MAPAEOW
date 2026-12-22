#!/usr/bin/env python3
"""Pages par pays : pays/<pays>.html (français) et pays/<pays>.en.html (anglais).

Pages statiques, régénérées à chaque run, lisibles sans JavaScript et trouvables par les
moteurs de recherche (contrairement à la carte). Pour chaque pays cité dans au moins
MIN_INVESTIGATIONS enquêtes :
- chiffres clés, carte intégrée centrée sur le pays ;
- enquêtes par année, avec les repères de curation/reperes.json ;
- les enquêtes, le livre et les rapports de l'ONU qui en parlent ;
- les acteurs les plus cités dans ces enquêtes (avec sanctions) et leurs relations validées ;
- les lieux du pays ; les flux d'or déclarés (UN Comtrade) quand il y en a ;
- un lien vers la carte avec la couche « Déforestation ».
Écrit aussi pays/index.html (liste) et data/pays.json (pays → page), lu par la carte.

    python scripts/build_country_pages.py
"""
from __future__ import annotations

import html
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "pays"
SITE = "https://zufferdi.github.io/MAPAEOW/"
MIN_INVESTIGATIONS = 8
SKIP = {"—", ""}
E = html.escape

L = {
    "fr": {
        "lang": "fr", "title": "{c} : les enquêtes d'All Eyes On Wagner",
        "desc": "{c} : {n} enquêtes d'All Eyes On Wagner / INPACT sur l'influence russe, {p} lieux, {a} acteurs.",
        "eyebrow": "All Eyes On Wagner · INPACT · Pays", "inv": "enquêtes", "places": "lieux cités", "actors": "acteurs",
        "sanctioned": "acteurs sanctionnés", "un": "rapports de l'ONU", "open_map": "Ouvrir la carte sur ce pays",
        "forest": "Voir la déforestation", "by_year": "Enquêtes par année", "investigations": "Enquêtes",
        "book": "Dans le livre « La Méthode Wagner »", "book_note": "Lou Osborn et Dimitri Zufferey, Éditions du Faubourg, 2025 (non publié en ligne).",
        "un_title": "Rapports des groupes d'experts de l'ONU", "un_note": "Sources complémentaires : rapports publics du Conseil de sécurité. Lien vers le PDF, à la page où le pays est cité.",
        "actors_title": "Acteurs les plus cités", "actors_note": "Personnes et organisations citées dans les enquêtes sur ce pays (nombre d'enquêtes communes).",
        "rel_title": "Relations établies entre ces acteurs", "places_title": "Lieux", "gold_title": "Or déclaré au départ de ce pays (UN Comtrade)",
        "gold_note": "Or non monétaire (SH 7108), en dollars courants ; la plus forte des déclarations de l'importateur et de l'exportateur. Une partie de l'or sort sans être déclarée.",
        "year": "Année", "dest": "Destination", "value": "Valeur", "weight": "Poids", "updated": "Mis à jour le", "index": "Tous les pays",
        "map": "Carte", "entities": "Index des acteurs", "path": "Chemin", "sanc": "sanctionné", "lang_switch": "English", "other_suffix": ".en.html",
        "list_title": "Pays", "list_h1": "Les enquêtes <em>par pays</em>", "list_intro": "Les pays cités dans au moins {m} enquêtes d'All Eyes On Wagner / INPACT.",
        "months": ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
        "via": "selon", "report": "Signaler une erreur",
    },
    "en": {
        "lang": "en", "title": "{c}: All Eyes On Wagner investigations",
        "desc": "{c}: {n} All Eyes On Wagner / INPACT investigations into Russian influence, {p} locations, {a} actors.",
        "eyebrow": "All Eyes On Wagner · INPACT · Country", "inv": "investigations", "places": "locations", "actors": "actors",
        "sanctioned": "sanctioned actors", "un": "UN reports", "open_map": "Open the map on this country",
        "forest": "See deforestation", "by_year": "Investigations per year", "investigations": "Investigations",
        "book": "In the book “La Méthode Wagner”", "book_note": "Lou Osborn and Dimitri Zufferey, Éditions du Faubourg, 2025 (in French, not published online).",
        "un_title": "UN panel of experts reports", "un_note": "Additional sources: public Security Council reports. Links open the PDF (in French) at the page citing the country.",
        "actors_title": "Most cited actors", "actors_note": "People and organisations cited in the investigations on this country (shared investigations).",
        "rel_title": "Relations established between these actors", "places_title": "Locations", "gold_title": "Gold declared leaving this country (UN Comtrade)",
        "gold_note": "Non-monetary gold (HS 7108), current dollars; the higher of the importer's and exporter's declarations. Part of the gold leaves undeclared.",
        "year": "Year", "dest": "Destination", "value": "Value", "weight": "Weight", "updated": "Updated", "index": "All countries",
        "map": "Map", "entities": "Actor index", "path": "Path", "sanc": "sanctioned", "lang_switch": "Français", "other_suffix": ".html",
        "list_title": "Countries", "list_h1": "Investigations <em>by country</em>", "list_intro": "Countries cited in at least {m} All Eyes On Wagner / INPACT investigations.",
        "months": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        "via": "per", "report": "Report an error",
    },
}
GOLD_ISO = {"République centrafricaine": "CAF", "Mali": "MLI", "Soudan": "SDN", "Burkina Faso": "BFA",
            "Niger": "NER", "Libye": "LBY", "Madagascar": "MDG"}


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def load(rel, default):
    try:
        return json.loads((ROOT / rel).read_text("utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def fmt_month(d: str, T) -> str:
    y, m = d[:4], d[5:7]
    return f"{T['months'][int(m) - 1]} {y}" if m else y


def money(v: float, lang: str) -> str:
    if v >= 1e9:
        s = f"{v / 1e9:.2f}".replace(".", "," if lang == "fr" else ".")
        return f"{s} Md$" if lang == "fr" else f"{s} bn $"
    s = f"{v / 1e6:.1f}".replace(".", "," if lang == "fr" else ".")
    return f"{s} M$" if lang == "fr" else f"{s} m $"


def bars_svg(counts: dict[int, int], reperes: list, lang: str) -> str:
    if not counts:
        return ""
    y0, y1 = min(counts), max(max(counts), date.today().year)
    years = list(range(y0, y1 + 1))
    W, H, pad = 640, 150, 28
    bw = (W - 2 * pad) / len(years)
    mx = max(counts.values())
    parts = []
    for i, y in enumerate(years):
        n = counts.get(y, 0)
        h = (H - 50) * n / mx if mx else 0
        x = pad + i * bw
        parts.append(f'<rect x="{x + 4:.1f}" y="{H - 24 - h:.1f}" width="{bw - 8:.1f}" height="{h:.1f}" class="bar"><title>{y} : {n}</title></rect>')
        if n:
            parts.append(f'<text x="{x + bw / 2:.1f}" y="{H - 28 - h:.1f}" class="n">{n}</text>')
        parts.append(f'<text x="{x + bw / 2:.1f}" y="{H - 8}" class="y">{y}</text>')
    for r in reperes:
        try:
            y, m = int(r["date"][:4]), int(r["date"][5:7])
        except (ValueError, KeyError):
            continue
        if y0 <= y <= y1:
            x = pad + (y - y0 + (m - 0.5) / 12) * bw
            parts.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="12" y2="{H - 24}" class="rep"><title>{E(r["date"])} — {E(r.get(lang) or r["fr"])}</title></line>')
    return f'<svg class="bars" viewBox="0 0 {W} {H}" role="img">{"".join(parts)}</svg>'


def page(lang, c, info, ctx) -> str:
    T = L[lang]
    name = info["name_en"] if lang == "en" else c
    slug = info["slug"]
    nmap = lambda e: (e.get("name_en") if lang == "en" and e.get("name_en") else e["name"])
    lat, lng, z = info["view"]
    embed = f"../?embed=1&frise=0#vue={lat:.2f},{lng:.2f},{z}&ui={lang}"
    full = f"../#vue={lat:.2f},{lng:.2f},{z}&ui={lang}"
    forest = f"../#vue={lat:.2f},{lng:.2f},{z}&layers=markers,cats,forest&ui={lang}"
    s = []
    s.append(f'<section class="tiles"><div><b>{info["n_inv"]}</b>{T["inv"]}</div><div><b>{len(info["places"])}</b>{T["places"]}</div>'
             f'<div><b>{len(info["actors"])}</b>{T["actors"]}</div><div><b>{info["n_sanc"]}</b>{T["sanctioned"]}</div>'
             + (f'<div><b>{len(info["un"])}</b>{T["un"]}</div>' if info["un"] else "") + "</section>")
    s.append(f'<div class="mapbox"><iframe src="{E(embed)}" title="{E(name)}" loading="lazy"></iframe></div>'
             f'<p class="links"><a href="{E(full)}">{T["open_map"]} →</a> · <a href="{E(forest)}">{T["forest"]} →</a></p>')
    s.append(f'<h2>{T["by_year"]}</h2>{bars_svg(info["by_year"], ctx["reperes"], lang)}')
    # Enquêtes (une version par enquête, dans la langue de la page si elle existe)
    items = []
    for g in info["groups"]:
        a = g.get(lang) or g.get("fr") or g.get("en") or next(iter(g.values()))
        items.append(f'<li><span class="d">{E(fmt_month(a["date"], T))}</span> <a href="{E(a["url"])}" target="_blank" rel="noopener">{E(a["title"])}</a>'
                     f' <span class="cat">{E(a.get("category", ""))}</span></li>')
    s.append(f'<h2>{T["investigations"]} ({info["n_inv"]})</h2><ul class="list">{"".join(items)}</ul>')
    if info["book"]:
        s.append(f'<h2>{T["book"]}</h2><ul class="list">' + "".join(
            f'<li><span class="d">p. {E(a["source"]["pages"])}</span> {E(a["source"]["chapter"])}</li>' for a in info["book"])
            + f'</ul><p class="note">{T["book_note"]}</p>')
    if info["un"]:
        rows = []
        for a, pages in info["un"]:
            href = (a["source"].get("pdf") or a["url"]) + (f"#page={pages[0]}" if pages else "")
            ttl = a["source"].get("title_en") if lang == "en" and a["source"].get("title_en") else a["title"]
            rows.append(f'<li><span class="d">{E(a["date"][:4])}</span> <a href="{E(href)}" target="_blank" rel="noopener">{E(ttl)}</a>'
                        + (f' <span class="cat">p. {E(", ".join(map(str, pages[:6])))}</span>' if pages else "") + "</li>")
        s.append(f'<h2>{T["un_title"]}</h2><ul class="list">{"".join(rows)}</ul><p class="note">{T["un_note"]}</p>')
    # Acteurs
    rows = []
    for e, n in info["actors"][:24]:
        sanc = f' <span class="sanc">{T["sanc"]}</span>' if e["key"] in ctx["sanctioned"] else ""
        rows.append(f'<li><a href="../entities/#entity={E(e["key"])}">{E(nmap(e))}</a>{sanc} <span class="cat">{n}</span></li>')
    s.append(f'<h2>{T["actors_title"]}</h2><p class="note">{T["actors_note"]}</p><ul class="cols">{"".join(rows)}</ul>')
    if info["rels"]:
        types = ctx["rel_types"]
        rr = []
        for r, a, b in info["rels"][:30]:
            t = types.get(r["type"], {})
            verb = t.get(lang) or t.get("fr") or r["type"]
            src = f' · <a href="{E(r["article_url"])}" target="_blank" rel="noopener">{T["via"]} {E(r["article_title"][:70])}</a>' if r.get("article_url") else ""
            rr.append(f'<li><b>{E(nmap(a))}</b> <em>{E(verb)}</em> <b>{E(nmap(b))}</b>{" (" + E(r["period"]) + ")" if r.get("period") else ""}{src}</li>')
        s.append(f'<h2>{T["rel_title"]}</h2><ul class="list rels">{"".join(rr)}</ul>'
                 f'<p class="links"><a href="../entities/chemin.html">{T["path"]} →</a></p>')
    pl = "".join(f'<li><a href="../#place={E(p["id"])}&ui={lang}">{E(p.get("name_en") if lang == "en" and p.get("name_en") else p["name"])}</a> <span class="cat">{n}</span></li>'
                 for p, n in info["places"][:40])
    s.append(f'<h2>{T["places_title"]}</h2><ul class="cols">{pl}</ul>')
    if info["gold"]:
        cn = ctx["gold_countries"]
        rows = "".join(f'<tr><td>{f["year"]}</td><td>{E((cn.get(f["to"]) or {}).get(lang, f["to"]))}</td><td>{money(f["usd"], lang)}</td>'
                       f'<td>{(f["kg"] / 1000):.1f} t</td></tr>' for f in info["gold"][:15])
        s.append(f'<h2>{T["gold_title"]}</h2><table><thead><tr><th>{T["year"]}</th><th>{T["dest"]}</th><th>{T["value"]}</th><th>{T["weight"]}</th></tr></thead>'
                 f'<tbody>{rows}</tbody></table><p class="note">{T["gold_note"]}</p>')
    other = f'{slug}{T["other_suffix"]}'
    canon = f"{SITE}pays/{slug}{'.en' if lang == 'en' else ''}.html"
    title = T["title"].format(c=name)
    desc = T["desc"].format(c=name, n=info["n_inv"], p=len(info["places"]), a=len(info["actors"]))
    report = f"https://github.com/Zufferdi/MAPAEOW/issues/new?title={E('[Signalement] pays : ' + c)}&labels=signalement"
    return f"""<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{E(canon)}">
<link rel="alternate" hreflang="{'fr' if lang == 'en' else 'en'}" href="{E(SITE + 'pays/' + other)}">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:image" content="{SITE}assets/og-image.png">
<meta property="og:url" content="{E(canon)}">
<link rel="icon" href="../assets/favicon.ico">
<link rel="stylesheet" href="pays.css">
</head>
<body>
<nav><a href="../">{T["map"]}</a><a href="./{'index.en.html' if lang == 'en' else ''}">{T["index"]}</a><a href="../entities/">{T["entities"]}</a><a href="{E(other)}" lang="{'fr' if lang == 'en' else 'en'}">{T["lang_switch"]}</a></nav>
<main>
<div class="eyebrow">{T["eyebrow"]}</div>
<h1>{E(name)}</h1>
{"".join(s)}
<p class="foot">{T["updated"]} {E(ctx["generated"])} · <a href="{report}" target="_blank" rel="noopener">⚑ {T["report"]}</a></p>
</main>
<script src="../js/analytics.js"></script>
</body>
</html>
"""


def list_page(lang, countries, ctx) -> str:
    T = L[lang]
    items = "".join(
        f'<li><a href="{E(i["slug"])}{".en" if lang == "en" else ""}.html">{E(i["name_en"] if lang == "en" else c)}</a> '
        f'<span class="cat">{i["n_inv"]} {T["inv"]}</span></li>' for c, i in countries)
    return f"""<!DOCTYPE html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(T['list_title'])} · All Eyes On Wagner</title><meta name="description" content="{E(T['list_intro'].format(m=MIN_INVESTIGATIONS))}">
<link rel="icon" href="../assets/favicon.ico"><link rel="stylesheet" href="pays.css"></head>
<body><nav><a href="../">{T["map"]}</a><a href="../entities/">{T["entities"]}</a><a href="{'index.html' if lang == 'en' else 'index.en.html'}">{T["lang_switch"]}</a></nav>
<main><div class="eyebrow">All Eyes On Wagner · INPACT</div><h1>{T["list_h1"]}</h1><p class="note">{E(T["list_intro"].format(m=MIN_INVESTIGATIONS))}</p>
<ul class="cols big">{items}</ul><p class="foot">{T["updated"]} {E(ctx["generated"])}</p></main>
<script src="../js/analytics.js"></script></body></html>
"""


def main() -> int:
    data = load("data/data.json", {"articles": [], "places": [], "_meta": {}})
    ents = load("data/entities.json", {"entities": [], "_meta": {}})
    sanc = load("data/sanctions.json", {"entities": {}})
    gold = load("data/or.json", {})
    reperes = load("curation/reperes.json", {}).get("reperes", [])
    A = {a["id"]: a for a in data["articles"]}
    E_by = {e["key"]: e for e in ents["entities"]}
    ctx = {"reperes": reperes, "generated": data["_meta"].get("generated", date.today().isoformat()),
           "sanctioned": {k for k, v in sanc.get("entities", {}).items() if v.get("status") == "confirmed"},
           "rel_types": ents.get("_meta", {}).get("relation_types", {}), "gold_countries": gold.get("countries", {})}

    by_country = defaultdict(lambda: {"arts": set(), "places": [], "un": {}})
    for p in data["places"]:
        c = p.get("country") or ""
        if c in SKIP:
            continue
        bc = by_country[c]
        bc["name_en"] = p.get("country_en") or c
        bc["places"].append(p)
        for aid in p["articles"]:
            a = A.get(aid)
            if not a:
                continue
            if (a.get("source") or {}).get("type") == "onu":
                pages = (a["source"].get("place_pages") or {}).get(p["name"], [])
                bc["un"].setdefault(aid, set()).update(pages)
            else:
                bc["arts"].add(aid)

    countries = []
    for c, bc in by_country.items():
        arts = [A[x] for x in bc["arts"]]
        web = [a for a in arts if not (a.get("source") or {}).get("book")]
        book = sorted([a for a in arts if (a.get("source") or {}).get("book")], key=lambda a: a["id"])
        groups = defaultdict(dict)
        for a in web:
            groups[a.get("group") or a["id"]][a.get("lang", "fr")] = a
        n_inv = len(groups) + (1 if book else 0)
        if n_inv < MIN_INVESTIGATIONS:
            continue
        glist = sorted(groups.values(), key=lambda g: max(x["date"] for x in g.values()), reverse=True)
        by_year = Counter(int(max(x["date"] for x in g.values())[:4]) for g in groups.values())
        art_ids = set(bc["arts"])
        actors = []
        for e in ents["entities"]:
            shared = {(A[x].get("source") or {}).get("book") or A[x].get("group") or x for x in e.get("articles", []) if x in art_ids}
            if len(shared) >= 2:
                actors.append((e, len(shared)))
        actors.sort(key=lambda t: (-t[1], t[0]["name"]))
        top = {e["key"] for e, _ in actors[:40]}
        rels, seen = [], set()
        for e, _ in actors[:40]:
            for r in e.get("relations", []):
                if r["dir"] == "out" and r["other"] in top and r["id"] not in seen:
                    seen.add(r["id"])
                    rels.append((r, e, E_by.get(r["other"], {"name": r["other_name"], "key": r["other"]})))
        places = sorted(((p, len({(A[x].get("group") or x) for x in p["articles"] if x in A and not (A[x].get("source") or {}).get("type") == "onu"}))
                         for p in bc["places"] if p["name"] != c), key=lambda t: -t[1])
        pts = [(p["lat"], p["lng"]) for p in bc["places"]]
        lat = sum(x for x, _ in pts) / len(pts)
        lng = sum(y for _, y in pts) / len(pts)
        span = max(max(x for x, _ in pts) - min(x for x, _ in pts), max(y for _, y in pts) - min(y for _, y in pts), 1)
        z = 6 if span < 8 else 5 if span < 16 else 4 if span < 30 else 3
        un = sorted(((A[k], sorted(v)) for k, v in bc["un"].items()), key=lambda t: t[0]["date"], reverse=True)
        iso = GOLD_ISO.get(c)
        g = sorted([f for f in gold.get("flows", []) if f["from"] == iso], key=lambda f: (-f["year"], -f["usd"])) if iso else []
        countries.append((c, {
            "slug": slugify(c), "name_en": bc["name_en"], "n_inv": n_inv, "groups": glist, "book": book, "un": un,
            "by_year": dict(by_year), "actors": actors, "rels": rels, "places": places, "gold": g,
            "n_sanc": sum(1 for e, _ in actors if e["key"] in ctx["sanctioned"]), "view": (lat, lng, z),
        }))
    countries.sort(key=lambda t: -t[1]["n_inv"])

    OUT.mkdir(exist_ok=True)
    keep = {"pays.css", "index.html", "index.en.html"}
    for c, info in countries:
        for lang in ("fr", "en"):
            fn = f"{info['slug']}{'.en' if lang == 'en' else ''}.html"
            keep.add(fn)
            (OUT / fn).write_text(page(lang, c, info, ctx), "utf-8")
    (OUT / "index.html").write_text(list_page("fr", countries, ctx), "utf-8")
    (OUT / "index.en.html").write_text(list_page("en", countries, ctx), "utf-8")
    for f in OUT.glob("*.html"):
        if f.name not in keep:
            f.unlink()
    (ROOT / "data" / "pays.json").write_text(json.dumps(
        {"_doc": "Pays qui ont une page (scripts/build_country_pages.py) : nom français → page.",
         "pays": {c: i["slug"] for c, i in countries}}, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"pays/ : {len(countries)} pays ({', '.join(c for c, _ in countries[:8])}…)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
