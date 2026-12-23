# MAPAEOW — Documentation technique

Architecture, pipeline, scripts et curation en détail. Le [README](../README.md) donne l'essentiel ; cette page sert à modifier ou dépanner le projet.

## Architecture

```
MAPAEOW/
├── index.html                  # La carte (servie par GitHub Pages)
├── valider.html                # Validation des relations (écrit curation/relations.json)
├── corriger.html               # Corrections à accepter en un clic (curation/corrections.json)
├── etat.html                   # État de la base : compteurs, relations à revoir, sanctions à vérifier
├── actualiser.html             # Clé GitHub + bouton favori de secours (docs/ACTUALISER.md)
├── js/, css/                   # Code de la carte (Leaflet) : map.js, controls.js, timeline.js, i18n.js, boot.js, analytics.js
├── partage/                    # Pages d'aperçu de partage, une par lieu (générées)
├── entities/                   # Index des personnes et organisations
├── assets/                     # Favicons, image de partage (og-image)
│
├── scripts/                    # Toute la chaîne de traitement (lancée par le workflow)
│   ├── pipeline.py             # Site → PDF liés → NER → géocodage → data/data.json, data/entities.json
│   ├── translations.py         # Regroupe les versions FR / EN / RU d'une même enquête
│   ├── passages.py             # Passages du corpus pour les résumés (garde-fous)
│   ├── generate_summaries.py, generate_entity_summaries.py   # Résumés IA (Claude API)
│   ├── translate_en.py         # Version anglaise : noms de lieux, pays, notes
│   ├── extract_relations.py, build_relations.py, relations_period.py   # Relations
│   ├── export_ftm.py           # Export FollowTheMoney → export/mapaeow.ftm.json
│   ├── archive_sources.py      # Copies Wayback Machine des sources
│   ├── match_sanctions.py      # Croisement OpenSanctions
│   ├── match_external.py       # Croisement Wikidata, War & Sanctions (Ukraine), ICIJ Offshore Leaks
│   ├── match_egrul.py          # Registre russe des sociétés (EGRUL, API OpenSanctions, clé requise)
│   ├── build_un_sources.py     # Rapports des groupes d'experts de l'ONU → sources/onu-*.json
│   ├── fetch_gold.py           # Flux d'or UN Comtrade → data/or.json (couche « Or »)
│   ├── fetch_ucdp.py           # Incidents armés UCDP → data/ucdp.json (couche « Incidents »)
│   ├── build_profiles.py       # Fiches d'identité Wikidata → data/profiles.json (en-tête des fiches)
│   ├── build_curation_lot.py   # Correspondances à vérifier → lot « verifier-… » de corriger.html
│   ├── check_freshness.py      # Fiches à relire (Wikidata, nouvelles enquêtes, notes anciennes) → lot « suivi-… »
│   ├── propose_names.py        # Noms russes FR / EN des nouvelles personnes → lot « noms-… »
│   ├── build_corrections.py    # Lot de corrections à partir de fichiers corrigés (audits)
│   ├── check_data.py           # Contrôles de cohérence → revue/controles.md
│   ├── curation_report.py      # Ticket GitHub « Curation à faire »
│   ├── curation_reminder.py    # Rappel de curation toutes les deux semaines (corps du ticket)
│   ├── build_share_pages.py    # partage/<lieu>.html (aperçu « Lieu — N enquêtes »)
│   ├── build_status.py         # data/etat.json pour etat.html
│   └── build_book_source.py    # Livre « La Méthode Wagner » → sources/ (sur un poste de l'équipe)
│
├── curation/                   # Fichiers édités à la main
│   ├── entities_curation.json  # Entités : alias, notes, détection forcée, homonymes, liste noire
│   ├── place_aliases.json      # Lieux : alias, liste noire, coordonnées imposées
│   ├── relations.json          # Relations (proposées / validées / écartées) avec le passage source
│   ├── sanctions_curation.json # Correspondances de sanctions confirmées / écartées
│   ├── external_curation.json  # Correspondances Wikidata / War & Sanctions / Offshore Leaks validées
│   ├── egrul_curation.json     # Fiches du registre russe validées
│   ├── onu_rapports.json       # Rapports de l'ONU utilisés comme sources
│   ├── translations.json       # Paires de traductions et republications imposées
│   ├── article_categories.json # Catégorie des enquêtes restées « Non classé »
│   ├── reports_skip.json       # Rapports PDF à ne pas lire (pas AEOW / INPACT)
│   ├── corrections.json        # Lots de propositions à trancher sur corriger.html (avec leurs décisions)
│   ├── reperes.json            # Repères de la frise (mutinerie, mort de Prigojine, coups d'État…)
│   └── visites.json            # Visites guidées par thème (étapes et légendes FR / EN)
│
├── data/                       # Généré par le workflow (ne pas éditer)
│   ├── data.json, entities.json, place_summaries.json, entity_summaries.json
│   ├── sanctions.json, sanctions_history.json, external.json, egrul.json
│   ├── profiles.json, ucdp.json, or.json, pays.json
│   └── etat.json               # Compteurs de la page etat.html
├── revue/                      # Listes de revue générées : relations_review.md, sanctions_review.md
├── export/                     # Export FollowTheMoney (Aleph, OpenSanctions)
├── sources/                    # Données dérivées du livre (sans son texte)
├── rapports/                   # PDF déposés à la main quand Drive refuse le téléchargement
├── docs/                       # USAGE.md (mode d'emploi), ACTUALISER.md, TECHNIQUE.md, CHANTIERS.md
├── tests/                      # smoke.py : chaque page s'ouvre sans erreur (lancé par validate.yml)
├── cache/                      # articles.json, reports.json (PDF), geocode.json, translations_en.json, archives.json
└── .github/workflows/          # update-data.yml (lundi au jeudi, à la demande, après une modification),
                                # validate.yml (données + test des pages), rappel-curation.yml (un jeudi sur deux)
```

La carte reste volontairement **sans outil de build** (pas de bundler, pas de framework) :
HTML, CSS et JS sont de simples fichiers statiques servis tels quels par GitHub Pages.
Toutes les libs viennent de CDN (Leaflet + leaflet.heat + Google Fonts).

## Repères, visites guidées, partage, état de la base

- **Repères de la frise** : `curation/reperes.json` (`date`, `fr`, `en`). Un losange par repère
  sur la frise ; pendant la lecture, le repère du mois s'affiche à côté de la date.
- **Visites guidées** : `curation/visites.json`. Le bouton « Tour » ouvre un menu : « Les lieux
  les plus cités » (automatique) et les visites par thème. Chaque étape = un identifiant de lieu
  (celui de `data/data.json`) et une légende FR / EN d'une ou deux phrases, tirée des enquêtes.
- **Aperçu de partage** : « Copier le lien » d'un lieu donne `partage/<lieu>.html`, page qui
  porte le titre « Lieu — N enquêtes » (aperçu WhatsApp, Signal, X, LinkedIn…) et renvoie
  aussitôt vers la carte ouverte sur ce lieu. Pages régénérées à chaque run.
- **État de la base** : `etat.html` (lien en bas de l'accueil et dans l'index) lit
  `data/etat.json` : enquêtes, relations validées / à revoir (avec la raison du doute),
  sanctions à vérifier, rapports PDF sans texte, dernière mise à jour.
- **Index** : tri (plus citées, alphabétique, plus récentes, sanctionnées d'abord, plus de
  relations), filtre « Avec relations », fiche imprimable ou enregistrable en PDF
  (« Imprimer / PDF »), et « Données (FtM) » : la fiche au format FollowTheMoney (l'acteur,
  ses relations validées, les entités et enquêtes liées), tirée de `export/mapaeow.ftm.json`.
- **Mesure d'audience** : `js/analytics.js`, **désactivée** tant que `PROVIDER` est vide.
  Plausible ou GoatCounter, sans cookie ni donnée personnelle ; « Ne pas me suivre » respecté.
  Il faut d'abord ouvrir un compte chez le service choisi (voir l'en-tête du fichier).

## Pipeline de données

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
   Aliases & blacklist & overrides (curation/place_aliases.json, curation manuelle)
     ↓
   Nominatim (1 req/s, cache persistent)
     ↓
   data/data.json (consommé par index.html)
```

## Lancer le pipeline en local

```bash
pip install -r requirements.txt
python -m spacy download fr_core_news_lg
python -m spacy download en_core_web_lg
python -m spacy download ru_core_news_lg
python -m spacy download xx_ent_wiki_sm

python scripts/pipeline.py
```

Options utiles :

```bash
python scripts/pipeline.py --refresh           # ignore le cache d'articles
python scripts/pipeline.py --regeocode         # ré-interroge Nominatim
python scripts/pipeline.py --min-mentions 1    # garder même les lieux mentionnés 1×
python scripts/pipeline.py --no-prefix-filter  # désactive le filtre rues/bâtiments
python scripts/pipeline.py --no-type-filter    # désactive le filtre par type Nominatim
```

Servir la carte localement :

```bash
python -m http.server 8000
# puis ouvrir http://localhost:8000
```

## GitHub Actions

Le workflow `update-data.yml` tourne automatiquement du lundi au jeudi (voir « Relevés de la semaine »), et
peut être déclenché manuellement via Actions → Update map data → Run workflow.
Trois inputs disponibles :

- `regeocode` : ignorer le cache géocodage (utile après ajout d'un override)
- `min_mentions` : seuil minimum de mentions par lieu (défaut : 2)

- `match_sanctions` : croiser les entités avec les listes de sanctions (défaut : oui)

Le commit automatique met à jour `data/data.json` et les fichiers du cache.

## Actualiser les articles

Automatique chaque lundi (le workflow relit les articles, 1 requête/s). Pour
lancer tout de suite : Actions → Update map data → Run workflow (chaque run relit le site).
Secours si le site refuse GitHub : bouton favori ([actualiser.html](https://zufferdi.github.io/MAPAEOW/actualiser.html),
voir [docs/ACTUALISER.md](./ACTUALISER.md)) ; l'envoi de `cache/articles.json` déclenche
la mise à jour de la carte.

**Détection forcée** : pour une entité que la reconnaissance automatique ne repère pas (marque en un
mot comme OneClickVisa, nom rare), ajouter dans son entrée `"detect": ["OneClickVisa", "ReloCare"]` :
ces noms exacts sont cherchés tels quels dans le titre et le texte des enquêtes.

## Relations entre entités (`curation/relations.json`)

Les relations (« dirige », « finance », « membre de », « cible »…) sont établies par les
enquêtes publiées : chacune cite l'enquête et le passage qui la fonde. Claude les **propose**,
l'équipe les **valide** ; seules les relations validées apparaissent dans l'index.

- **Corrections : page [corriger.html](https://zufferdi.github.io/MAPAEOW/corriger.html)** — corrections proposées (notes, lieux, sanctions, relations, visites) avec l'avant, l'après et la raison ; Accepter / Refuser, puis un seul enregistrement qui modifie les fichiers de curation. Les propositions sont produites par `scripts/build_corrections.py`.
- **Suivi des fiches (chaque jeudi)** : `scripts/check_freshness.py` propose sur `corriger.html` les notes à relire — décès, dissolution ou nouvelle fonction signalés par Wikidata, entité citée dans une enquête plus récente que sa dernière relecture, note ancienne qui parle d'une fonction (10 par semaine). On corrige la note dans la case ou on confirme qu'elle est exacte ; la date de relecture (`verifie`) s'affiche dans l'index et le résumé IA est refait quand la note change. Une proposition reportée (« Plus tard ») revient après 90 jours.
- **Tests de fumée** : `python tests/smoke.py` ouvre chaque page du site et échoue à la moindre erreur JavaScript ; lancé à chaque modification par la vérification GitHub.
- **Validation : page [valider.html](https://zufferdi.github.io/MAPAEOW/valider.html)** — chaque proposition avec son passage, boutons Valider / Écarter, type et sens modifiables, enregistrement direct (même clé GitHub que la page Actualiser).
- Revue : `revue/relations_review.md` (régénéré à chaque run) liste les propositions, groupées par
  enquête, avec le passage. Dans `curation/relations.json`, passer `status` à `validated` ou `rejected`
  (garder les écartées : elles ne seront pas reproposées).
- Nouvelle série : Actions → Update map data → Run workflow, champ « Proposer des relations »
  (mot-clé, ex. `Madagascar`, ou `toutes` pour toutes les enquêtes qui n'ont encore aucune relation) et un préfixe (ex. `mdg`). Ou en local :
  `python scripts/extract_relations.py --series Madagascar --prefix mdg`.
- Règles : jamais de relation déduite ni de connaissance extérieure ; pas de lien vers des
  victimes, témoins, recrues ou sources ; une co-mention n'est pas une relation.
- **Période** : le champ `period` reste du texte libre (« depuis déc. 2023 », « 2021–2025 »,
  « jusqu'en 2023 », « mars 2026 ») ; `scripts/relations_period.py` en tire une date de début et de fin
  (AAAA ou AAAA-MM), affichées dans la langue de la page, avec un filtre « Situation en <année> »
  dans les fiches. Une date seule veut dire « constaté à cette date ». Pour imposer les dates,
  ajouter `"start"` / `"end"`. Les périodes sans date lisible sont listées dans `revue/relations_review.md`.

## Export FollowTheMoney (`export/mapaeow.ftm.json`)

À chaque run, `scripts/export_ftm.py` écrit la base au format [FollowTheMoney](https://followthemoney.tech/),
celui d'OpenSanctions et d'Aleph : une entité par ligne. On y trouve les personnes et organisations
(nom, alias, note, sujet « sanction » si confirmée), les enquêtes (`Article`), les mentions
(`Documentation`) et **seulement les relations validées** (`Directorship`, `Membership`,
`Employment`, `Control`, `Ownership`, `Succession`, `Associate`, sinon `UnknownLink`), avec dates,
passage source et enquête. Téléchargeable depuis l'index (bouton « Données ») ; import dans Aleph :
`alephclient write-entities -i export/mapaeow.ftm.json -f <collection>`.

## Le livre « La Méthode Wagner » comme source (`sources/`)

Le livre de Lou Osborn et Dimitri Zufferey (Éditions du Faubourg, 2025) est une source de la
carte **sans que son texte soit publié** : il n'est ni en ligne ni dans le dépôt (droits de
l'éditeur). `sources/la-methode-wagner.json` ne contient que des données dérivées, par chapitre :
titre, pages, un résumé écrit pour la carte, les lieux cités et les personnes ou organisations
de l'index citées. Chaque chapitre devient une entrée « Livre » (couleur verte) : il apparaît
dans les lieux et les fiches d'entités avec ses pages, et compte pour une seule source dans les
totaux et la frise. Les relations tirées du livre (préfixe `mw`) citent la page et une phrase.

- Régénérer après une modification de la curation (nouvel alias, nouvelle entité) :
  `python scripts/build_book_source.py chemin/vers/le-livre.pdf` (sur un poste de l'équipe ;
  ne jamais déposer le PDF dans le dépôt).
- Lieux du livre absents des enquêtes en ligne : relus à la main dans `PLACES_KEEP` du script,
  gardés même s'ils ne sont cités que dans un chapitre.
- Entités : seules celles de l'index ou de la curation sont retenues (pas de journalistes,
  chercheurs, témoins ou victimes cités par le livre).

## Archives et rapports PDF

- `scripts/archive_sources.py` demande une copie Wayback Machine de chaque enquête et de chaque rapport PDF
  (10 minutes maximum par run, le reste au run suivant) ; le lien « copie archivée » apparaît dans la carte.
- Rapports lus : les PDF liés sur Google Drive et ceux qu'AEOW publie sur son propre site
  (`alleyesonwagner.org/wp-content/uploads/…pdf`). Les PDF d'autres sites (ONU, ONG, journaux
  officiels) sont des sources citées : ils ne sont pas lus.
- Rapports écartés : `curation/reports_skip.json` (identifiant Drive ou adresse → raison). Seuls les
  rapports d'AEOW / INPACT sont lus ; les rapports de partenaires, pièces justificatives (extraits de
  registre) et documents russes cités sont écartés, et leur texte retiré du cache.
- Rapport PDF que Drive refuse de télécharger : le déposer dans [`rapports/`](../rapports/) sous le nom
  `<identifiant Drive>.pdf` (voir le mode d'emploi du dossier).
- Versions FR / EN / RU d'une même enquête : regroupées automatiquement (`scripts/translations.py`) ;
  une paire non reconnue s'impose dans `curation/translations.json` (`pairs`) ; une enquête republiée
  deux fois dans la même langue se regroupe avec `duplicates`.

## Ticket « Curation à faire »

Après chaque run, `scripts/curation_report.py` met à jour un ticket GitHub (étiquette `curation`) qui liste
ce qui attend une décision : entités affichées sans note, correspondances de sanctions non vérifiées,
articles sans catégorie. Les lieux apparus pendant le run sont ajoutés en commentaire, pour repérer
vite une erreur de géolocalisation. Le ticket se ferme tout seul quand la liste est vide.

## Curer les entités (`curation/entities_curation.json`)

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
profils. `scripts/pipeline.py` applique aussi des garde-fous automatiques (module `scripts/passages.py`) :
listes nominatives des rapports (nom + date de naissance) retirées avant l'extraction,
rapports en allemand ignorés, appels de note collés aux noms supprimés, personnes
désignées par un seul mot et lieux pris pour des entités écartés (sauf curation).

Le workflow `validate.yml` vérifie à chaque modification que les fichiers JSON sont
valides et que les champs de curation sont connus.

## Résumés IA

`scripts/generate_summaries.py` (lieux) et `scripts/generate_entity_summaries.py` (entités) envoient à
Claude Haiku les passages du texte intégral (articles + rapports PDF du cache) qui
citent le lieu ou l'entité, et non plus les seuls chapeaux. Après une modification
importante de l'index, relancer le workflow avec la génération sur « tous ».

## Sanctions (OpenSanctions)

`scripts/match_sanctions.py` télécharge chaque mardi la collection
[« sanctions » d'OpenSanctions](https://www.opensanctions.org/datasets/sanctions/)
(UE, OFAC, Royaume-Uni, SECO, ONU, Canada…) et cherche, pour chaque entité,
les cibles dont le nom ou un alias correspond (translittération cyrillique et
variantes comme Yevgeniy / Evgeny gérées, formes juridiques ignorées).

**Une correspondance de nom n'est pas une preuve d'identité.** Rien n'est
affiché publiquement sans validation humaine :

1. Après le run, ouvrir `revue/sanctions_review.md` : chaque entité y liste ses
   correspondances candidates (pays, date de naissance, listes, lien vers la fiche).
2. Vérifier, puis reporter l'id dans `curation/sanctions_curation.json` :
   ```json
   "evgeny prigozhin": { "confirm": ["<id OpenSanctions>"], "reject": [] }
   ```
   `confirm` → badge « Sanctionnée » + section Sanctions dans la fiche ;
   `reject` → homonyme écarté, ne revient plus dans la revue.
3. Le run suivant (ou un lancement manuel) met à jour `data/sanctions.json`.

Si un id confirmé disparaît d'OpenSanctions (radiation, fusion), le run l'indique
dans les logs (`⚠ id confirmé … absent`). En local :
`python scripts/match_sanctions.py` (ou `--no-download`, `--entity prigozhin`, `--threshold 88`).

La liste téléchargée (`cache/opensanctions_targets.csv`) n'est pas commitée.
Si OpenSanctions est indisponible, l'étape échoue sans bloquer la mise à jour de la carte.

**Suivi hebdomadaire** : chaque run compare la liste OpenSanctions à la vérification précédente.
Une entité confirmée qui ne figure plus sur aucune liste passe en « anciennement sanctionnée »
(avec la date et les dernières listes connues) ; les listes ajoutées ou retirées, les nouvelles
confirmations et les levées sont postées dans le ticket « Curation à faire » et gardées dans
`data/sanctions_history.json`. Les nouvelles correspondances (y compris pour une entité déjà confirmée)
arrivent dans `revue/sanctions_review.md`. Garde-fou : si le fichier OpenSanctions compte 30 % de cibles
de moins que la fois précédente, rien n'est modifié.

## Autres bases publiques (Wikidata, War & Sanctions, Offshore Leaks)

`scripts/match_external.py` croise chaque entité de l'index avec :

- **Wikidata** (CC0) : identifiant, description, date de naissance ou de création, pages Wikipédia.
  200 entités interrogées par run (1 requête par seconde), réponses gardées dans `cache/wikidata.json`
  et relues tous les 4 mois ;
- **War & Sanctions**, base du renseignement militaire ukrainien (GUR), via OpenSanctions
  (CC BY-NC 4.0) : personnes et sociétés qui soutiennent la guerre, **sanctionnées ou non** ;
- **ICIJ Offshore Leaks** (Panama, Paradise, Pandora Papers…, ODbL, citer l'ICIJ) : sociétés
  offshore, dirigeants, actionnaires. Les organisations d'un seul mot (« Mercury », « Redut ») n'y
  sont pas cherchées : trop d'homonymes.

Même circuit que les sanctions : les correspondances de nom vont dans `revue/external_review.md`
et **rien n'est affiché** avant validation dans `curation/external_curation.json`
(entité → `wikidata` / `war` / `offshore` → `confirm` ou `reject`). Exception : un identifiant déjà
confirmé comme sanction pour la même entité (souvent l'identifiant Wikidata Q…) est confirmé
d'office. Les fiches confirmées apparaissent dans l'index (« Autres bases ») et l'identifiant
Wikidata passe dans l'export FollowTheMoney. Le mardi et sur lancement manuel, les trois bases
sont relues ; après une modification de la curation, la validation est seulement réappliquée.

## Rapports de l'ONU, flux d'or, registre russe

- **Rapports des groupes d'experts de l'ONU** (Centrafrique, Libye, Mali, Soudan) :
  liste dans `curation/onu_rapports.json`. `scripts/build_un_sources.py` télécharge la version
  française, et n'écrit dans `sources/onu-<symbole>.json` que les lieux déjà sur la carte et les
  acteurs de l'index, avec leurs pages (8 rapports par run). Dans la carte, ils apparaissent dans
  la liste d'un lieu (catégorie « ONU »), avec un lien vers le PDF ouvert à la bonne page, mais
  **ne comptent pas comme des enquêtes** (taille des points, classements, frise, « au cœur »).
- **Flux d'or** (`scripts/fetch_gold.py` → `data/or.json`) : or non monétaire (SH 7108) au départ
  de la Centrafrique, du Mali, du Soudan, du Burkina, du Niger, de la Libye et de Madagascar, selon
  UN Comtrade (API publique). Pour chaque couple et chaque année, la plus forte des déclarations de
  l'importateur et de l'exportateur. Couche « Or » de la carte ; l'année suit la fin de la période
  choisie sur la frise.
- **Registre russe des sociétés (EGRUL)** (`scripts/match_egrul.py`) : le fichier complet fait
  29 Go, on passe donc par l'API d'OpenSanctions, qui demande une clé (secret GitHub
  `OPENSANCTIONS_API_KEY` ; sans elle, l'étape ne fait rien). Les fiches trouvées sont à valider
  dans `curation/egrul_curation.json` ; pour une société confirmée, seuls les dirigeants et
  actionnaires **déjà dans l'index** sont repris (relations proposées dans
  `revue/egrul_review.md`), jamais les particuliers qui n'y figurent pas.

## Couches de contexte et réseau des acteurs

- **Menu « Couches »** (en-tête) : Points, Heatmap, Catégories, Liens, puis les couches de
  contexte « Or » (UN Comtrade) et « Déforestation ».
- **Déforestation** : tuiles publiques de Global Forest Watch (perte de couvert forestier,
  Hansen / UMD), décodées dans le navigateur : seules les pertes des années choisies sur la frise
  sont dessinées (par défaut 2018 à aujourd'hui). Aucune donnée n'est stockée dans le dépôt.
- **Réseau d'un acteur** (index) : graphe généré pour chaque fiche à partir des relations
  validées (trait plein, flèche dans le sens de la relation) et des entités souvent citées avec
  lui (pointillés). Un clic sur un nœud déploie ses propres relations dans le même graphe (de
  proche en proche, 90 nœuds au plus) ; le panneau dessous ouvre sa fiche ou le chemin.
- **Chemin entre deux acteurs** (`entities/chemin.html?de=…&a=…`) : les plus courts
  enchaînements de relations validées, chacune avec son passage et sa source. À défaut, le
  chemin par les enquêtes communes, signalé comme n'établissant aucun lien.

## Relevés de la semaine

Le robot tourne du lundi au jeudi vers 3 h 30 UTC (créneau de rattrapage vers 15 h 40 UTC si le premier n'a pas eu lieu), un thème par jour, et reconstruit chaque fois
tout ce qui en découle (index, export, pages par pays, aperçus de partage, état de la base) :

| Jour | Relevé |
|---|---|
| Lundi | articles d'AEOW (site relu), résumés, traductions, archives Wayback |
| Mardi | OpenSanctions, Wikidata, War & Sanctions, Offshore Leaks, registre russe (EGRUL) |
| Mercredi | rapports de l'ONU, flux d'or (Comtrade) |
| Jeudi | archives Wayback, contrôles, suivi des fiches (propositions sur `corriger.html`) |

Lancement manuel : choix « taches » (tout, articles, sanctions, sources, controles). Une
modification poussée sur `main` ne relit rien à l'extérieur. À chaque run,
`scripts/check_data.py` écrit `revue/controles.md` (relations orphelines ou en double, lieux
sans page, sources qui citent un lieu ou un acteur inconnu, visites cassées…).

## Pages par pays, chronologie, intégration, signalement

- **Pages par pays** (`scripts/build_country_pages.py` → `pays/<pays>.html` et `.en.html`,
  liste dans `pays/index.html`) : pays cités dans au moins 8 enquêtes. Chiffres, carte intégrée,
  enquêtes par année avec les repères, enquêtes, livre, rapports de l'ONU, acteurs et leurs
  relations, lieux, or déclaré. Pages statiques, lisibles sans JavaScript et indexables.
- **Chronologie d'un acteur** (index) : enquêtes par mois, relations (barre si la période est
  connue, sinon cercle à la date de l'enquête qui l'établit : champ `attested`), sanctions (date
  de désignation lue dans la décision).
- **Dater les relations** : `valider.html` a un filtre « Sans date » et propose les années
  citées dans le passage et la date de l'enquête ; un clic remplit la période. Rien n'est daté
  d'office : une année citée peut concerner un autre événement.
- **Carte intégrable** : `?embed=1` (la carte seule, avec un lien vers la carte complète),
  `&frise=0` sans frise, `&visite=<id>` lance une visite. Bouton « Intégrer » dans le panneau
  d'un lieu : copie le code `<iframe>` de la vue actuelle.
- **Signaler une erreur** : lien sur chaque lieu, chaque fiche et chaque page pays, qui ouvre un
  ticket GitHub prérempli (label `signalement`). Pour un courriel à la place : renseigner
  `REPORT_EMAIL` dans `js/map.js`.

## Curer les données

`curation/place_aliases.json` est édité à la main. C'est le levier principal pour la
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

## Stratégies de filtrage du bruit

Le pipeline applique trois filtres successifs pour éliminer les faux positifs :

1. **Préfixes** (avant NER) : rejette les noms commençant par "rue", "hôtel",
   "ambassade", "stadium"… (cf. `STREET_BUILDING_PREFIXES`)
2. **Fréquence** (après NER) : ne garde que les lieux mentionnés ≥ 2 fois
   (sauf overrides), ce qui élimine ~75% des candidats sans appel Nominatim.
3. **Type Nominatim** (après géocodage) : rejette les `restaurant`, `highway`,
   `building`… ne garde que les `country / city / town / village / region…`
   (cf. `ALLOWED_NOMINATIM_TYPES`)

Les statistiques de chaque filtre sont visibles dans `data/data.json._meta.filter_stats`.

## Mode bilingue (FR / EN)

L'utilisateur choisit la langue sur la landing. Côté front :
- L'UI bascule en FR ou EN
- Un filtre langue est appliqué automatiquement (`state.filters.languages = {fr}`)
- La carte affiche alors uniquement les markers/heatmap des articles FR
- L'utilisateur peut désactiver le filtre langue pour voir tout

Côté logique : `state.filters.languages` filtre les `articles` au niveau de
chaque lieu, donc la taille des markers reflète dynamiquement le compte filtré.

## Pays vs lieux précis

Par défaut, les **pays** (Russie, Mali, France…) sont **masqués** sur la carte —
seuls les ~120 lieux précis (villes, sites, régions identifiables) sont
visibles. L'utilisateur peut activer le bouton "Pays" (ou raccourci `P`) pour
les afficher.

Détection côté front : `isCountry(place)` compare `place.name` et `place.country`
(insensible à la casse, gère les préfixes type "États-Unis" vs
"États-Unis d'Amérique").

## Incidents armés (UCDP)

`scripts/fetch_ucdp.py` (mercredi) interroge l'API de l'UCDP (Université d'Uppsala) pour le Mali,
la Centrafrique, la Libye, le Soudan, le Burkina Faso, le Niger, le Mozambique, le Tchad, la
Mauritanie et la Syrie, depuis 2017 : version annuelle vérifiée (GED), puis version mensuelle
provisoire (Candidate) pour les mois qu'elle ne couvre pas encore. Ne sont gardés que les
événements dont un camp, la dyade ou le titre de la source cite Wagner, l'Africa Corps ou des
forces russes. `data/ucdp.json` ne contient que les données d'événement (date, lieu, camps,
morts estimés, type de violence), pas le texte des sources. Couche « Incidents » du menu
Couches, filtrée par la frise ; jeton dans le secret `UCDP_TOKEN`.

## Fiches de l'index

En tête de chaque fiche, une fiche d'identité : nom dans l'autre langue, nom d'origine, alias,
puis, pour les entités reliées à une fiche Wikidata confirmée à la main, naissance, décès,
nationalité, profession, fonctions (personnes) ou nature, création, siège, site web, logo,
fondateurs, dirigeants (organisations) — `scripts/build_profiles.py`, relevé du mardi, cache
`cache/profiles_wd.json` de 30 jours. S'y ajoutent les rôles établis par les enquêtes (relations
validées) et l'immatriculation (registre russe). Pas de photo de personne. Les autres sections
(sanctions, chronologie, réseau, relations, lieux, entités, enquêtes) sont repliables ; le choix
est retenu dans le navigateur, tout se déplie à l'impression. Les enquêtes s'affichent dans la
langue de la page (une enquête et sa traduction ne comptent qu'une fois).

## Page de correction et lots

`corriger.html` lit `curation/corrections.json` : des lots de propositions (avant, après, raison,
opérations à appliquer). Accepter applique les opérations ; un refus peut aussi en appliquer
(`ops_refuse`, ex. homonyme écarté). Tout est enregistré en un seul commit (API Git de GitHub,
clé du navigateur). Lots produits automatiquement :

| Lot | Script | Quand |
|---|---|---|
| `verifier-…` | `build_curation_lot.py` (sanctions, Wikidata, War & Sanctions, registre russe, Offshore Leaks) | à chaque relevé |
| `suivi-…` | `check_freshness.py` (décès / fonctions Wikidata, nouvelles enquêtes, notes anciennes) | jeudi |
| `noms-…` | `propose_names.py` (formes françaises et anglaises des noms russes) | à chaque relevé |

Un lot du même jour est complété, jamais remplacé ; une proposition déjà tranchée n'est jamais
reproposée ; `build_curation_lot.py` rejoue les décisions qui n'auraient pas atteint la curation
(page restée en cache). Les lots tranchés depuis plus de 60 jours partent dans
`cache/corrections_archive.json`. Une note acceptée ou corrigée reçoit sa date de relecture
(`verifie`), et son résumé IA est refait au passage suivant.

## Rappel de curation

`.github/workflows/rappel-curation.yml`, un jeudi sur deux à 05:17 UTC (jeudi soir aux Samoa) :
ouvre un ticket « Curation du … » assigné au propriétaire du dépôt (e-mail GitHub) avec chaque
lot en attente et son lien direct (`corriger.html?lot=…`), et ferme le rappel précédent. Rien à
trancher → pas de ticket. Lancement manuel possible pour tester.

## Publication

Un relevé part du dernier état de `main`. Si `main` change pendant le relevé (décision
enregistrée sur une page), le commit est rejoué par-dessus ; en cas de conflit, rien n'est
poussé et le relevé lancé par ce changement republie tout. Relevés à 03:23 UTC, créneau de
rattrapage à 15:41 UTC si celui du matin a manqué (`cache/releves.json`).

