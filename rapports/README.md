# Rapports PDF déposés à la main

Certains rapports liés depuis les enquêtes sont hébergés sur Google Drive. Quand Drive
refuse le téléchargement automatique (fichier trop gros pour l'analyse antivirus, accès
restreint), le ticket « Curation à faire » le signale dans « Rapports PDF sans texte ».

Pour que la carte et l'index lisent quand même ce rapport :

1. ouvrir le lien Drive et télécharger le PDF ;
2. le renommer avec son identifiant Drive : la partie de l'adresse entre `/d/` et `/view`,
   par exemple `1AbCdEf…xyz.pdf` ;
3. le déposer ici (sur GitHub : **Add file → Upload files** dans ce dossier).

Le dépôt relance la mise à jour : le texte du PDF est extrait, les lieux et entités
qu'il mentionne sont ajoutés à l'enquête qui le cite.

Ne déposer que des rapports publiés et liés depuis une enquête (pas de document de travail
ni de source confidentielle) : ce dossier est public.

Seuls les rapports d'All Eyes On Wagner / INPACT sont lus. Un rapport de partenaire lié depuis une
enquête (par ex. « Death Benefits » de Code for Africa) est écarté dans `curation/reports_skip.json`.
