# MAPAEOW — Cartographie des enquêtes All Eyes On Wagner

Carte web interactive et bilingue qui agrège les ~100 enquêtes publiées sur
[alleyesonwagner.org](https://alleyesonwagner.org) (et leurs rapports Google Drive)
et les visualise par lieu sur une carte mondiale. ~200 lieux indexés, mis à jour
automatiquement toutes les semaines.

**Live** : [https://zufferdi.github.io/MAPAEOW/](https://zufferdi.github.io/MAPAEOW/)

---

## Pour les utilisateurs (journalistes, chercheurs)

Voir [`USAGE.md`](./USAGE.md) pour le mode d'emploi.

---

## Pour les développeurs et la maintenance

### Architecture

```
MAPAEOW/
├── index.html, css/, js/       # Carte (Leaflet) : map.js, controls.js, timeline.js, i18n.js, boot.js
├── entities/                   # Index des personnes et organisations (fiches, relations, sanctions)
├── valider.html                # Validation des relations (écrit relations.json avec la clé GitHub)
├── actualiser.html             # Clé GitHub + bouton favori de secours (js/actualiser-outil.js, ACTUALISER.md)
│
├── pipeline.py                 # Site WP → PDF liés → NER → géocodage → data.json, entities.json
├── translations.py             # Regroupe les versions FR / EN / RU d'une même enquête
├── passages.py                 # Passages du corpus pour les résumés (garde-fous)
├── generate_summaries.py       # Résumés des lieux (Claude API) → place_summaries.json
├── generate_entity_summaries.py# Résumés des entités (Claude API) → entity_summaries.json
├── translate_en.py             # Version anglaise : noms de lieux, pays, notes (Claude API)
├── extract_relations.py        # Propose des relations sourcées (Claude API) → relations.json
├── build_relations.py          # Relations validées → entities.json ; relations_review.md
├── relations_period.py         # Période d'une relation : texte → dates de début / fin
├── export_ftm.py               # Export FollowTheMoney (Aleph, OpenSanctions) → export/ftm.json
├── archive_sources.py          # Copies Wayback Machine des enquêtes et des PDF
├── match_sanctions.py          # Croisement avec OpenSanctions → sanctions.json, sanctions_review.md
├── curation_report.py          # Ticket GitHub « Curation à faire »
│
├── entities_curation.json      # Curation des entités (alias, notes, détection forcée, homonymes…)
├── place_aliases.json          # Curation des lieux (alias, blacklist, coordonnées imposées)
├── sanctions_curation.json     # Correspondances de sanctions confirmées / écartées
├── relations.json              # Relations (proposées, validées, écartées) avec le passage source
├── translations.json           # Paires de traductions imposées
├── article_categories.json     # Catégorie des enquêtes restées « Non classé »
├── rapports/                   # PDF déposés à la main quand Drive refuse le téléchargement
│
├── data.json, entities.json, place_summaries.json, entity_summaries.json,
│   sanctions.json, sanctions_history.json  # Générés par le workflow
├── .github/workflows/
│   ├── update-data.yml         # Mise à jour (lundi 4h UTC, à la demande, ou après une modification)
│   └── validate.yml            # Vérifie JSON, curation et relations à chaque modification
└── cache/                      # articles.json (site), reports.json (PDF), geocode.json (Nominatim),
                                # translations_en.json, archives.json (Wayback), categories.json
```

La carte reste volontairement **sans outil de build** (pas de bundler, pas de framework) :
HTML, CSS et JS sont de simples fichiers statiques servis tels quels par GitHub Pages.
Toutes les libs viennent de CDN (Leaflet + leaflet.heat + Google Fonts).

### Pipeline de données

```
WordPress API
     ↓
   Articles (HTML brut)
     ↓ (extraction des liens drive.google.com)
   PDFs Drive téléchargés + texte concaténé
     ↓
   NER spaCy multilingue (FR / EN / RU + xx_ent_wiki_sm fallback)
     ↓
   3 filtres anti-bruit (préfixes rues, fréquence ≥2, type Nominatim)
     ↓
   Aliases & blacklist & overrides (place_aliases.json, curation manuelle)
     ↓
   Nominatim (1 req/s, cache persistent)
     ↓
   data.json (consommé par index.html)
```

### Lancer le pipeline en local

```bash
pip install -r requirements.txt
python -m spacy download fr_core_news_lg
python -m spacy download en_core_web_lg
python -m spacy download ru_core_news_lg
python -m spacy download xx_ent_wiki_sm

python pipeline.py
```

Options utiles :

```bash
python pipeline.py --refresh           # ignore le cache d'articles
python pipeline.py --regeocode         # ré-interroge Nominatim
python pipeline.py --min-mentions 1    # garder même les lieux mentionnés 1×
python pipeline.py --no-prefix-filter  # désactive le filtre rues/bâtiments
python pipeline.py --no-type-filter    # désactive le filtre par type Nominatim
```

Servir la carte localement :

```bash
python -m http.server 8000
# puis ouvrir http://localhost:8000
```

### GitHub Actions

Le workflow `update-data.yml` tourne automatiquement chaque lundi à 4h UTC, et
peut être déclenché manuellement via Actions → Update map data → Run workflow.
Trois inputs disponibles :

- `regeocode` : ignorer le cache géocodage (utile après ajout d'un override)
- `min_mentions` : seuil minimum de mentions par lieu (défaut : 2)

- `match_sanctions` : croiser les entités avec les listes de sanctions (défaut : oui)

Le commit automatique met à jour `data.json` et les fichiers du cache.

### Actualiser les articles

Automatique chaque lundi (le workflow relit les articles, 1 requête/s). Pour
lancer tout de suite : Actions → Update map data → Run workflow (chaque run relit le site).
Secours si le site refuse GitHub : bouton favori ([actualiser.html](https://zufferdi.github.io/MAPAEOW/actualiser.html),
voir [ACTUALISER.md](ACTUALISER.md)) ; l'envoi de `cache/articles.json` déclenche
la mise à jour de la carte.

**Détection forcée** : pour une entité que la reconnaissance automatique ne repère pas (marque en un
mot comme OneClickVisa, nom rare), ajouter dans son entrée `"detect": ["OneClickVisa", "ReloCare"]` :
ces noms exacts sont cherchés tels quels dans le titre et le texte des enquêtes.

### Relations entre entités (`relations.json`)

Les relations (« dirige », « finance », « membre de », « cible »…) sont établies par les
enquêtes publiées : chacune cite l'enquête et le passage qui la fonde. Claude les **propose**,
l'équipe les **valide** ; seules les relations validées apparaissent dans l'index.

- **Validation : page [valider.html](https://zufferdi.github.io/MAPAEOW/valider.html)** — chaque proposition avec son passage, boutons Valider / Écarter, type et sens modifiables, enregistrement direct (même clé GitHub que la page Actualiser).
- Revue : `relations_review.md` (régénéré à chaque run) liste les propositions, groupées par
  enquête, avec le passage. Dans `relations.json`, passer `status` à `validated` ou `rejected`
  (garder les écartées : elles ne seront pas reproposées).
- Nouvelle série : Actions → Update map data → Run workflow, champ « Proposer des relations »
  (mot-clé, ex. `Madagascar`, ou `toutes` pour toutes les enquêtes qui n'ont encore aucune relation) et un préfixe (ex. `mdg`). Ou en local :
  `python extract_relations.py --series Madagascar --prefix mdg`.
- Règles : jamais de relation déduite ni de connaissance extérieure ; pas de lien vers des
  victimes, témoins, recrues ou sources ; une co-mention n'est pas une relation.
- **Période** : le champ `period` reste du texte libre (« depuis déc. 2023 », « 2021–2025 »,
  « jusqu'en 2023 », « mars 2026 ») ; `relations_period.py` en tire une date de début et de fin
  (AAAA ou AAAA-MM), affichées dans la langue de la page, avec un filtre « Situation en <année> »
  dans les fiches. Une date seule veut dire « constaté à cette date ». Pour imposer les dates,
  ajouter `"start"` / `"end"`. Les périodes sans date lisible sont listées dans `relations_review.md`.

### Export FollowTheMoney (`export/mapaeow.ftm.json`)

À chaque run, `export_ftm.py` écrit la base au format [FollowTheMoney](https://followthemoney.tech/),
celui d'OpenSanctions et d'Aleph : une entité par ligne. On y trouve les personnes et organisations
(nom, alias, note, sujet « sanction » si confirmée), les enquêtes (`Article`), les mentions
(`Documentation`) et **seulement les relations validées** (`Directorship`, `Membership`,
`Employment`, `Control`, `Ownership`, `Succession`, `Associate`, sinon `UnknownLink`), avec dates,
passage source et enquête. Téléchargeable depuis l'index (bouton « Données ») ; import dans Aleph :
`alephclient write-entities -i export/mapaeow.ftm.json -f <collection>`.

### Le livre « La Méthode Wagner » comme source (`sources/`)

Le livre de Lou Osborn et Dimitri Zufferey (Éditions du Faubourg, 2025) est une source de la
carte **sans que son texte soit publié** : il n'est ni en ligne ni dans le dépôt (droits de
l'éditeur). `sources/la-methode-wagner.json` ne contient que des données dérivées, par chapitre :
titre, pages, un résumé écrit pour la carte, les lieux cités et les personnes ou organisations
de l'index citées. Chaque chapitre devient une entrée « Livre » (couleur verte) : il apparaît
dans les lieux et les fiches d'entités avec ses pages, et compte pour une seule source dans les
totaux et la frise. Les relations tirées du livre (préfixe `mw`) citent la page et une phrase.

- Régénérer après une modification de la curation (nouvel alias, nouvelle entité) :
  `python sources/build_book_source.py chemin/vers/le-livre.pdf` (sur un poste de l'équipe ;
  ne jamais déposer le PDF dans le dépôt).
- Lieux du livre absents des enquêtes en ligne : relus à la main dans `PLACES_KEEP` du script,
  gardés même s'ils ne sont cités que dans un chapitre.
- Entités : seules celles de l'index ou de la curation sont retenues (pas de journalistes,
  chercheurs, témoins ou victimes cités par le livre).

### Archives et rapports PDF

- `archive_sources.py` demande une copie Wayback Machine de chaque enquête et de chaque rapport PDF
  (10 minutes maximum par run, le reste au run suivant) ; le lien « copie archivée » apparaît dans la carte.
- Rapports lus : les PDF liés sur Google Drive et ceux qu'AEOW publie sur son propre site
  (`alleyesonwagner.org/wp-content/uploads/…pdf`). Les PDF d'autres sites (ONU, ONG, journaux
  officiels) sont des sources citées : ils ne sont pas lus.
- Rapport PDF que Drive refuse de télécharger : le déposer dans [`rapports/`](rapports/) sous le nom
  `<identifiant Drive>.pdf` (voir le mode d'emploi du dossier).
- Versions FR / EN / RU d'une même enquête : regroupées automatiquement (`translations.py`) ;
  une paire non reconnue s'impose dans `translations.json` (`pairs`) ; une enquête republiée
  deux fois dans la même langue se regroupe avec `duplicates`.

### Ticket « Curation à faire »

Après chaque run, `curation_report.py` met à jour un ticket GitHub (étiquette `curation`) qui liste
ce qui attend une décision : entités affichées sans note, correspondances de sanctions non vérifiées,
articles sans catégorie. Les lieux apparus pendant le run sont ajoutés en commentaire, pour repérer
vite une erreur de géolocalisation. Le ticket se ferme tout seul quand la liste est vide.

### Curer les entités (`entities_curation.json`)

Chaque entrée est indexée par le nom normalisé (minuscules, sans ponctuation) :

```json
"svr": {
  "keep": true,
  "canonical_name": "SVR (Service des renseignements extérieurs)",
  "name_en": "SVR (Foreign Intelligence Service)",
  "type": "ORG",
  "aliases": ["Foreign Intelligence Service", "Service de renseignement extérieur russe"],
  "notes": "Note éditoriale en français, affichée sur la fiche."
}
```

- **`canonical_name`** / **`name_en`** : nom affiché selon la langue de la page.
- **`aliases`** : variantes fusionnées sous cette clé. Quand on renomme une entité,
  garder l'ancien nom en alias, sinon une fiche en double réapparaît.
- **`keep: false`** + **`_motif`** : entité exclue de l'index, avec la raison.
- **`_blacklist`** : liste compacte de bruit d'extraction (fragments, lieux, objets).
- **`homonyms`** : quand un même nom désigne deux personnes, on indique les articles
  où il désigne l'autre personne, qui a sa propre entrée :
  ```json
  "mohamed abdulsalam": {
    "homonyms": {"mohamed abdulsalam ash-shukri": ["anatomy-of-deception-engineering-covert-influence-operations"]}
  }
  ```
  Les identifiants d'articles sont les « slugs » visibles dans leur URL.

Règles de l'index : seules les personnes et organisations jouant un rôle dans les
réseaux documentés y figurent. Sont exclus les journalistes et chercheurs cités comme
sources, les témoins, victimes et recrues, les proches sans rôle documenté et les faux
profils. `pipeline.py` applique aussi des garde-fous automatiques (module `passages.py`) :
listes nominatives des rapports (nom + date de naissance) retirées avant l'extraction,
rapports en allemand ignorés, appels de note collés aux noms supprimés, personnes
désignées par un seul mot et lieux pris pour des entités écartés (sauf curation).

Le workflow `validate.yml` vérifie à chaque modification que les fichiers JSON sont
valides et que les champs de curation sont connus.

### Résumés IA

`generate_summaries.py` (lieux) et `generate_entity_summaries.py` (entités) envoient à
Claude Haiku les passages du texte intégral (articles + rapports PDF du cache) qui
citent le lieu ou l'entité, et non plus les seuls chapeaux. Après une modification
importante de l'index, relancer le workflow avec la génération sur « tous ».

### Sanctions (OpenSanctions)

`match_sanctions.py` télécharge chaque lundi la collection
[« sanctions » d'OpenSanctions](https://www.opensanctions.org/datasets/sanctions/)
(UE, OFAC, Royaume-Uni, SECO, ONU, Canada…) et cherche, pour chaque entité,
les cibles dont le nom ou un alias correspond (translittération cyrillique et
variantes comme Yevgeniy / Evgeny gérées, formes juridiques ignorées).

**Une correspondance de nom n'est pas une preuve d'identité.** Rien n'est
affiché publiquement sans validation humaine :

1. Après le run, ouvrir `sanctions_review.md` : chaque entité y liste ses
   correspondances candidates (pays, date de naissance, listes, lien vers la fiche).
2. Vérifier, puis reporter l'id dans `sanctions_curation.json` :
   ```json
   "evgeny prigozhin": { "confirm": ["<id OpenSanctions>"], "reject": [] }
   ```
   `confirm` → badge « Sanctionnée » + section Sanctions dans la fiche ;
   `reject` → homonyme écarté, ne revient plus dans la revue.
3. Le run suivant (ou un lancement manuel) met à jour `sanctions.json`.

Si un id confirmé disparaît d'OpenSanctions (radiation, fusion), le run l'indique
dans les logs (`⚠ id confirmé … absent`). En local :
`python match_sanctions.py` (ou `--no-download`, `--entity prigozhin`, `--threshold 88`).

La liste téléchargée (`cache/opensanctions_targets.csv`) n'est pas commitée.
Si OpenSanctions est indisponible, l'étape échoue sans bloquer la mise à jour de la carte.

**Suivi hebdomadaire** : chaque run compare la liste OpenSanctions à la vérification précédente.
Une entité confirmée qui ne figure plus sur aucune liste passe en « anciennement sanctionnée »
(avec la date et les dernières listes connues) ; les listes ajoutées ou retirées, les nouvelles
confirmations et les levées sont postées dans le ticket « Curation à faire » et gardées dans
`sanctions_history.json`. Les nouvelles correspondances (y compris pour une entité déjà confirmée)
arrivent dans `sanctions_review.md`. Garde-fou : si le fichier OpenSanctions compte 30 % de cibles
de moins que la fois précédente, rien n'est modifié.

### Curer les données

`place_aliases.json` est édité à la main. C'est le levier principal pour la
qualité du dataset.

```json
{
  "aliases": {
    "Sevare": "Sévaré",
    "Russia": "Russie",
    "Bois Rouge": "Bangui"
  },
  "blacklist": [
    "wagner",
    "africa corps",
    "sahel"
  ],
  "overrides": {
    "Molkino": {"lat": 44.866, "lng": 39.343, "country": "Russie"},
    "Concord": {"lat": 59.93, "lng": 30.35, "country": "Russie"}
  }
}
```

- **`aliases`** : variantes orthographiques (FR ↔ EN, accents, apostrophes…) qui
  fusionnent vers une forme canonique. Appliqué après extraction NER, avant
  géocodage.
- **`blacklist`** : faux positifs (organisations, fragments, ethnonymes pris pour
  des lieux par le NER). Appliqué pendant l'extraction.
- **`overrides`** : coordonnées forcées pour les lieux que Nominatim géocode mal
  (bases militaires absentes d'OSM, homonymes ambigus, sociétés à l'adresse
  connue…). Appliqué à la place de l'appel Nominatim ; **bypass aussi le filtre
  `min_mentions`** (utile pour forcer un lieu peu mentionné mais important).

Après édition, relancer le workflow avec `regeocode=true` pour que les nouveaux
overrides soient pris en compte.

### Stratégies de filtrage du bruit

Le pipeline applique trois filtres successifs pour éliminer les faux positifs :

1. **Préfixes** (avant NER) : rejette les noms commençant par "rue", "hôtel",
   "ambassade", "stadium"… (cf. `STREET_BUILDING_PREFIXES`)
2. **Fréquence** (après NER) : ne garde que les lieux mentionnés ≥ 2 fois
   (sauf overrides), ce qui élimine ~75% des candidats sans appel Nominatim.
3. **Type Nominatim** (après géocodage) : rejette les `restaurant`, `highway`,
   `building`… ne garde que les `country / city / town / village / region…`
   (cf. `ALLOWED_NOMINATIM_TYPES`)

Les statistiques de chaque filtre sont visibles dans `data.json._meta.filter_stats`.

### Mode bilingue (FR / EN)

L'utilisateur choisit la langue sur la landing. Côté front :
- L'UI bascule en FR ou EN
- Un filtre langue est appliqué automatiquement (`state.filters.languages = {fr}`)
- La carte affiche alors uniquement les markers/heatmap des articles FR
- L'utilisateur peut désactiver le filtre langue pour voir tout

Côté logique : `state.filters.languages` filtre les `articles` au niveau de
chaque lieu, donc la taille des markers reflète dynamiquement le compte filtré.

### Pays vs lieux précis

Par défaut, les **pays** (Russie, Mali, France…) sont **masqués** sur la carte —
seuls les ~120 lieux précis (villes, sites, régions identifiables) sont
visibles. L'utilisateur peut activer le bouton "Pays" (ou raccourci `P`) pour
les afficher.

Détection côté front : `isCountry(place)` compare `place.name` et `place.country`
(insensible à la casse, gère les préfixes type "États-Unis" vs
"États-Unis d'Amérique").

### Crédits

- Carte : [Leaflet](https://leafletjs.com), fond
  [Esri Dark Gray Canvas](https://www.esri.com/),
  [OpenStreetMap](https://www.openstreetmap.org/copyright)
- Heatmap : [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat)
- NER : [spaCy](https://spacy.io)
- Géocodage : [Nominatim / OSM](https://nominatim.org)
- Extraction PDF : [pypdf](https://pypdf.readthedocs.io/)
- Sanctions : [OpenSanctions](https://www.opensanctions.org) (CC BY-NC 4.0,
  usage non commercial), appariement avec [RapidFuzz](https://github.com/rapidfuzz/RapidFuzz)
- Polices : Instrument Serif, Manrope, JetBrains Mono (Google Fonts)

### Licence et usage

Code sous licence MIT. Les enquêtes et rapports cartographiés appartiennent à
leurs auteurs respectifs (All Eyes On Wagner, INPACT). La carte fait des liens
vers les articles originaux et n'en reproduit pas le contenu.
