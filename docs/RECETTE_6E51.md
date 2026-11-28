# 6E.5.1 — corrections groupées après l’audit indépendant

Base auditée : `0974b5fb464813595f9124aa79465204e2f0b837` (**FAIL**, aucun P0, trois P1). `v0.1.19` reste la stable. Le rapport intégral, les scripts et l’archive contrôlée restent dans `/tmp/opencode/tracearr-6e5-audit/`. Cette livraison ne vaut ni clôture indépendante des P1 ni autorisation de publication.

| Constat | Reproduction sur la base | Correction |
|---|---|---|
| **P1-01** | `[track, future_type, episode, movie]` → Films décoché → `[episode, track]` | L’éditeur retire uniquement `movie` et conserve `[track, future_type, episode]`. Réactivation en fin de liste, sans doublon. L’ancienne liste inconnue seule garde « tous » ; quand la dernière case connue est explicitement décochée et que des jetons inconnus restent, `filter_media_types_explicit: true` distingue « aucun ». Une liste vide reste vide, une clé absente reste absente jusqu’à une édition. |
| **P1-02** | `{ "a=b": "Alias historique", Camille: Camille }` → `{ a: "b=Alias historique", Camille: Nom }` | L’ancien chemin convertissait en `clé=valeur` puis découpait au premier `=` avec `trim()`. L’édition structurée remplace uniquement l’entrée choisie : `{ "a=b": "Alias historique", Camille: Nom }`. Les clés en collision sont refusées. Même correctif pour avatars et exceptions réseau. Les chaînes multiligne restent des chaînes et le moteur de résolution est inchangé. |
| **P1-03** | `show_transcodes: true` seul donnait quatre cases cochées. Décocher Vidéo n’écrivait que `header_show_video: false`, ce qui coupait le repli pour tout le groupe. | La première édition volontaire écrit `header_show_video: false`, `header_show_audio: true`, `header_show_both: true`, `header_show_transcodes_total: true`, en conservant `show_transcodes: true`. Même visibilité que la stable après ce clic ; pas de réécriture à l’ouverture ni avec des clés modernes déjà présentes. |
| **P2-04** | Changer la langue avec un titre non validé émettait le brouillon et réaffichait l’ancien texte. | Le redessin passif garde valeur, sélection et focus, ignore le `change` de démontage, et ne valide qu’en quittant réellement le champ. Test aussi avec premier GET différé et reconnexion. |
| **P2-05** | Pictogrammes harmonisés directs/transcodés à 2,51:1 et 2,14:1 sur blanc. | Teinte de premier plan plus sombre en clair, contrôlée à ≥3:1 dans les trois styles concernés. Aucune modification de position, forme, géométrie, style historique ni SVG de l’éclair. Pas de certification sur thèmes arbitraires. |
| **P2-06** | `selection: constructor` ouvre une propriété héritée et interrompt l’éditeur. | Seules les propriétés propres de la table des cibles sont utilisées. Le YAML brut reste intact jusqu’au choix utilisateur. |
| **P2-08** | Le picker natif n’est pas défini à froid sur le Core minimum. | Comportement confirmé aussi sur `v0.1.19`. Repli manuel du candidat conservé et vérifié ; aucun import ni appel privé ajouté. Voir la comparaison ci-dessous. |
| **P3-07** | Couleur générique dans la vignette de style d’en-tête. | Inchangé. Recommandation : préciser le caractère générique de cette vignette ou réutiliser la palette de la carte lors d’une décision séparée. L’aperçu natif et la fiche du badge montrent le rendu personnalisé. |

La revue transversale a vérifié les écritures `_edit()` et les objets imbriqués (visibilités, ordre, styles, couleurs et badges d’entité). Elle n’a pas conduit à une renormalisation globale. Les deux variantes du défaut de mapping (`avatars`, `network_locations`) sont vérifiées séparément ; les contrôles appliquent la modification à la seule entrée visée.

## Rejeu ciblé

- Sonde indépendante `probes.py`, rejouée sur la base auditée et la stable sans modification de l’original : trois P1 reproduits, dont le maintien des trois statistiques dans la stable. Reproductions natives de l’auditeur P1-01/P1-03 consultées sur les deux Core. Sur le candidat, rejeu de `editor` et `history_toggle` avec le sélecteur de l’édition structurée : les trois résultats attendus sont obtenus. JSON avant/après : `/tmp/opencode/tracearr-6e51.HAPLng/{probes.json,delivery/probes.json}`.
- [`editor_6e51.py`](../recette/editor_6e51.py), Chromium `152.0.7977.82` : deux cartes, filtre brut et repli, alias/mappings/textes, avatars et réseau, 48 combinaisons type/état initial/métrique avec bascule, retour, relecture de la configuration et contrôle des badges effectivement rendus ; brouillon, robustesse du choix et contraste clair/sombre. **Succès**. Syntaxe JS et **127/127 Node** réussis ; aucun test d’apparence générale ni campagne backend.
- [`native_6e51.py`](../recette/native_6e51.py) se branche sur le banc isolé indépendant sans le modifier. Le parcours P1 ouvre une carte groupée déjà enregistrée, compare l’événement, le contenu du vrai dialogue YAML et les valeurs stockées, puis recharge le tableau de bord. Les deux types de carte sont exercés dans le banc Chromium hors HA. Les actions de formulaire sont déclenchées sur les contrôles montés ; ce n’est pas une recette de gestes tactiles. La comparaison est sémantique : commentaires et mise en forme du YAML ne font pas partie de l’événement Lovelace.

**Lovelace : succès sur les deux Core**, `2025.6.0` (frontend `20250531.2`) et `2026.11.3` (frontend `20261028.8`). Après sauvegarde et rechargement : `[track, future_type, episode, other]`, `{ "a=b": "Alias historique", Camille: "Nom= Studio" }` et les quatre statistiques `[false, true, true, true]`. Les autres clés de la carte sont préservées. Dans `/tmp/opencode/tracearr-6e5-audit/`, voir `run-6e51-delivery-{min,current}/preuves/results.json` (SHA-256 du module servi vérifié par le banc).

```sh
PY=/tmp/opencode/tracearr-42/venv/bin/python
node --check custom_components/tracearr_ha/frontend/tracearr-card.js
node --test tests/test_carousel.cjs
"$PY" -B recette/editor_6e51.py
"$PY" -B recette/native_6e51.py min run-6e51-rejeu-stable --ref v0.1.19 --picker-only
"$PY" -B recette/native_6e51.py min run-6e51-rejeu-picker --picker-only
"$PY" -B recette/native_6e51.py min run-6e51-rejeu-min
"$PY" -B recette/native_6e51.py current run-6e51-rejeu-current
```

Exécuter les parcours natifs **en série** sur le banc existant (loopback uniquement). Les dossiers de sortie doivent être neufs.

## P2-08 — picker natif sur le Core minimum

Même Core `2025.6.0`, frontend `20250531.2`, Chromium `152.0.7977.82`, mêmes données fictives et un profil neuf par exécution. Le banc monte le véritable éditeur Tracearr sur le document HA pour mesurer l’enregistrement du composant sans dépendre du cycle du dialogue Tracearr. Le chargement à chaud provient de l’ouverture du vrai dialogue d’édition d’une carte **Tuile**.

| Module | À froid : picker défini / rendu | À froid : champ d’ID | Après ouverture de l’éditeur Tuile |
|---|---|---|---|
| `v0.1.19` (`77e5f1fb`) | Non / non | Non | Picker défini et rendu |
| Candidat 6E.5.1 | Non / non | Oui ; l’événement remplace l’entité, conserve l’ID du badge `audit-stable` | Picker défini et rendu, champ manuel masqué |

Le chargement à froid n’est donc pas une régression de la refonte sur ce banc. Sur le Core récent, l’audit 6E.5 a observé le picker natif ; 6E.5.1 ne modifie pas son chargement. Le parcours natif à froid reste une limite sur le minimum. Ne pas dépendre d’un chunk ou d’un chargeur privé de HA ; ne réexaminer un amorçage que si HA offre une interface prise en charge.

Preuves comparatives dans `/tmp/opencode/tracearr-6e5-audit/` : `run-6e51-final-picker-stable/preuves/results.json` pour la stable et `run-6e51-delivery-picker/preuves/results.json` pour le candidat.

## Périmètre Git

- Branche `feature/6e-editor-redesign`, code candidat `151192a7fdbd8133689fb307f7f3335bc26f03be` ; la transmission documentaire ne change pas le module. SHA‑256 du JS : `c89d594b75e67bee2b73f1d37397ac18dd6580fc33b6a64ee90cd6b8fa8319d3`.
- Seul fichier distribué modifié : `custom_components/tracearr_ha/frontend/tracearr-card.js`. Tests : `tests/test_carousel.cjs`, `recette/editor_6e51.py`, `recette/native_6e51.py`. Documentation : `docs/{CONFIGURATION,DEVELOPMENT_STATUS,RECETTE,RECETTE_6E51,ROADMAP}.md`.
- SVG et garde de conversion, rendu technique et calcul des statistiques comparés à la base et inchangés. Backend, manifeste et stable inchangés ; aucun push, tag, déploiement, changement de version ni ouverture de 6E.6.
- Hors périmètre : audit général 6E.5, création/duplication, recette complète Sections/Masonry, Firefox, HACS et publication. L’isolation du banc et le passage des tests ciblés ne remplacent pas le contre-audit.
