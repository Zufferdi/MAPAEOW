"""
Compare plusieurs méthodes d'extraction de texte sur les PDF Drive du cache.
Usage (dans GitHub Actions, qui a accès à Drive) : python tools/compare_pdf_extraction.py
Écrit pdf-compare/report.md et pdf-compare/<méthode>/<id>.txt
"""
import io, json, re, time
from pathlib import Path
import requests

OUT = Path("pdf-compare"); OUT.mkdir(exist_ok=True)
reports = json.loads(Path("cache/reports.json").read_text("utf-8"))
cur = json.loads(Path("entities_curation.json").read_text("utf-8"))

# Noms connus (curation) : mesure de couverture
names = set()
for k, v in cur.items():
    if k.startswith("_") or not isinstance(v, dict) or v.get("keep") is False:
        continue
    for n in [v.get("canonical_name"), v.get("name_en"), *(v.get("aliases") or [])]:
        if n and len(n) >= 6 and " " in n:
            names.add(n)

def download(fid):
    s = requests.Session()
    url = f"https://drive.google.com/uc?export=download&id={fid}"
    r = s.get(url, timeout=120)
    if "text/html" in r.headers.get("Content-Type", ""):
        m = re.search(r'name="confirm"\s+value="([^"]+)"', r.text) or re.search(r"confirm=([0-9A-Za-z_-]+)", r.text)
        uuid = re.search(r'name="uuid"\s+value="([^"]+)"', r.text)
        if m:
            params = {"export": "download", "id": fid, "confirm": m.group(1)}
            if uuid:
                params["uuid"] = uuid.group(1)
            r = s.get("https://drive.usercontent.google.com/download", params=params, timeout=180)
    return r.content if r.content[:4] == b"%PDF" else None

def m_pypdf(data):
    from pypdf import PdfReader
    return "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages)

def m_pypdf_layout(data):
    from pypdf import PdfReader
    return "\n".join((p.extract_text(extraction_mode="layout") or "") for p in PdfReader(io.BytesIO(data)).pages)

def m_pymupdf(data):
    import fitz
    with fitz.open(stream=data, filetype="pdf") as doc:
        return "\n".join(p.get_text("text", sort=True) for p in doc)

def m_pdfplumber(data):
    import pdfplumber
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        return "\n".join((p.extract_text(x_tolerance=1.5) or "") for p in pdf.pages)

METHODS = {"pypdf": m_pypdf, "pypdf_layout": m_pypdf_layout, "pymupdf": m_pymupdf, "pdfplumber": m_pdfplumber}

def metrics(text):
    words = re.findall(r"[A-Za-zÀ-ÿА-яЁё]+", text)
    n = max(len(words), 1)
    long_ = sum(len(w) > 20 for w in words)
    camel = len(re.findall(r"[a-zà-ÿ]{2}[A-ZÀ-Þ][a-zà-ÿ]", text))
    found = sum(1 for nm in names if re.search(re.escape(nm), text, re.I))
    return {"mots": len(words), "mots_>20_car": long_, "pct_longs": round(100 * long_ / n, 2),
            "collages_maj": camel, "noms_connus_trouvés": found}

rows, totals = [], {m: {"mots": 0, "mots_>20_car": 0, "collages_maj": 0, "noms_connus_trouvés": 0, "secondes": 0.0} for m in METHODS}
for fid, rep in reports.items():
    data = download(fid)
    if not data:
        rows.append((fid, "téléchargement impossible", {}))
        continue
    res = {}
    for m, fn in METHODS.items():
        t0 = time.time()
        try:
            text = fn(data)
        except Exception as e:
            text = ""; print(fid, m, "erreur", e)
        dt = time.time() - t0
        (OUT / m).mkdir(exist_ok=True)
        (OUT / m / f"{fid}.txt").write_text(text, "utf-8")
        mt = metrics(text); mt["secondes"] = round(dt, 1); res[m] = mt
        for k in totals[m]:
            totals[m][k] += mt.get(k, 0)
    rows.append((fid, rep.get("article_slug", ""), res))
    time.sleep(1)

L = ["# Comparaison des méthodes d'extraction PDF", "", f"{len(reports)} PDF, {len(names)} noms connus de la curation.", "",
     "## Totaux", "", "| méthode | mots | mots > 20 car. | collages (minuscule→Majuscule) | noms connus trouvés | secondes |", "|---|---|---|---|---|---|"]
for m, t in totals.items():
    L.append(f"| {m} | {t['mots']} | {t['mots_>20_car']} | {t['collages_maj']} | {t['noms_connus_trouvés']} | {round(t['secondes'],1)} |")
L += ["", "## Par PDF", "", "| PDF | article | " + " | ".join(f"{m} (longs / collages / noms)" for m in METHODS) + " |", "|---|---|" + "---|" * len(METHODS)]
for fid, slug, res in rows:
    cells = [f"{r['mots_>20_car']} / {r['collages_maj']} / {r['noms_connus_trouvés']}" if (r := res.get(m)) else "—" for m in METHODS]
    L.append(f"| {fid[:10]} | {slug} | " + " | ".join(cells) + " |")
(OUT / "report.md").write_text("\n".join(L) + "\n", "utf-8")
print("\n".join(L))
