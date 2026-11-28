# 6E.4.1 — éclair de transcodage

Captures du véritable module Lovelace (cartes et aperçus, données fictives) : [clair, 1 120 px](fleche-clair.webp), [sombre, 1 120 px](fleche-sombre.webp), [mobile sombre, 320 px](fleche-mobile.webp).

Le SVG utilise exactement le tracé validé, plein et sans contour. Il conserve la largeur relative de `1.28em` et suit les proportions du `viewBox`. Orange `#efa54a` sur fond sombre ou cinéma, `#a34e10` sur fond clair. Aucun changement de logique ni d’accessibilité.

- Base `81bfcbe` : le nouveau contrôle échoue sur l’ancien `viewBox`.
- Candidat : Chromium `152.0.7977.82` vérifie le tracé, le remplissage, le centrage, les couleurs et l’absence de débordement pour les comparaisons vidéo, audio et musicales et dans l’éditeur. Il contrôle aussi le séparateur neutre et l’absence de flèche sans sortie connue.
- Syntaxe JS et 126 tests Node réussis. Pas de campagne Python, Core ou REST/SSE.

Rejeu depuis la racine avec le banc existant :

```sh
node --check custom_components/tracearr_ha/frontend/tracearr-card.js
node --test tests/test_carousel.cjs
python3 -B recette/editor_6e4.py --arrow-only --output /tmp/opencode/tracearr-6e41-rejeu
```
