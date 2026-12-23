# Chantiers à venir

Idées étudiées et mises de côté, avec ce qu'on en sait, pour ne pas repartir de zéro.

## Couche d'incidents armés (ACLED)

- **Intérêt** : fort pour le Sahel et la Centrafrique — incidents armés géolocalisés et datés
  impliquant Wagner ou l'Africa Corps, en couche de la carte, synchronisée avec la frise.
- **Accès** : gratuit après inscription (myACLED), dans les limites de leurs conditions ; accès
  plus large pour les médias. API disponible selon le niveau d'accès.
- **Conditions à vérifier avant tout** : leurs conditions d'utilisation (EULA, Content Usage
  Terms, Attribution Policy) encadrent la republication des données. Sur une carte : citer ACLED
  sur la carte elle-même ou dans la légende, avec un lien vers leur site. À clarifier : la
  publication automatique et régulière de leurs données sur un site public.
- **Prochaine étape** : qu'AEOW / INPACT écrive à ACLED pour présenter le projet et demander
  ce qui est autorisé (accès média, affichage public, fréquence de mise à jour).
- **Réalisation** (une fois l'accord obtenu) : script hebdomadaire (relevé du mardi ou du
  mercredi) qui interroge l'API pour les acteurs « Wagner Group » / « Africa Corps » et les pays
  concernés, écrit `data/acled.json` (événements agrégés par lieu et par mois si le détail n'est
  pas autorisé), et une couche « Incidents » dans le menu Couches, filtrée par la frise.

## Escales de navires (Global Fishing Watch)

- **Intérêt** : fort pour la logistique libyenne (Tobrouk, Benghazi) et syrienne (Tartous).
- **Accès** : compte et clé gratuits, usage non commercial, citer Global Fishing Watch.
- **Difficulté** : relier chacun des ~1 500 navires de War & Sanctions à son identifiant GFW ;
  les escales sont détectées automatiquement et peuvent être fausses.
- **Approche conseillée** : partir d'une enquête précise et d'une liste courte de navires.

## Autres données ouvertes repérées (décembre 2026)

Par ordre d'intérêt pour la carte. Licence et accès vérifiés en décembre 2026.

- **UCDP GED (Uppsala)** — *fait (couche Incidents, décembre 2026)* : événements de violence armée géolocalisés et datés (au moins un mort),
  avec les acteurs ; données gratuites, API avec jeton gratuit. Alternative ouverte à ACLED pour
  une couche « Incidents » (Mali, Centrafrique, Libye, Soudan), sans attendre d'accord. À vérifier :
  comment UCDP code Wagner / Africa Corps (acteur propre ou rattaché aux forces gouvernementales).
- **Sites miniers artisanaux de l'ouest de la Centrafrique (IPIS, 2019)** : Open Data Commons
  Attribution (ODC-By). Couche « Mines » à croiser avec Lobaye Invest, Midas Resources, Ndassima.
- **Limites administratives (OCHA COD-AB, via HDX)** : régions et cercles du Mali, préfectures de
  Centrafrique… pour les pages par pays et le regroupement des lieux par région.
- **Feux actifs (NASA FIRMS)** : détections satellitaires de feux, clé gratuite. Utile pour
  documenter des villages brûlés autour d'une enquête précise, pas en couche permanente (trop de
  feux agricoles).
- **GDELT** : base ouverte de la couverture médiatique mondiale, usage et republication libres avec
  citation. Pour une courbe « couverture médiatique » par acteur ou par lieu.
- **Imagerie Sentinel-2 sans nuages (EOX)** : fond satellite annuel ; seul le millésime 2016 est en
  CC BY 4.0, les suivants sont non commerciaux (CC BY-NC-SA) : possible pour MAPAEOW, en citant EOX.
- **OpenSky Network (vols)** : historique réservé aux chercheurs universitaires et administrations ;
  les autres structures doivent demander une licence. Seulement via un partenaire universitaire.
