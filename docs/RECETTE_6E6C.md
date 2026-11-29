# 6E.6.C — engrenage Lovelace, bêta 3

Base : `f8c66ba8580fbd52ab48132e20fbd14d053d9464`. Le mainteneur a accepté les autres corrections ergonomiques de la bêta 2, mais n’a pas encore testé personnellement OPUS et ATMOS.

La bêta 2 dessine l’icône dans le Shadow DOM avec un SVG de 17×17 px et un `viewBox` de 24×24. Le chemin anguleux et asymétrique n’occupe que 16×17 unités, soit 11,33×12,04 px hors trait : le bouton entier n’était pas la cause. Le centrage du SVG est correct et aucun rétrécissement imposé par Home Assistant n’est observé. En Liste, l’opacité du bouton désactivé atténue normalement le trait.

L’icône **Settings de Lucide** ([source](https://github.com/lucide-icons/lucide/blob/44bfe3f3ba0ec3667e1d282aa639e9f1c9bfb975/icons/settings.svg), [notice ISC](https://github.com/lucide-icons/lucide/blob/44bfe3f3ba0ec3667e1d282aa639e9f1c9bfb975/LICENSE) recopiée dans le JS distribué) utilise un contour à six lobes arrondis, un anneau central et un trait de 2 unités contre 1,5. Tous les engrenages partagent ce SVG ; les flèches gardent leur propre dessin. Aucune dépendance ajoutée, aucun changement de navigation ou de données.

| Mesure | Bêta 2 | Bêta 3 |
|---|---:|---:|
| SVG ordinateur | 17×17 px | 20×20 px |
| SVG téléphone émulé | 17×17 px | 22×22 px |
| Contour réel hors trait, ordinateur | 11,33×12,04 px | 14,93×16,64 px |
| Contour réel hors trait, téléphone | 11,33×12,04 px | 16,42×18,30 px |
| Bouton badge / carrousel ordinateur | 34 / 36 px | inchangé |
| Bouton tactile | 44 px | inchangé |

## Preuves et tests

- Core isolé **2026.11.3** : `recette/native_6e6c.py` exécute les parcours à dimensions et échelle identiques (ordinateur 1460×1040, téléphone 390×844, DPR 1). Liste inactive, choix Carrousel, ouverture au clavier et au tactile, retour du focus, fiches statistique et entité et absence de l’engrenage Carrousel sur l’individuelle sont contrôlés.
- Captures et mesures : `/tmp/opencode/tracearr-6e5-audit/run-6e6c-before2/preuves/` et `/tmp/opencode/tracearr-6e5-audit/run-6e6c-final/preuves/`. Comparer `desktop-02-carrousel.png`, `desktop-03-statistique.png`, `desktop-04-entite.png` et leurs équivalents `mobile-*` ; `*-05-dialogue.png` montre le dialogue entier. Les variantes personnalisées sombre et claire donnent la même couleur de trait que les flèches et un contraste calculé de 11,27:1 et 14,62:1 respectivement pour l’icône active sur son fond.
- **131 tests Node**, rejeu des **4 tests ciblés de 6E.6.B** (visibilités, conteneur indépendant, sorties de transcodage sans doublon et transition historique), et **16 tests ciblés** d’enregistrement de la ressource Lovelace. Sur le vrai frontend, `04-opus-historique.png`, `05-opus-et-atmos-truehd.png` et `06-opus-desactive.png` documentent la transition et la persistance sur des **fixtures**, pas une validation personnelle du mainteneur. Aucun changement du moteur audio.
- Module servi par le banc : SHA‑256 `c85f5ae736854e0a05d5ec5a3f8596a8f4e12387cc26cf8c4b1f00929f782e03`. Aucun audit historique ou Core minimum rejoué.

## Audit indépendant

`quality-medium`, en lecture seule : **FAIL initial** (preuves hors workspace et diff non accessibles à l’auditeur), puis **PASS** après un cycle de mise à disposition du diff, des captures, des mesures et de la notice amont, sans modification du frontend. L’auditeur a comparé visuellement les 20 captures homologues et confirmé la résolution du défaut, le centrage, la lisibilité, les dimensions inchangées des boutons, la navigation et les preuves audio. Aucun défaut bloquant constaté. Les essais personnels OPUS et ATMOS restent à faire avant une promotion stable.
