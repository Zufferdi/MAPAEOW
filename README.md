# MAPAEOW — Cartographie des enquêtes All Eyes On Wagner

Carte web interactive et bilingue (FR / EN) des enquêtes d'[All Eyes On Wagner](https://alleyesonwagner.org)
et d'INPACT : chaque lieu cité, chaque acteur, leurs relations et leurs sanctions, avec les
rapports de l'ONU et le livre *La Méthode Wagner* comme sources. Mise à jour automatique
chaque semaine.

**En ligne** : https://zufferdi.github.io/MAPAEOW/

## Les pages

| Page | Pour quoi faire |
|---|---|
| [Carte](https://zufferdi.github.io/MAPAEOW/) | lieux des enquêtes, frise, couches (or, déforestation, incidents armés, réseau), visites guidées |
| [Index des entités](https://zufferdi.github.io/MAPAEOW/entities/) | fiche de chaque personne ou organisation : identité, note, sanctions, chronologie, réseau, relations, enquêtes |
| [Chemin](https://zufferdi.github.io/MAPAEOW/entities/chemin.html) | relier deux acteurs par leurs relations établies |
| [Pays](https://zufferdi.github.io/MAPAEOW/pays/) | une page par pays (enquêtes, acteurs, lieux) |
| [État de la base](https://zufferdi.github.io/MAPAEOW/etat.html) | chiffres, derniers relevés, points à vérifier |
| [Valider les relations](https://zufferdi.github.io/MAPAEOW/valider.html) | accepter ou écarter les relations proposées (clé GitHub) |
| [Valider les corrections](https://zufferdi.github.io/MAPAEOW/corriger.html) | correspondances à vérifier, fiches à relire, noms, corrections : en un clic (clé GitHub) |
| [Actualiser](https://zufferdi.github.io/MAPAEOW/actualiser.html) | relire le site d'AEOW sans attendre lundi (clé GitHub) |

Mode d'emploi de la carte : [`docs/USAGE.md`](docs/USAGE.md).

## Ce qui tourne tout seul

Le robot GitHub (`.github/workflows/update-data.yml`) relève un thème par jour, du lundi au
jeudi vers 3 h 30 UTC (rattrapage vers 15 h 40 UTC si le premier créneau a manqué), puis
reconstruit carte, index, pages par pays et export :

| Jour | Relevé |
|---|---|
| Lundi | nouveaux articles d'AEOW, résumés IA, traductions anglaises |
| Mardi | sanctions (OpenSanctions), Wikidata, War & Sanctions, Offshore Leaks, registre russe, fiches d'identité |
| Mercredi | rapports de l'ONU, flux d'or (UN Comtrade), incidents armés (UCDP) |
| Jeudi | archives Wayback, contrôles de cohérence, fiches à relire |

À chaque modification, `validate.yml` vérifie les fichiers de données et ouvre chaque page du site
(test de fumée) : une erreur bloque avant publication.

**Secrets du dépôt** (Settings → Secrets → Actions) : `ANTHROPIC_API_KEY` (résumés et
traductions), `UCDP_TOKEN` (couche Incidents), `OPENSANCTIONS_API_KEY` (facultatif : registre russe des sociétés).

## Ce qu'il reste à faire à la main

Toutes les deux semaines (jeudi soir, heure des Samoa), un ticket « Curation du … » est ouvert et
vous est assigné (e-mail GitHub) avec le nombre de propositions à trancher et un lien direct vers
chaque lot (`.github/workflows/rappel-curation.yml`). Ce qu'il contient :


- **Chaque semaine** : trancher les propositions de [corriger.html](https://zufferdi.github.io/MAPAEOW/corriger.html)
  (fiches à relire du jeudi) et de [valider.html](https://zufferdi.github.io/MAPAEOW/valider.html)
  (relations des nouveaux articles).
- **Correspondances à vérifier** (lot « verifier-… » de [corriger.html](https://zufferdi.github.io/MAPAEOW/corriger.html)) :
  pour chaque sanction, fiche Wikidata, War & Sanctions ou Offshore Leaks trouvée par le nom,
  « Même entité » ou « Homonyme » (un homonyme écarté ne revient plus).
- **Noms** (lot « noms-… » de corriger.html) : pour chaque nouvelle personne au nom russe,
  biélorusse ou ukrainien, la forme française (Dmitri Outkine) et la forme anglaise (Dmitry Utkin)
  proposées ; l'index affiche l'une en français, l'autre en anglais.
- **Quand le ticket « Curation à faire » s'ouvre** : nouvelles entités à nommer ou écarter,
  rapports PDF à déposer dans [`rapports/`](rapports/).
- **Signalements** : le bouton « Signaler une erreur » des fiches ouvre un ticket GitHub.

## Règles éditoriales

- Ne sont lus que les enquêtes et rapports d'**All Eyes On Wagner / INPACT**, les rapports des
  groupes d'experts de l'ONU et le livre (dont seules des données dérivées et de courtes
  citations sont publiées).
- **Pas de particuliers** : ni recrues, ni victimes, ni témoins, ni sources, ni membres de la
  famille comme entités ou relations.
- Une relation n'est publiée que si **un passage d'enquête l'établit**, sans déduction ; elle est
  validée à la main.
- Les requêtes vers alleyesonwagner.org restent sous 1 par seconde.

## Pour aller plus loin

- [`docs/TECHNIQUE.md`](docs/TECHNIQUE.md) : architecture, pipeline, scripts, curation, données
- [`docs/ACTUALISER.md`](docs/ACTUALISER.md) : relire le site à la demande
- [`docs/CHANTIERS.md`](docs/CHANTIERS.md) : idées étudiées et mises de côté
- Lancer en local : `pip install -r requirements.txt`, puis `python scripts/pipeline.py` et
  `python -m http.server 8000` ; tests : `python tests/smoke.py`

## Crédits et sources de données

- Carte : [Leaflet](https://leafletjs.com), [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat),
  fond Esri Dark Gray Canvas, [OpenStreetMap](https://www.openstreetmap.org/copyright) ;
  géocodage [Nominatim](https://nominatim.org)
- Sanctions : [OpenSanctions](https://www.opensanctions.org) (CC BY-NC 4.0, usage non commercial)
- Bases croisées : [Wikidata](https://www.wikidata.org) (CC0), War & Sanctions
  ([renseignement militaire ukrainien](https://war-sanctions.gur.gov.ua/)), [ICIJ Offshore Leaks](https://offshoreleaks.icij.org) (ODbL)
- Rapports des groupes d'experts de l'[ONU](https://documents.un.org) ; flux d'or
  [UN Comtrade](https://comtradeplus.un.org) ; déforestation Hansen / UMD via
  [Global Forest Watch](https://www.globalforestwatch.org) (CC BY 4.0) ; incidents armés
  [UCDP, Université d'Uppsala](https://ucdp.uu.se) (Sundberg & Melander 2013)
- Extraction : [spaCy](https://spacy.io), [pdfplumber](https://github.com/jsvine/pdfplumber),
  [RapidFuzz](https://github.com/rapidfuzz/RapidFuzz) ; résumés et traductions : Claude (Anthropic)
- Polices : Instrument Serif, Manrope, JetBrains Mono (Google Fonts)

## Licence et usage

Code sous licence MIT. Les enquêtes et rapports cartographiés appartiennent à
leurs auteurs respectifs (All Eyes On Wagner, INPACT). La carte fait des liens
vers les articles originaux et n'en reproduit pas le contenu.
