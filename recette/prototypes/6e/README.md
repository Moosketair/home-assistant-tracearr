# Essayer le prototype finalisé 6E.3.C

Ouvrir **[`index.html`](index.html)** directement dans Chromium, Firefox ou un navigateur récent (`Ctrl+O`, puis choisir le fichier). Garder `prototype.js`, `prototype.css` et le dossier `art/` à côté du HTML. **Aucun serveur, aucune installation ni compte HA.** Si l’on préfère HTTP, depuis ce dossier : `python3 -m http.server --bind 127.0.0.1 8765`, puis `http://127.0.0.1:8765/`.

L’aperçu est **simulé**, pas un second éditeur ni une sauvegarde Lovelace. Les réglages restent en mémoire, séparés par type de carte et profil d’exemple. Recharger la page remet les exemples à zéro. Les illustrations SVG reprennent les générateurs fictifs de [`readme_showcase.py`](../../readme_showcase.py) et [`music_showcase.py`](../../music_showcase.py).

## Parcours proposés

1. **Accueil.** Les miniatures Liste et Carrousel ouvrent les réglages essentiels de la groupée. Choisir Carrousel, puis cliquer sur son engrenage pour ouvrir la configuration ; revenir au même bouton avec **Accueil**. Les réglages sont conservés en revenant en Liste. L’individuelle affiche la même grille de huit catégories, sans disposition ni engrenage.
2. **Apparence et styles.** Comparer **Nouvelle carte · Premium**, **Carte existante · Classique** et **Carte existante · YAML compact** via Configuration d’exemple. Changer la taille du texte dans le profil compact : il reste compact. Dans **Styles des badges**, la nouvelle carte sélectionne **Source → destination** ; sur une carte historique sans valeur, aucun des deux choix n’est coché tant qu’on n’en choisit pas un explicitement.
3. **En-tête.** Ouvrir l’engrenage de **Nombre de flux**. Saisir des hex distincts pour couleur normale et non positive ; comparer 3, 0, −1 et un texte. Ajouter un badge Home Assistant puis choisir une entité de démonstration. Une règle individuelle ne désactive pas une règle globale combinée par OU.
4. **Titres et métadonnées.** Alterner Films, Séries et Musique ; masquer une ligne puis la déplacer, à la souris ou avec les flèches. Les catégories restent réglables même si le média est exclu.
5. **Lecteur et progression / Détails du flux.** La première page règle notamment l’identité et les temps ; la seconde regroupe les éléments situés sous la progression. Avec le profil historique, modifier Résolution, Débit du flux et Codecs séparément ; en Premium, déplacer le bloc puis un badge en son sein. En Musique, déplacer le débit et afficher le conteneur pour observer les deux FLAC. **Réseau** ne règle que le périmètre et ses exceptions.

| Fonctionnel dans la maquette | Illustré ou simplifié |
|---|---|
| Navigation, retour/focus, champs conditionnels, mémoire locale à l’onglet, bascule FR/EN et clair/sombre. | Aucun dialogue ou composant HA réel, aucun stockage, YAML, abonnement, synchronisation de lecture ou moteur stable chargé. |
| Sélection/tri/filtres sur fixtures, rendu des métadonnées, ordre/visibilité, présentations vidéo/audio, couleurs et styles, ordre/alignement des badges, sélection parmi trois entités fictives, simulation du carrousel. | Valeurs et temps fixes, détails et décisions limités aux fixtures ; animations et disposition ne remplacent pas un essai Lovelace. La police et la taille des vignettes sont des propositions. |
| Règles de couleur, héritage et aperçu positif/non positif ; effet de l’alias et d’un sous-ensemble de correspondances réseau. | L’icône MDI libre ne charge pas le catalogue HA ; l’entrée est manipulable mais les pictogrammes de démonstration restent embarqués. Les URL d’avatars saisies ne sont jamais chargées. |

## Captures Chromium

Captures de la page locale, pas de dessins ni de retouches. À l’ordinateur, les captures montrent un formulaire d’environ 510 px ; la variante téléphone utilise un viewport de 390 px. Certaines images montrent la page entière et nécessitent un zoom pour lire les détails.

| Vue | Fichier |
|---|---|
| Accueils groupés | [01 · Liste](captures-6e3c/01-accueil-liste.webp) · [02 · Carrousel](captures-6e3c/02-accueil-carrousel.webp) |
| Sous-page via l’engrenage ; carte individuelle | [03 · Configuration du carrousel](captures-6e3c/03-configuration-carrousel.webp) · [04 · Accueil individuel](captures-6e3c/04-accueil-individuelle.webp) |
| Présentation du transcodage | [05 · Nouvelle carte](captures-6e3c/05-transcodage-nouvelle.webp) · [06 · Carte historique](captures-6e3c/06-transcodage-historique.webp) |
| Téléphone | [07 · Accueil anglais sombre](captures-6e3c/07-accueil-telephone.webp) |

Les captures [6E.3](captures/) et [6E.3.B](captures-6e3b/) restent archivées. Les vues des réglages inchangés n’ont pas été refaites.

Le script facultatif [`verify.py`](verify.py) est réservé à la recette. Il nécessite Chromium, Playwright et Pillow déjà disponibles dans le banc local ; **pas pour consulter le prototype**. Exemple depuis la racine :

```sh
/tmp/opencode/tracearr-42/venv/bin/python -B recette/prototypes/6e/verify.py \
  --output /tmp/opencode/tracearr-6e3c-rejeu
```

Contrôles ciblés 6E.3.C : Chromium `152.0.7977.82`, ouverture `file://`, huit catégories FR/EN sur les parcours concernés, accès à la configuration du carrousel au clavier, à la souris et en tactile émulé, retour du focus et conservation des valeurs. Deux modes de transcodage seulement, absence préservée sur le profil historique jusqu’au choix explicite, sortie inconnue non inventée, défaut des nouvelles cartes vérifié. Aucun débordement aux largeurs 320, 390, 768 et 1 130 px dans les vues contrôlées ; aucune requête hors du dossier local dans le parcours principal. Le banc étendu de 6E.3.B n’a pas été rejoué. Aucun test sur téléphone physique ni campagne Core, REST/SSE ou backend.

[Cahier des charges et correspondances avec la stable](../../../docs/CAHIER_DES_CHARGES_6E.md). L’approbation visuelle par le mainteneur reste attendue.
