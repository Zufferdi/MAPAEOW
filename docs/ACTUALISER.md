# Actualiser les articles de la carte

**C'est automatique** : chaque lundi vers 03:30 UTC (rattrapage vers 15:40 UTC), GitHub relit les articles du
site (une requête par seconde, environ 8 requêtes) puis met à jour lieux,
entités, résumés, sanctions et carte. Pour ne pas attendre lundi : onglet
**Actions → Update map data → Run workflow**, sans rien cocher : chaque run relit le site.

Note technique : le site renvoyait sa page d'accueil au lieu des données dès
qu'on lui demandait une liste de champs (`_fields=…`). On ne le fait plus ; les
champs sont filtrés après lecture. Ce n'était pas un blocage des serveurs de GitHub.

Le bouton ci-dessous reste une solution de secours si le site
refuse un jour à nouveau GitHub.

## Le bouton dans les favoris

**Installation (une fois par navigateur)** : ouvrir
**https://zufferdi.github.io/MAPAEOW/actualiser.html**, puis :

1. coller une clé GitHub (la page explique comment la créer : 2 minutes) ;
2. afficher la barre de favoris (`Ctrl + Maj + B`, ou `Cmd + Maj + B` sur Mac)
   et y glisser le bouton orange **« Actualiser la carte AEOW »**.

**Utilisation** :

1. ouvrir **alleyesonwagner.org** ;
2. cliquer sur le favori **« Actualiser la carte AEOW »** : une fenêtre liste les
   articles nouveaux et modifiés (environ 10 secondes) ;
3. cliquer sur **Envoyer** : la carte se met à jour toute seule (environ 10 minutes).

Pourquoi sur le site lui-même : le site refuse d'être lu depuis une autre adresse
web. Lancé depuis alleyesonwagner.org, le bouton fait lire au site ses propres
articles, au rythme d'une requête par seconde, depuis votre connexion.

Le favori contient la clé GitHub : ne pas le partager. La clé ne donne accès qu'au
contenu de ce dépôt ; elle n'est pas enregistrée sur le site. Pour changer de clé,
revenir sur la page Actualiser et refaire l'installation.

## Messages possibles

- **« Aucun changement »** : la carte est déjà à jour.
- **« le site a renvoyé une page web au lieu des données »** : le filtre de
  sécurité bloque aussi cet ordinateur ou ce réseau. Essayer depuis un autre
  réseau, ou prévenir l'administrateur du site.
- **« Le site renvoie N articles, contre M en cache »** : réponse incomplète
  du site. Rien n'est modifié, réessayer plus tard.

Le bouton respecte la limite de l'hébergeur : au plus une requête par seconde,
avec une pause automatique si le site demande de ralentir.
