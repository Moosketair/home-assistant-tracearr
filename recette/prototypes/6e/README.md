# Essayer le prototype révisé 6E.3.B

Ouvrir **[`index.html`](index.html)** directement dans Chromium, Firefox ou un navigateur récent (`Ctrl+O`, puis choisir le fichier). Garder `prototype.js`, `prototype.css` et le dossier `art/` à côté du HTML. **Aucun serveur, aucune installation ni compte HA.** Si l’on préfère HTTP, depuis ce dossier : `python3 -m http.server --bind 127.0.0.1 8765`, puis `http://127.0.0.1:8765/`.

L’aperçu est **simulé**, pas un second éditeur ni une sauvegarde Lovelace. Les réglages restent en mémoire, séparés par type de carte et profil d’exemple. Recharger la page remet les exemples à zéro. Les illustrations SVG reprennent les générateurs fictifs de [`readme_showcase.py`](../../readme_showcase.py) et [`music_showcase.py`](../../music_showcase.py).

## Parcours proposés

1. **Accueil.** Sur la groupée, comparer les miniatures Liste et Carrousel ; la rubrique Carrousel reste repérable mais inactive en Liste. Sur l’individuelle, choisir un compte Jellyfin puis changer d’instance : le compte temporairement indisponible reste affiché. « Instances disponibles » permet de simuler le cas d’une seule installation Tracearr.
2. **Apparence et styles.** Comparer **Nouvelle carte · Premium**, **Carte existante · Classique** et **Carte existante · YAML compact** via Configuration d’exemple. Changer la taille du texte dans le profil compact : il reste compact sans commande graphique de densité. Dans **Styles des badges**, comparer un style commun à des styles indépendants et désactiver l’harmonisation pour revoir la présentation historique.
3. **En-tête.** Ouvrir l’engrenage de **Nombre de flux**. Saisir des hex distincts pour couleur normale et non positive ; comparer 3, 0, −1 et un texte. Ajouter un badge Home Assistant puis choisir une entité de démonstration. Une règle individuelle ne désactive pas une règle globale combinée par OU.
4. **Titres et métadonnées.** Alterner Films, Séries et Musique ; masquer une ligne puis la déplacer, à la souris ou avec les flèches. Les catégories restent réglables même si le média est exclu.
5. **Informations sous la progression.** Avec le profil historique, modifier Résolution, Débit du flux et Codecs séparément. Avec le profil Premium, déplacer le bloc dans la liste A, puis un badge à l’intérieur dans la liste B. Choisir Musique et remonter le débit ; activer le conteneur pour observer les deux FLAC. Basculer de média pour constater que la visibilité du débit reste partagée. **Réseau** ne règle que le périmètre et ses exceptions.

| Fonctionnel dans la maquette | Illustré ou simplifié |
|---|---|
| Navigation, retour/focus, champs conditionnels, mémoire locale à l’onglet, bascule FR/EN et clair/sombre. | Aucun dialogue ou composant HA réel, aucun stockage, YAML, abonnement, synchronisation de lecture ou moteur stable chargé. |
| Sélection/tri/filtres sur fixtures, rendu des métadonnées, ordre/visibilité, présentations vidéo/audio, couleurs et styles, ordre/alignement des badges, sélection parmi trois entités fictives, simulation du carrousel. | Valeurs et temps fixes, détails et décisions limités aux fixtures ; animations et disposition ne remplacent pas un essai Lovelace. La police et la taille des vignettes sont des propositions. |
| Règles de couleur, héritage et aperçu positif/non positif ; effet de l’alias et d’un sous-ensemble de correspondances réseau. | L’icône MDI libre ne charge pas le catalogue HA ; l’entrée est manipulable mais les pictogrammes de démonstration restent embarqués. Les URL d’avatars saisies ne sont jamais chargées. |

## Captures Chromium

Captures de la page locale, pas de dessins ni de retouches. À l’ordinateur, les captures montrent un formulaire d’environ 510 px ; la variante téléphone utilise un viewport de 390 px. Certaines images montrent la page entière et nécessitent un zoom pour lire les détails.

| Vue | Fichier |
|---|---|
| Accueil groupé : Liste, Carrousel ; individuelle : compte | [01 · Liste](captures-6e3b/01-accueil-liste.webp) · [02 · Carrousel](captures-6e3b/02-accueil-carrousel.webp) · [03 · Individuelle](captures-6e3b/03-individuelle-compte.webp) |
| Apparence ; en-tête et couleur | [04 · Apparence](captures-6e3b/04-apparence.webp) · [05 · Engrenages](captures-6e3b/05-entete-engrenages.webp) · [06 · Couleurs](captures-6e3b/06-entete-couleurs.webp) |
| Métadonnées ; deux chemins sous la progression | [07 · Métadonnées](captures-6e3b/07-titres-metadonnees.webp) · [08 · Classique historique](captures-6e3b/08-classique-historique.webp) · [09 · Bloc vidéo/audio](captures-6e3b/09-bloc-video-audio.webp) |
| Débit et réseau | [10 · Débit musical déplacé](captures-6e3b/10-debit-musical.webp) · [11 · Réseau](captures-6e3b/11-reseau.webp) |
| Rétrocompatibilité et téléphone | [12 · Premium neuf](captures-6e3b/12-nouvelle-premium.webp) · [13 · Historique](captures-6e3b/13-carte-historique.webp) · [14 · Téléphone, anglais sombre](captures-6e3b/14-telephone.webp) |

Les [captures du premier prototype](captures/) restent archivées, sans servir de référence pour 6E.3.B.

Le script facultatif [`verify.py`](verify.py) est réservé à la recette. Il nécessite Chromium, Playwright et Pillow déjà disponibles dans le banc local ; **pas pour consulter le prototype**. Exemple depuis la racine :

```sh
/tmp/opencode/tracearr-42/venv/bin/python -B recette/prototypes/6e/verify.py \
  --output /tmp/opencode/tracearr-6e3b-rejeu
```

Contrôles ciblés 6E.3.B : Chromium `152.0.7977.82`, ouverture `file://`, sélecteurs et valeurs indisponibles, profils, navigation et focus, clavier, glisser-déposer, tactile émulé, conditions, couleurs, deux chemins d’ordre et débit commun déplacé. Aucun débordement mesuré à 320, 390, 768 et 1 130 px ; aucune requête hors du dossier local dans le parcours principal. À 390 px, la page En-tête en anglais avec une fiche ouverte mesure 2 022 px de haut ; le retour est accessible en haut et l’aperçu vient après le formulaire. Le banc monte séparément le véritable module stable sur des fixtures, sans HA : comparaison de la géométrie et de l’ordre des éléments, pas une comparaison pixel à pixel. Pas d’essai sur vrai téléphone ni de campagne Core, REST/SSE ou backend.

[Cahier des charges et correspondances avec la stable](../../../docs/CAHIER_DES_CHARGES_6E.md). L’approbation visuelle par le mainteneur reste attendue.
