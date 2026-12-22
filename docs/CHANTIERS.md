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
