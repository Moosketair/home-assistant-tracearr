# Essayer le prototype 6E.3

Ouvrir **[`index.html`](index.html)** directement dans Chromium, Firefox ou un navigateur récent (`Ctrl+O`, puis choisir le fichier). Garder `prototype.js`, `prototype.css` et le dossier `art/` à côté du HTML. **Aucun serveur, aucune installation ni compte HA.** Si l’on préfère HTTP, depuis ce dossier : `python3 -m http.server --bind 127.0.0.1 8765`, puis `http://127.0.0.1:8765/`.

L’aperçu est **simulé**, pas un second éditeur ni une sauvegarde Lovelace. Les réglages restent en mémoire, séparés par type de carte. Recharger la page remet les exemples à zéro. Les illustrations SVG reprennent les générateurs fictifs de [`readme_showcase.py`](../../readme_showcase.py) et [`music_showcase.py`](../../music_showcase.py).

## Parcours proposés

1. Passer de groupe à individuel en haut. Choisir un compte Jellyfin, puis une session ; revenir au compte pour vérifier que sa valeur est conservée. Exclure Musique pendant qu’une session musicale est épinglée.
2. Aller dans **Apparence**. Choisir Cinéma, ajuster flou et assombrissement, puis revenir au fond simple. Les valeurs restent disponibles en revenant à Cinéma.
3. Dans **En-tête**, ouvrir les options de **Nombre de flux**. Choisir des couleurs différentes pour les valeurs positives et non positives ; comparer 3, 0, −1 et un texte. Saisir un hex libre. Activer la règle commune de masquage et observer que décocher la règle locale ne peut pas l’annuler.
4. Dans **Styles des badges**, comparer les cinq vignettes ; activer l’harmonisation puis choisir un style commun ou indépendant. Revenir au comportement historique pour la présentation du transcodage, ou désactiver l’harmonisation pour retrouver les familles historiques. Le style Technique ne crée aucun détail fictif pour un compteur.
5. Dans **Films et séries** ou **Musique**, masquer et déplacer une ligne au clavier ou avec la poignée. Dans Musique, activer le conteneur et choisir une piste en direct : le codec et le conteneur peuvent tous deux afficher FLAC. La pièce d’exemple reste éditable même si Musique est exclue.
6. Sur la groupée en mode Carrousel, comparer navigation manuelle, autoplay et transition. Dans **Réseau et avancé**, tester débit affiché et périmètre local/distant. Réduire la fenêtre et essayer le thème sombre et l’anglais.

| Fonctionnel dans la maquette | Illustré ou simplifié |
|---|---|
| Navigation, retour/focus, champs conditionnels, mémoire locale à l’onglet, bascule FR/EN et clair/sombre. | Aucun dialogue ou composant HA réel, aucun stockage, YAML, abonnement, synchronisation de lecture ou moteur stable chargé. |
| Sélection/tri/filtres sur fixtures, rendu des métadonnées, ordre/visibilité, présentations vidéo/audio, couleurs et styles, ordre/alignement des badges, sélection parmi trois entités fictives, simulation du carrousel. | Valeurs et temps fixes, détails et décisions limités aux fixtures ; animations et disposition ne remplacent pas un essai Lovelace. La police et la taille des vignettes sont des propositions. |
| Règles de couleur, héritage et aperçu positif/non positif ; effet de l’alias et d’un sous-ensemble de correspondances réseau. | L’icône MDI libre ne charge pas le catalogue HA ; l’entrée est manipulable mais les pictogrammes de démonstration restent embarqués. Les URL d’avatars saisies ne sont jamais chargées. |

## Captures Chromium

Captures de la page locale, pas de dessins ni de retouches. À l’ordinateur, les captures montrent un formulaire d’environ 510 px ; la variante téléphone utilise un viewport de 390 px. Certaines images montrent la page entière et nécessitent un zoom pour lire les détails.

| Vue | Fichier |
|---|---|
| Accueils groupée / individuelle | [01](captures/01-accueil-groupe.webp) · [02](captures/02-accueil-individuelle.webp) |
| Apparence / badge et couleurs positive et non positive | [03](captures/03-apparence.webp) · [04](captures/04-en-tete-et-couleurs.webp) |
| Styles harmonisés / films et séries / musique avec deux FLAC | [05](captures/05-styles-harmonises.webp) · [06](captures/06-films-series.webp) · [07](captures/07-musique-flac.webp) |
| Carrousel / réseau et avancé | [08](captures/08-carrousel.webp) · [09](captures/09-reseau-avance.webp) |
| Anglais et thème sombre | [10](captures/10-styles-sombre-en.webp) · [11](captures/11-accueil-sombre-en.webp) |
| Téléphone : accueil et fiche de badge | [12](captures/12-telephone-accueil.webp) · [13](captures/13-telephone-badge.webp) |

Le script facultatif [`verify.py`](verify.py) est réservé à la recette. Il nécessite Chromium, Playwright et Pillow déjà disponibles dans le banc local ; **pas pour consulter le prototype**. Exemple depuis la racine :

```sh
/tmp/opencode/tracearr-42/venv/bin/python -B recette/prototypes/6e/verify.py \
  --output /tmp/opencode/tracearr-6e3-rejeu
```

Contrôles 6E.3 : Chromium `152.0.7977.82`, ouverture `file://`, parcours et retour des neuf pages, restauration du focus, dépendances et valeurs masquées, ordre au clavier et à la souris, boutons en émulation tactile, aperçu FLAC, styles et couleurs. Aucun débordement mesuré à 320, 390, 768, 900 et 1 130 px ; aucune requête hors du dossier local dans le parcours. Pas d’essai sur vrai téléphone ni de nouveau parcours Core.

[Cahier des charges et correspondances avec la stable](../../../docs/CAHIER_DES_CHARGES_6E.md). L’approbation visuelle par le mainteneur reste attendue.
