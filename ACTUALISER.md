# Actualiser les articles de la carte

Le site alleyesonwagner.org refuse son API aux serveurs de GitHub (filtre de
sécurité de l'hébergeur). Les nouveaux articles doivent donc être récupérés
**depuis un ordinateur de l'équipe**. GitHub fait ensuite tout le reste :
lieux, entités, résumés, sanctions, publication de la carte.

À faire après chaque nouvel article, ou de temps en temps. Rien n'est perdu si
on attend : le script récupère à chaque fois **tous** les articles, y compris
ceux publiés entre-temps et ceux modifiés depuis.

## Méthode la plus simple : la page « Actualiser »

Ouvrir **https://zufferdi.github.io/MAPAEOW/actualiser.html**, puis :

1. **La première fois seulement** : créer une clé GitHub et la coller dans la page
   (la page explique comment : 2 minutes). Elle reste enregistrée dans ce navigateur.
2. Cliquer **Vérifier** : la page liste les articles nouveaux et modifiés.
3. Cliquer **Envoyer** : la carte se met à jour toute seule (environ 10 minutes).

Rien à installer. C'est votre navigateur qui interroge le site, au rythme d'une
requête par seconde, depuis votre connexion : le filtre de l'hébergeur l'accepte.

La clé ne donne accès qu'au contenu de ce dépôt. Elle n'est envoyée qu'à GitHub
et reste dans le navigateur où elle a été enregistrée (bouton « Oublier la clé »
pour l'effacer, par exemple sur un ordinateur partagé).

Si la page affiche « impossible de joindre le site », le site n'autorise pas
cette lecture depuis une autre page : utiliser alors le script ci-dessous.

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
