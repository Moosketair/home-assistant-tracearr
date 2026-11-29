# 6F — Pochettes musicales carrées

Base `94815fa726245f3705ad78061cd5187fdd57c561` (`main`, stable `v0.1.20`) ; développement local sur `feature/6f-square-music-artwork`. Aucun accès à une installation de production.

## Contrat vérifié dans Tracearr

- [`formatActiveStream`](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/routes/publicV2/streams.ts#L33-L55) sert REST et [les événements complets SSE](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/routes/publicV2/eventsTranslate.ts#L116). Il fournit le type et transmet le chemin de vignette à [`buildPosterUrl`](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/services/imageProxy.ts#L1116-L1128), qui génère un portrait 360 × 540 quel que soit le type.
- [`images.ts`](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/routes/images.ts#L36-L67) accepte 360 × 540 ou 360 × 360 quand `v` est présent. `v` doit correspondre aux huit premiers hexadécimaux du SHA‑1 du chemin média décodé, indépendamment des dimensions. Sans `v`, la route emploie les limites ordinaires (10 à 2 000 par axe), pas la liste des tailles versionnées.
- L’historique situe l’ajout au commit amont [`bf9436aa`](https://github.com/connorgallopo/Tracearr/commit/bf9436aa), présent dans `v2.9.0-beta.1` puis `v2.9.0`. Code vérifié en lecture : `v2.7.0` et `v2.8.3` n’acceptent que le portrait versionné ; `v2.9.0`, `v3.0.0`, `v3.1.7`, `v3.2.0`, `v3.2.1`, `v3.3.0-beta.3`, `v3.3.0-beta.4` et `v3.3.0` acceptent les deux formats. Les essais d’exécution portent sur quatre tags (voir ci-dessous).
- [`buildCacheKeyInfo`](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/services/imageProxy.ts#L137-L156) sépare les fichiers par serveur, chemin et dimensions, avec un suffixe pour `v`. La route donne un an et `immutable` sur un succès versionné, contre une heure avec revalidation différée sinon ; le service peut appliquer un cache court à une réponse dégradée. Aucun cache existant n’est effacé.
- Plex : Tracearr prend la vignette de la session, demande au transcodeur photo la taille cible (`minSize=1`, `upscale=0`) et peut réessayer le chemin original. Jellyfin et Emby : la vignette de piste prime, [l’image d’album est un repli](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/services/mediaServer/shared/jellyfinEmbyParser.ts#L165-L183) ; le proxy utilise l’image `Primary` et borne l’axe long (`maxHeight=360` pour le carré), avec repli vers le chemin original. Dans les trois cas, [le service normalise ensuite en WebP par recadrage centré `cover`](https://github.com/connorgallopo/Tracearr/blob/v3.3.0/apps/server/src/services/imageProxy.ts#L783-L837). Il conserve les bords d'une source carrée entière ; il ne peut pas récupérer les bords déjà perdus dans la source.

## Choix local et fiabilité

Seule la vue image HA adapte les références `track` éligibles, après validation de l’origine et du chemin. Elle change le paramètre `height=540` sans réencoder les paramètres restants. Exemple fictif :

```text
/api/v1/images/proxy?server=00000000-0000-4000-8000-000000000001&url=%2Flibrary%2Fmetadata%2F123%2Fthumb%2F1&width=360&height=540&fallback=poster&v=f7103a65
/api/v1/images/proxy?server=00000000-0000-4000-8000-000000000001&url=%2Flibrary%2Fmetadata%2F123%2Fthumb%2F1&width=360&height=360&fallback=poster&v=f7103a65
```

Révision séparée pour les portraits convertis, calculée depuis la référence d’origine ; révision historique conservée pour les autres pochettes. Pas de changement du champ `poster_url`, du schéma WS, du JavaScript, du CSS ni des options. Le repli HTTP 400 est unique, sur l’URL d’origine et dans le même budget total de 20 s. Le portrait de repli et la réponse musicale sans révision ne sont pas mis en cache ; les réponses signées nominales gardent le cache privé HA de 60 s. Pas de repli sur un refus d’authentification, une limitation de débit, une erreur serveur ou réseau. Vérification de la référence avant repli et avant publication de l’image.

## Preuves sur une image, pas seulement sur ses dimensions

Les modules de route et de service image des tags **v2.8.3, v2.9.0, v3.2.1 et v3.3.0** ont tourné sur Fastify en boucle locale, avec Sharp et un cache disque neuf par tag. Les accès à la base, les fonctions hors périmètre et la couche d’autorisation d’origine sont remplacés par des fixtures ; trois origines médias synthétiques servent la même PNG carrée 600 × 600. Il ne s’agit pas d’un déploiement Tracearr complet ni d’un test des transcodeurs propriétaires.

| Requête versionnée | Pixels proches des bords : gauche, droite, haut, bas |
|---|---|
| Portrait 360 × 540 | gris `(82,81,82)`, gris `(82,81,82)`, bleu `(21,47,236)`, jaune `(237,214,24)` |
| Carré 360 × 360 | rouge `(241,25,36)`, vert `(14,218,28)`, bleu `(21,47,236)`, jaune `(236,214,24)` |

Sur les trois tags compatibles et les trois types de serveur, le portrait puis le carré font chacun `MISS`, puis chacun `HIT` avec son corps respectif. Une taille 360 × 361 ou un `v` erroné sont refusés. Sur `v2.8.3`, le portrait versionné reçoit 200 et le carré reçoit 400 avec `v` mais réussit sans `v` ; HA conserve néanmoins `v` et revient au portrait. Réponses Tracearr v3.3.0 brutes : [portrait](../recette/preuves/6f/portrait.webp), [carré](../recette/preuves/6f/square.webp). Scripts, journal et captures temporaires : `/tmp/opencode/tracearr-6f-evidence/`.

Chromium 152, vrai module distribué et signature HA simulée : les quatre repères restent visibles dans les pixels effectivement affichés (carte groupée/liste, individuelle, carrousel, cinéma avec pochette). Vérifiés également : cinéma sans pochette visible, image d’arrière-plan réutilisée avec flou et recadrage décoratif inchangés, portrait de repli recadré au centre, portrait vidéo inchangé. La carte ne modifie pas le rendu individuel de la pochette carrée pour l’adapter au fond cinéma.

## Non-régression

- Reproduction sur `v0.1.20` avant correction : la première requête musicale de la fixture retourne la hauteur 540 au lieu de 360.
- `pytest tests` : **76 réussis**. Tests loopback sur la préservation brute des paramètres, les autres médias et références, la révision, le repli unique et les changements d’image pendant la requête. Un scénario provoque l’expiration du délai commun après le premier fragment du portrait de repli : 502, sans image partielle.
- `node --check` et `node --test tests/*.cjs` : syntaxe valide et **131 réussis**.
- `recette/lancer.sh {min,current} -k 'artwork or music_poster or audit_p24'` : **15 réussis sur chaque Core** (2025.6.0 et 2026.11.3), dont la signature HA, les garde-fous du transport et les transitions vidéo → piste → série. Avertissements des dépendances et du banc.
- `git diff --check` : propre. Pas d’audit général REST/SSE, éditeur ou statistiques ; pas de test avec une médiathèque réelle.

**Audit indépendant `quality-medium` (lecture seule).** Verdict initial **PASS AVEC RÉSERVES** : le budget de temps cumulé et la péremption pendant la lecture fragmentée du repli n’étaient pas éprouvés. **Un cycle de correction et contre-audit**, sans changement fonctionnel : tests ciblés ajoutés, **PASS**, réserve levée. L’auditeur n’a pas rejoué les suites ni le banc Tracearr ; les résultats d’exécution sont ceux de Build.
