# 6E.6.B — ergonomie Lovelace et séparation audio

Base : `64581a62b765fe22b91ead3230a0247f4061d25e` (`v0.1.20-beta.1`). Vérifications sur `feature/6e-editor-redesign`, sans accès à la production. [Guide utilisateur](CONFIGURATION.md#format-codec-et-conteneur-audio-bêta-2) et [notes bilingues](../CHANGELOG.md#0120-beta2--préversion-de-test--testing-pre-release).

## Cause et correctifs

- Le bouton du carrousel partageait le conteneur de la miniature ; les engrenages et les flèches utilisaient des dimensions différentes. Désormais le bouton du carrousel est indépendant et de la hauteur de la miniature. Flèches et engrenages de liste partagent le même contrôle carré, avec des cibles de 44 px au tactile. Les lignes sont resserrées sans modifier les cartes du tableau de bord.
- Le navigateur dessine lui-même l’ancien `<input type="color">` ; sa surface utile peut se résumer à un trait. Le carré est maintenant rempli en CSS, le clic vise le vrai sélecteur natif et le champ HEX adjacent actualise la couleur affichée. Une saisie HEX incomplète n’émet aucune configuration. Le sélecteur reste libre.
- Le chemin audio historique permet à Format audio d’afficher OPUS via le repli codec. `audio_separation.video` et `.music` sont indépendants : seule une action audio explicite active la séparation sur une carte enregistrée, et seule la création graphique active les deux par défaut. Vidéo regroupe les films, séries et autres médias non musicaux. La clé absente conserve l’ancien moteur. Le conteneur ne participe pas à la déduplication du format et du codec.

## Rejeu

```sh
PY=/tmp/opencode/tracearr-42/venv/bin/python
node --check custom_components/tracearr_ha/frontend/tracearr-card.js
node --test tests/test_carousel.cjs
"$PY" -B -m pytest -q tests
"$PY" -B recette/editor_6e51.py
"$PY" -B recette/native_6e6b.py current run-6e6b-rejeu-base --ref v0.1.20-beta.1
"$PY" -B recette/native_6e6b.py min run-6e6b-rejeu-min
"$PY" -B recette/native_6e6b.py current run-6e6b-rejeu-current
```

Les essais natifs se font en série sur le banc indépendant et ses ports loopback, dans des dossiers neufs. Le banc compare le JavaScript réellement servi au fichier extrait du SHA demandé. Les captures utilisent des sessions fictives et restent hors de l’archive de l’intégration.

## Contrôles effectués

- Base bêta 1 : OPUS observé sous `audio_format` dans le vrai Lovelace ; engrenage intégré au choix Carrousel et ligne d’en-tête à 54 px, avec engrenage 44×44 et flèches 24,5×38 sur ordinateur. Captures et mesures dans `/tmp/opencode/tracearr-6e5-audit/run-6e6b-base/preuves/`.
- **131 tests JavaScript, 53 tests Python**, syntaxe JS et rejeu Chromium ciblé des trois P1 de 6E.5.1. La nouvelle matrice vérifie les badges rendus en film, série et musique, pour les quatre états des cases, les deux modes explicites, l’absence de mode, le repli historique, les formats distincts, les sorties confirmées ou répétées et le conteneur indépendant. Vérification de l’activation explicite en Classique et du profil audio dans l’infobulle.
- Revue ciblée par un sous-agent distinct : comparaison de 5 760 rendus sans marqueur avec la bêta 1, conservation des clés YAML hors cible et de la garde de l’éclair. Le constat de perte du profil dans l’infobulle a été corrigé et testé ; la portée non musicale et le passage Classique au bloc de badges sont explicités. Ce n’est pas un nouvel audit 6E.5. Le SVG et sa garde sont identiques octet pour octet.
- Core minimum `2025.6.0` et récent `2026.11.3` : OPUS historique observé sous Format, puis sous Codec après activation. YAML étranger intact, aucune migration lors d’une édition sans rapport, valeurs préservées après réouverture, groupes vidéo/musique indépendants. Avec Codec désactivé, OPUS disparaît et ATMOS reste ; avec les deux cases actives, l’épisode montre ATMOS et TRUEHD. La carte individuelle non éditée garde sa configuration ; son OPUS historique reste affiché.
- Core récent, dialogue natif, ordinateur `1460×1040` en thème clair personnalisé et téléphone émulé `390×844` en sombre personnalisé : engrenage Carrousel séparé (36 px / 44 px), actions homogènes (34 px / 44 px), première ligne en-tête 40 px sur ordinateur contre 54 px sur la base, aucune largeur débordante dans les panneaux mesurés. Navigation et retour de focus au clavier, déplacement et réinitialisation technique vérifiés. Carré rempli et champ HEX synchronisés ; saisie incomplète non émise et test noir/blanc.
- Preuves : `/tmp/opencode/tracearr-6e5-audit/run-6e6b-current-final/preuves/` (captures `01-disposition`, `02-badges`, `03-couleur-et-separation`, `05-opus-et-atmos-truehd`, `06-opus-desactive`, `07-telephone-disposition`, `08-telephone-badges`, `09-couleur-individuelle` et `10-carrousel-actif`). Minimum : `/tmp/opencode/tracearr-6e5-audit/run-6e6b-min5/preuves/`. Les deux `results.json` identifient le module servi par SHA‑256 `1d3a736f0d9ce4eb542559ccfe838fc5af3c23462e5319d34fba772cd660d15c`.

Sont hors périmètre : campagne générale 6E.5, tests backend sur Core, navigateur mobile physique et automatisation de la boîte de dialogue système de couleur. Les anciens constats non bloquants restent acceptés (picker d’entité à froid sur le Core minimum, fausse alerte HA pour une clé littérale `__proto__`, vignette d’en-tête générique).
