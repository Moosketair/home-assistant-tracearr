# 6E.4 — vérification locale du frontend distribué

Le banc [`editor_6e4.py`](../../editor_6e4.py) charge **le module de `custom_components`**, monte ses deux cartes et son éditeur, et fournit des lectures et états fictifs. Il reproduit l’échange `setConfig` / `config-changed`, pas le dialogue Lovelace, le stockage HA ni le vrai sélecteur d’entités. Un test passe par la saisie d’ID de repli lorsqu’il n’est pas chargé. Aucune installation sur Home Assistant et aucun appel à Tracearr.

| Capture | Contexte |
|---|---|
| [Accueil groupé, clair](accueil-clair.webp) | Huit catégories et engrenage inactif en Liste. |
| [Styles, clair](styles-clair.webp) | Choix Premium, comparaison avec éclair, HDR source seule, conteneur au séparateur neutre, indicateurs graphiques. |
| [Détails du flux, téléphone sombre](details-mobile-sombre.webp) | Position du bloc, ordre musical, débit partagé et aperçu du vrai rendu. |
| [Individuelle historique, sombre](individuelle-historique-sombre.webp) | Cible de compte, absence de carrousel et présentation historique de la carte. |

**Contrôles exécutés :** Node 126 tests réussis (123 sur la base), Python 51 réussis, Chromium 152.0.7977.82. Le banc teste les événements réels, les anciennes valeurs YAML et clés étrangères, le focus et les réglages du carrousel, les valeurs et couleurs de badges, la réorganisation, les deux parcours de rendu et l’absence de débordement sur le banc. Largeurs : 320, 390, 768 et 1 120 px ; clair/sombre, FR/EN, clavier, souris, tactile émulé. Les sorties techniques viennent de données d’essai, pas d’une implémentation parallèle du moteur.

```sh
node --check custom_components/tracearr_ha/frontend/tracearr-card.js
node --test tests/test_carousel.cjs
python3 -B -m pytest -q -p no:cacheprovider tests
python3 -B recette/editor_6e4.py --output /tmp/opencode/tracearr-6e4-rejeu
```

Le dernier script utilise **Chromium, Playwright et Pillow**, uniquement pour la recette, dans l’environnement de banc déjà préparé. `--chromium` permet d’indiquer le binaire local.

**À examiner en 6E.5** : vrai dialogue Lovelace et chargement du picker natif au minimum 2025.6.0 et sur un Core récent ; aperçu et aller-retour YAML réel (storage et YAML manuel), annulation et sauvegarde ; création graphique vs duplication ; thèmes personnalisés, contraste des alertes et de l’éclair, zoom et cibles sur téléphone physique ; alignement sous charge, animation des badges et navigation du carrousel. Vérifier aussi le retour à `v0.1.19` avec un ordre musical explicite. Aucun audit ni campagne Core 6E.5 lancé.
