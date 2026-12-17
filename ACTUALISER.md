# Actualiser les articles de la carte

Le site alleyesonwagner.org refuse son API aux serveurs de GitHub (filtre de
sécurité de l'hébergeur). Les nouveaux articles doivent donc être récupérés
**depuis un ordinateur de l'équipe**. GitHub fait ensuite tout le reste :
lieux, entités, résumés, sanctions, publication de la carte.

À faire après chaque nouvel article, ou de temps en temps. Rien n'est perdu si
on attend : le script récupère à chaque fois **tous** les articles, y compris
ceux publiés entre-temps et ceux modifiés depuis.

## Méthode la plus simple : le bouton dans les favoris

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

## Ou avec le script Python

## Ce qu'il faut (une seule fois)

- **Python 3.8 ou plus** : python.org/downloads (sous Windows, cocher
  « Add Python to PATH » à l'installation). Aucun autre module n'est nécessaire.
- **Le dépôt sur l'ordinateur** :
  - avec git : `git clone https://github.com/Zufferdi/MAPAEOW.git` ;
  - sans git : bouton vert « Code » → « Download ZIP » sur la page du dépôt,
    puis décompresser.

## Méthode 1 : avec git (le plus simple ensuite)

Dans le dossier du dépôt :

```
python actualiser_articles.py --envoyer
```

Le script récupère les articles (environ 10 secondes), affiche les nouveaux et
les modifiés, puis les envoie sur GitHub. La carte est à jour environ
10 minutes plus tard (onglet **Actions** pour suivre).

## Méthode 2 : sans git

1. Dans le dossier du dépôt : `python actualiser_articles.py`
2. Sur la page GitHub du dépôt, ouvrir le dossier **cache**, puis
   **Add file → Upload files**.
3. Déposer les deux fichiers `cache/articles.json` et `cache/categories.json`
   de votre ordinateur, puis **Commit changes**.

Le dépôt déclenche la mise à jour de la carte automatiquement.

Avec un dossier téléchargé en ZIP, retélécharger le ZIP avant chaque
actualisation, pour partir des derniers articles connus.

## Messages possibles

- **« Aucun changement »** : la carte est déjà à jour.
- **« le site a renvoyé une page web au lieu des données »** : le filtre de
  sécurité bloque aussi cet ordinateur ou ce réseau. Essayer depuis un autre
  réseau, ou prévenir l'administrateur du site.
- **« Le site renvoie N articles, contre M en cache »** : réponse incomplète
  du site. Rien n'est modifié, réessayer plus tard.

Le script respecte la limite de l'hébergeur : au plus une requête par seconde,
avec une pause automatique si le site demande de ralentir.
