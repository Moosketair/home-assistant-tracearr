# Historique des versions

Les changements sont classés par version publique. Les préversions et les anciennes notes restent consultables ci-dessous. Les [GitHub Releases](https://github.com/Moosketair/home-assistant-tracearr/releases) permettent de télécharger une version précise.

## 0.1.21 — Version stable / Stable release

**Les véritables pochettes musicales carrées sont récupérées automatiquement.** Les pistes compatibles utilisent le format 360 × 360 déjà accepté par le proxy Tracearr. Merci au mainteneur de Tracearr d’avoir indiqué qu’il suffisait de changer la hauteur. Aucun réglage supplémentaire n’est nécessaire et les affiches des films et séries restent inchangées.

Le proxy accepte les requêtes carrées versionnées à partir de **Tracearr 2.9.0**, d’après l’historique du code. Le comportement a été vérifié en isolant le code du proxy sur 2.9.0, 3.2.1 et 3.3.0, pas sur toutes les versions intermédiaires. Si une version incompatible refuse le format carré, comme 2.8.3, l’intégration redemande le portrait d’origine.

Le mainteneur de Tracearr HA a confirmé le fonctionnement des pochettes carrées en conditions réelles sur son Home Assistant avec `v0.1.21-beta.1`. La stable reprend cette bêta sans changement fonctionnel.

**Mise à jour :** installez `v0.1.21` via HACS, redémarrez Home Assistant et rechargez le tableau de bord. En YAML manuel, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.21` dans l’unique déclaration.

---

**Full square music artwork is fetched automatically.** Compatible tracks use the 360 × 360 size already supported by the Tracearr proxy. Thanks to the Tracearr maintainer for pointing out that only the height needed to change. No additional settings are needed; movie and TV posters are unchanged.

According to the source history, the proxy accepts versioned square requests starting with **Tracearr 2.9.0**. The proxy code was tested in isolation on 2.9.0, 3.2.1 and 3.3.0, not on every intermediate release. If an incompatible version rejects the square size, as 2.8.3 does, the integration fetches the original portrait instead.

The Tracearr HA maintainer confirmed that square artwork works on their own Home Assistant installation with `v0.1.21-beta.1`. This stable release makes no functional changes to that beta.

**Upgrade:** install `v0.1.21` from HACS, restart Home Assistant and refresh the dashboard. If you manage Lovelace resources in YAML, use `/tracearr_ha/tracearr-card.js?v=0.1.21` in the single declaration.

## 0.1.21-beta.1 — Préversion de test / Testing pre-release

**La stable recommandée reste `v0.1.20`.** Pour les pistes compatibles, les cartes récupèrent la véritable pochette carrée (360 × 360) au lieu du portrait recadré. Comme l’a indiqué le mainteneur de Tracearr, cette taille est déjà prise en charge par son proxy : les requêtes carrées versionnées sont acceptées à partir de Tracearr **2.9.0**, d’après l’historique du code et les versions vérifiées. Si une ancienne version refuse la taille carrée, le portrait d’origine est demandé automatiquement. Aucun réglage n’est nécessaire ; les affiches des films et séries restent inchangées.

**Vérification :** le code du proxy a été exécuté localement sur Tracearr 2.8.3, 2.9.0, 3.2.1 et 3.3.0, avec des serveurs médias simulés. Les détails sur les quatre bords de la pochette sont conservés avec le format carré. Aucun serveur Tracearr complet ni environnement de production n’a été testé.

**HACS :** dans **HACS → Tracearr HA → ⋮ → Retélécharger**, affichez les préversions si nécessaire et sélectionnez **`v0.1.21-beta.1`**. Redémarrez Home Assistant et rechargez le tableau de bord. En YAML manuel, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.21-beta.1` dans l’unique déclaration. Pour revenir à la stable, choisissez `v0.1.20` dans le même menu et restaurez `?v=0.1.20` en YAML.

---

**`v0.1.20` remains the recommended stable release.** For compatible music tracks, the cards fetch the actual square cover (360 × 360) rather than a cropped portrait. As the Tracearr maintainer pointed out, the proxy already supports this size: versioned square requests are accepted starting with Tracearr **2.9.0**, based on source history and the versions checked. If an older release rejects the square size, the original portrait is fetched automatically. No settings are needed; movie and TV posters are unchanged.

**Verification:** the proxy code was run locally from Tracearr 2.8.3, 2.9.0, 3.2.1 and 3.3.0, using simulated media servers. All four edge markers on the test cover were preserved in the square image. No full Tracearr server or production environment was tested.

**HACS:** open **HACS → Tracearr HA → ⋮ → Redownload**, show pre-releases if needed, and choose **`v0.1.21-beta.1`**. Restart Home Assistant and refresh the dashboard. With manual YAML resources, use `/tracearr_ha/tracearr-card.js?v=0.1.21-beta.1` in the single declaration. To roll back, select `v0.1.20` in the same menu and restore `?v=0.1.20` in YAML.

## 0.1.20 — Version stable / Stable release

**Un nouvel éditeur Lovelace et des badges plus faciles à personnaliser.** Cette version reprend la bêta 3 validée par le mainteneur sur son Home Assistant, sans changement fonctionnel.

- **Éditeur graphique :** un accueil pour les réglages essentiels et huit catégories pour les détails. Choix visuel Liste/Carrousel avec engrenage indépendant, sélecteurs de lecture et d’instance clarifiés, visibilité et ordre dans la même liste (glisser-déposer ou flèches). Engrenages pour les badges d’en-tête, métadonnées par média, détails du flux regroupés et menu Réseau simplifié. Lignes plus compactes et couleurs réglables par carré de couleur ou saisie HEX.
- **Badges :** un style commun ou indépendant pour les trois familles — en-tête, badges techniques, indicateurs de transcodage. Cinq styles : Classique, Premium, Cinéma, Minimaliste et Technique. Premium harmonisé pour les nouvelles cartes créées graphiquement ; les cartes existantes gardent leur apparence. Les indicateurs audio/vidéo restent en haut à droite ; l’éclair horizontal signale les transformations confirmées dans les comparaisons harmonisées.
- **Transcodage et audio :** Destination seule ou Source → destination, cette dernière par défaut à la création graphique. Sans clé explicite, la présentation historique est conservée. Le format spécifique (Atmos, DTS:X) et le codec (OPUS, AAC, TrueHD…) peuvent être séparés, indépendamment du conteneur. Les nouvelles cartes graphiques adoptent la séparation ; les anciennes gardent le repli historique jusqu’à une action audio explicite, par groupe de médias. Une même destination n’est pas répétée. Le débit musical peut être déplacé ; `compact` reste disponible en YAML.
- **Compatibilité :** préservation de l’ordre et des valeurs inconnues des filtres, des alias, avatars, exceptions réseau et anciens compteurs de transcodage. Parcours Lovelace vérifiés sur **Home Assistant 2025.6.0 et 2026.11.3**.

**Mise à jour :** installez `v0.1.20` via HACS, redémarrez puis rechargez le tableau de bord. En YAML manuel, mettez `?v=0.1.20` dans l’unique ressource. Sur Core 2025.6.0, si le sélecteur d’entité n’apparaît pas à froid, utilisez la saisie d’ID. La vignette de style d’en-tête est générique ; une clé littérale `__proto__` peut provoquer une fausse alerte après sauvegarde, sans perte constatée. Voir [le guide des cartes](https://github.com/Moosketair/home-assistant-tracearr/blob/v0.1.20/docs/CONFIGURATION.md).

---

**A redesigned Lovelace editor and more flexible badges.** This release is functionally identical to beta 3, tested by the maintainer on their Home Assistant.

- **Visual editor:** essential settings on the home page and eight detailed categories. Visual List/Carousel choice with separate settings gear, clearer stream and instance selectors, and combined visibility and ordering by drag and drop or arrow buttons. Header badge gears, per-media metadata, consolidated stream details and simpler Network settings. Denser rows, filled color swatches and editable HEX values.
- **Badge styles:** choose Classic, Premium, Cinema, Minimal or Technical for all three families together or separately: header, technical, and transcode indicators. Harmonized Premium is the default for new cards created visually; existing cards keep their appearance. Audio/video indicators remain at the top right; a horizontal lightning arrow marks confirmed conversions in harmonized comparisons.
- **Transcoding and audio:** Destination only or Source → destination (the default for newly created visual cards). Omit the YAML key to preserve historical presentation. Specific audio formats (Atmos, DTS:X), codecs (OPUS, AAC, TrueHD…) and containers can be shown independently. New visual cards start with strict separation; existing cards keep their fallback until an explicit audio edit for the relevant media group. Shared destinations are not repeated. Music bitrate can be reordered; `compact` is still supported in YAML.
- **Compatibility:** preserves media filter order and unknown values, aliases, avatars, network overrides and legacy transcode counters. Lovelace flows verified on **Home Assistant 2025.6.0 and 2026.11.3**.

**Upgrade:** install `v0.1.20` from HACS, restart Home Assistant and reload the dashboard. For a manual YAML resource, use `?v=0.1.20` in the single declaration. On Core 2025.6.0, enter the entity ID manually if the native picker is not loaded. The header style thumbnail is generic; a literal `__proto__` key may cause a false unsaved warning, with no data loss observed.

## 0.1.20-beta.3 — Préversion de test / Testing pre-release

**La stable recommandée reste `v0.1.19`.** Le symbole de configuration a été redessiné pour être plus lisible sur ordinateur et téléphone, pour le carrousel et les badges d’en-tête. Dimensions des boutons, navigation et réglages inchangés. La séparation OPUS/ATMOS de la bêta 2 est inchangée et vérifiée sur données de test ; les essais personnels du mainteneur restent à faire avant une promotion stable.

Dans HACS, retéléchargez `v0.1.20-beta.3`, redémarrez Home Assistant et rechargez le tableau de bord. Pour une ressource YAML manuelle, remplacez le suffixe de l’unique module par `?v=0.1.20-beta.3`.

**`v0.1.19` remains the recommended stable release.** The settings icon has been redrawn for better legibility on desktop and phone, for carousel and header badge settings. Button dimensions, navigation and settings are unchanged. Beta 2's OPUS/ATMOS separation is unchanged and verified on test fixtures; the maintainer's hands-on tests are still pending before a stable release.

In HACS, redownload `v0.1.20-beta.3`, restart Home Assistant and reload the dashboard. For a manual YAML resource, replace the sole module's cache suffix with `?v=0.1.20-beta.3`.

## 0.1.20-beta.2 — Préversion de test / Testing pre-release

**Bêta pour essais volontaires. `v0.1.19` reste la stable recommandée.**

- L’engrenage du carrousel est indépendant de la miniature. Les actions des listes sont alignées et les lignes plus denses, avec des cibles plus grandes au tactile. Des séparations distinguent notamment les badges d’en-tête de leurs réglages communs.
- Chaque couleur se choisit depuis un carré rempli ou se saisit en HEX. La palette libre, les couleurs héritées et les couleurs des valeurs non positives sont conservées.
- **Format audio** distingue Atmos ou DTS:X de **Codec audio** (OPUS, AAC, FLAC…). Ainsi, désactiver Codec audio ne laisse plus OPUS s’afficher comme format après activation de la séparation. Le conteneur reste indépendant. Pour les anciennes cartes, le comportement ne change qu’à la modification d’une des deux cases ou à l’activation explicite de la séparation, par groupe de médias. Les nouvelles cartes créées graphiquement utilisent la séparation d’emblée.

**Essais :** sauvegardez vos cartes avant de sélectionner `v0.1.20-beta.2` dans HACS → Tracearr HA → Retélécharger → Choisir une autre version. Redémarrez HA et rechargez le tableau de bord. En YAML, utilisez `?v=0.1.20-beta.2` dans l’unique ressource. Pour revenir à `v0.1.19`, retéléchargez-la et restaurez `?v=0.1.19` ; elle ignore `audio_separation` et le positionnement du débit musical. Les [limites de la bêta 1](#0120-beta1--préversion-de-test--testing-pre-release) restent applicables.

---

**Opt-in testing pre-release. `v0.1.19` remains the recommended stable release.**

- The carousel settings gear is separate from the layout selector. List actions use matching buttons, with denser rows and larger touch targets. Section dividers separate related settings, including header badges and their shared options.
- Colors can be picked from a filled swatch or entered as HEX. Free color selection, inheritance and non-positive value colors are unchanged.
- **Audio format** distinguishes Atmos or DTS:X from **Audio codec** (OPUS, AAC, FLAC…). With separation active, turning Audio codec off no longer leaves OPUS as a fallback format. The container remains independent. Existing cards switch only when an audio checkbox is edited or separation is explicitly enabled, independently for Movies/TV and Music. Newly created visual cards use the split by default.

**Testing:** back up your Lovelace cards, select `v0.1.20-beta.2` under HACS → Tracearr HA → Redownload → Choose another version, restart HA and reload the dashboard. Use `?v=0.1.20-beta.2` for a manual YAML resource. To roll back, reinstall `v0.1.19` and restore `?v=0.1.19`; stable ignores `audio_separation` and music bitrate placement. [Beta 1 limitations](#0120-beta1--préversion-de-test--testing-pre-release) still apply.

## 0.1.20-beta.1 — Préversion de test / Testing pre-release

**Bêta destinée aux essais volontaires et aux retours utilisateurs. La stable recommandée reste `v0.1.19`.**

- **Éditeur graphique :** un accueil avec les réglages essentiels et huit catégories pour les détails. Sélecteur visuel Liste/Carrousel, engrenage du carrousel, choix des lectures clarifié. Visibilité et ordre réunis, avec glisser-déposer ou flèches. Chaque badge d’en-tête a son engrenage. Métadonnées par média (Films, Séries, Musique), détails du flux regroupés et menu Réseau simplifié.
- **Badges :** harmonisation de l’en-tête, des badges techniques et des indicateurs audio/vidéo, avec cinq styles communs ou indépendants : Classique, Premium, Cinéma, Minimaliste et Technique. Premium harmonisé par défaut uniquement pour les nouvelles cartes créées graphiquement ; les anciennes gardent leur présentation. Indicateurs audio/vidéo graphiques en haut à droite et nouvel éclair horizontal pour les conversions confirmées comparables.
- **Réglages techniques :** mode Destination seule ou Source → destination (défaut des nouvelles cartes graphiques). Sans clé YAML explicite, le comportement historique est conservé. Débit musical repositionnable ; `compact` reste compatible en YAML, mais n’est plus proposé dans l’éditeur.
- **Compatibilité :** préservation des clés et valeurs YAML existantes, de l’ordre et des valeurs inconnues des filtres, des alias, avatars et exceptions réseau, et des anciens compteurs de transcodage. Parcours vérifiés sur Home Assistant **2025.6.0** et **2026.11.3**.

**Limites connues :** sur Core 2025.6.0, le sélecteur d’entité natif peut manquer à froid, comme en stable ; utilisez la saisie manuelle de l’ID. Sur une configuration atypique contenant une propriété littérale `__proto__`, HA peut signaler des modifications non enregistrées après une sauvegarde réussie (aucune perte constatée). La vignette d’en-tête utilise un exemple générique sans effet sur la carte sauvegardée.

**HACS :** sauvegardez vos configurations Lovelace, puis dans **HACS → Tracearr HA → ⋮ → Retélécharger**, affichez les préversions si nécessaire et sélectionnez **`v0.1.20-beta.1`**. Redémarrez HA et rechargez le tableau de bord. En YAML manuel, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.20-beta.1` dans l’unique déclaration. Pour revenir à `v0.1.19`, sélectionnez-la dans le même menu, redémarrez et restaurez `?v=0.1.19` en YAML. La stable ignore la position personnalisée du débit musical ; pour conserver « aucun média », utilisez `filter_media_types: []` plutôt qu’une liste de valeurs inconnues seule.

---

**Opt-in beta for testing and feedback. `v0.1.19` remains the recommended stable release.**

- **Visual editor:** a home page for essential settings and eight detailed categories. Visual List/Carousel selector, a carousel settings gear, clearer stream selection, and combined visibility and ordering with drag-and-drop or arrow buttons. Header badges have individual settings gears. Metadata is organized by Movies, TV Shows and Music, stream details are grouped together, and the Network menu is simpler.
- **Badge styles:** choose Classic, Premium, Cinema, Minimal or Technical for all three families together or separately: header, technical, and audio/video indicators. Harmonized Premium is the default only for new cards created in the visual editor; existing cards retain their appearance. Audio/video status remains icon-only at the top right. Confirmed comparable conversions use a new horizontal lightning arrow.
- **Technical options:** Destination only or Source → destination (the default for newly created visual cards). Omitting the YAML key keeps the historical behavior. The music bitrate can be repositioned. `compact` is still supported in YAML but is no longer exposed in the visual editor.
- **Compatibility:** preserves existing YAML keys and values, raw media filter order and unknown entries, aliases, avatars, network exceptions, and legacy transcoding counters. Verified on Home Assistant **2025.6.0** and **2026.11.3**.

**Known limitations:** on Core 2025.6.0 the native entity picker may be absent on a fresh dashboard, as on stable; enter the entity ID manually. With an unusual literal `__proto__` mapping key, HA may show an unsaved changes warning after a successful save; no data loss was observed. The generic header style thumbnail does not affect the saved card.

**HACS:** back up your Lovelace configuration, then open **HACS → Tracearr HA → ⋮ → Redownload**, show pre-releases if needed, and choose **`v0.1.20-beta.1`**. Restart HA and refresh the dashboard. With manual YAML resources, use `/tracearr_ha/tracearr-card.js?v=0.1.20-beta.1` in the single declaration. To roll back, select `v0.1.19`, restart and restore `?v=0.1.19` in YAML. Stable does not recognize custom music bitrate placement; use `filter_media_types: []` to explicitly show no media on stable.

## 0.1.19 — 2026-11-28

**Des films, des séries et de la musique sur le même tableau de bord Home Assistant.** Cette version stable reprend la bêta validée via HACS, sans changement fonctionnel depuis celle-ci.

### Lectures musicales

- Les pistes de **Plex, Jellyfin et Emby** remontées par Tracearr s’affichent automatiquement dans les deux cartes Lovelace existantes : liste, carrousel ou lecture individuelle. Films, séries et morceaux peuvent cohabiter.
- Les pochettes sont carrées : une source non carrée est recadrée au centre, une source carrée est affichée entière, y compris si Tracearr en fournit à l’avenir. Les affiches vidéo restent verticales.
- Choisissez la visibilité et l’ordre du titre, de l’artiste, de l’album, de l’année et des numéros de piste et de disque. La progression et le temps restant restent visibles selon vos réglages ; la pause est signalée sans estimer d’heure de fin musicale.
- Les cinq styles de badges couvrent le format, le codec, la fréquence d’échantillonnage et les canaux audio. Le débit audio détaillé et le conteneur sont facultatifs. Pour les transcodages confirmés, affichez par exemple **FLAC → AAC** ou seulement **AAC**.

### Filtres et personnalisation

- Combinez **Films, Séries, Musique et Autres médias** avec les filtres existants, par exemple pour créer une liste réservée aux pistes musicales. Sans réglage, toutes les catégories restent incluses ; une sélection explicitement vide n’en affiche aucune.
- Les choix de visibilité et d’ordre des métadonnées et badges sont propres à chaque carte et persistent dans Lovelace comme en YAML. Les anciennes configurations restent compatibles ; aucun nouveau capteur ni compteur musical. Les statistiques globales restent indépendantes des filtres de carte.

### Fiabilité

- La réconciliation REST/SSE distingue mieux les lectures successives sous un même identifiant, réduit le risque de réapparition d’une lecture explicitement arrêtée et préserve les enrichissements du même média.
- L’horloge musicale se recale sur le nouveau morceau lorsqu’un changement est établi. Les pochettes musicales sont liées à leur référence par une révision SHA‑256.
- Un débit négatif est traité comme inconnu. Un indicateur vidéo ne suffit plus à classer une piste musicale comme un transcodage vidéo.

**Limites :** une image déjà recadrée par Tracearr ne peut pas être reconstituée, et l’artiste transmis peut être celui de l’album plutôt que celui du morceau. La profondeur de bits, les codecs ambigus et les mesures audio de sortie non confirmées ne sont pas déduits. Aucune propriété Hi‑Res ni garantie lossless n’est affirmée. Voir le [guide des réglages musicaux](https://github.com/Moosketair/home-assistant-tracearr/blob/v0.1.19/docs/CONFIGURATION.md#types-de-m%C3%A9dias-et-r%C3%A9glages-musicaux).

**Mise à jour :** installez `v0.1.19` via HACS, redémarrez Home Assistant et rechargez le tableau de bord sans recréer l’entrée ni les cartes. En stockage, le module existant est actualisé automatiquement. En YAML, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.19` dans l’unique déclaration, y compris en venant de la bêta.

## 0.1.19-beta.1 — Préversion de test

**La stable recommandée reste `v0.1.18`.** Cette préversion est destinée aux essais volontaires via HACS.

### Lectures musicales

- Les pistes de **Plex, Jellyfin et Emby** remontées par Tracearr s’affichent automatiquement dans les deux cartes existantes : liste, carrousel ou lecture individuelle. Films, séries et musique peuvent cohabiter.
- Pochettes carrées avec recadrage centré des images non carrées, sans modifier les affiches vidéo. Titre, artiste, album, année et numéros de piste et de disque sont configurables. Les cartes affichent la progression, le temps restant et la pause, sans estimation de fin musicale.
- Les cinq styles de badges techniques s’appliquent à la musique : format, codec, fréquence d’échantillonnage et canaux selon les données reçues ; débit audio détaillé et conteneur facultatifs. Un transcodage audio confirmé peut afficher la comparaison **FLAC → AAC** ou la destination seule.

### Filtres et personnalisation

- Les catégories **Films, Séries, Musique et Autres médias** se combinent avec les filtres existants. Toutes sont incluses par défaut ; une sélection vide n’affiche aucune lecture.
- La visibilité et l’ordre des métadonnées et badges musicaux sont réglables par carte et conservés dans Lovelace et en YAML. Aucun nouveau compteur ou capteur ; les capteurs globaux restent indépendants des filtres.

### Fiabilité générale

- La réconciliation REST/SSE isole mieux les lectures successives sous le même identifiant, protège contre la réapparition de lectures explicitement arrêtées et conserve les enrichissements encore valides du même média.
- La progression musicale se recale lors d’un changement de morceau établi. Les illustrations musicales sont liées à leur référence par une révision SHA‑256.
- Les débits négatifs sont traités comme inconnus ; un indicateur vidéo ne fait plus classer une piste musicale comme un transcodage vidéo.

**Limites :** Tracearr peut fournir une image déjà recadrée en amont ; les bords perdus ne peuvent pas être restaurés. L’artiste peut être celui de l’album. La profondeur de bits, la fréquence ou le débit audio de sortie et les codecs ambigus ne sont pas déduits ; aucune garantie Hi‑Res ou lossless n’est affichée. Voir le [guide musical](docs/CONFIGURATION.md#types-de-médias-et-réglages-musicaux) et le [rapport de recette](docs/RECETTE_6C6A.md).

### Installer la bêta ou revenir à v0.1.18

1. Après sauvegarde, ouvrez **HACS → Tracearr HA**, actualisez les informations du dépôt et affichez les préversions si nécessaire. Sélectionnez exactement **`v0.1.19-beta.1`**.
2. Redémarrez Home Assistant et actualisez le tableau de bord. Ne recréez ni l’entrée ni les cartes. En stockage, la ressource existante est actualisée automatiquement ; en YAML, modifiez l’unique déclaration en `/tracearr_ha/tracearr-card.js?v=0.1.19-beta.1`.
3. Pour revenir à **`v0.1.18`**, retéléchargez-la via HACS, redémarrez et actualisez le tableau de bord. En YAML, restaurez `?v=0.1.18`. Les réglages musicaux propres à la bêta n’ont pas d’effet sur la stable.

## 0.1.18 — 2026-11-27

**Des cartes plus lisibles, qui s’adaptent au contenu et laissent choisir les détails à afficher.**

- **Pause et bandeau :** le temps restant reste visible à gauche, « En pause » s’affiche à droite et l’estimation de fin est recalculée à la reprise. Chaque badge du bandeau peut avoir sa propre couleur normale, indépendamment de sa couleur à zéro.
- **Badges techniques :** cinq styles — Classique, Premium, Cinéma, Minimaliste et Technique — avec aperçu, couleurs par format, visibilité et ordre configurables, et dispositions compacte ou séparée. **Classique reste le style par défaut** pour préserver le rendu des configurations existantes.
- **Transcodage :** affichez la **Destination uniquement** ou comparez **Source → destination**. Les destinations inconnues ne sont pas inventées. Le format audio utilise le codec si nécessaire : **ATMOS → AAC** reste visible même sans le badge Codec audio. Les deux catégories ne répètent pas la même information ; les canaux restent indépendants.
- **Lovelace Sections :** la hauteur s’ajuste au contenu, jusqu’à une seule ligne native pour le bandeau lorsqu’il tient. Les tailles explicitement enregistrées restent prioritaires.
- **Documentation :** README réorganisé, aperçus des cartes et des styles, guide de configuration et prérequis plus faciles à retrouver.

**Mise à jour :** installez `v0.1.18` via HACS, puis redémarrez Home Assistant et actualisez le tableau de bord. Ne recréez ni l’entrée ni les cartes. En stockage, la ressource Lovelace existante est actualisée automatiquement ; en YAML, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.18`, y compris en venant d’une bêta.

## 0.1.18-beta.3 — Préversion de test

Cette bêta complète les badges audio de `v0.1.18-beta.2`. **La version stable recommandée reste `v0.1.17`.**

- **Format audio** privilégie le format spécifique, sinon le codec connu. Même si **Codec audio** est désactivé, la comparaison affiche **ATMOS → AAC** et le mode **Destination uniquement** affiche **AAC**.
- Quand les deux catégories sont activées, le format et le codec ne sont pas répétés. Les canaux audio restent réglables séparément.
- Les caractéristiques vidéo et le rendu Classique historique restent inchangés. Aucune destination inconnue n’est déduite.

### Installer la bêta 3 ou revenir à la stable

1. Après sauvegarde, ouvrez **HACS → Tracearr HA**, actualisez les informations du dépôt et affichez les préversions si nécessaire. Sélectionnez exactement **`v0.1.18-beta.3`**.
2. Redémarrez Home Assistant et actualisez le tableau de bord sans recréer l’entrée ni les cartes. En stockage, la ressource Lovelace existante est actualisée automatiquement. En YAML, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.18-beta.3`.
3. Pour revenir à la stable, retéléchargez **`v0.1.17`** via HACS, redémarrez et actualisez le tableau de bord. En YAML, restaurez `?v=0.1.17`.

## 0.1.18-beta.2 — Préversion de test

Cette bêta corrige les badges techniques de `v0.1.18-beta.1`. **La version stable recommandée reste `v0.1.17`.**

- **Destination uniquement** n’affiche plus les formats source comme des caractéristiques du flux transcodé. Les valeurs de destination inconnues ou ambiguës sont omises, pas inventées.
- **Source → destination** affiche une transition seulement entre valeurs connues et différentes. Par exemple, **ATMOS → AAC** remplace les badges redondants si les deux catégories sont visibles ; masquer le codec ne fait pas réapparaître AAC ailleurs.
- Le style **Technique** affiche des libellés secondaires plus courts, avec les détails complets dans les infobulles lorsque disponibles.
- La règle est commune à la vidéo, à l’audio et au conteneur. Les caractéristiques des pistes lues directement ou copiées sont conservées ; les options de visibilité restent respectées.

### Installer la bêta 2 ou revenir à la stable

1. Après sauvegarde, ouvrez **HACS → Tracearr HA**. Actualisez les informations du dépôt et activez les préversions si nécessaire. Téléchargez ou retéléchargez exactement **`v0.1.18-beta.2`**.
2. Redémarrez Home Assistant et actualisez le tableau de bord sans recréer l’entrée ni les cartes. En mode ressource YAML, remplacez la version dans l’URL par `/tracearr_ha/tracearr-card.js?v=0.1.18-beta.2`. En stockage, la ressource existante est actualisée automatiquement.
3. Pour revenir à la stable, retéléchargez **`v0.1.17`** dans HACS, redémarrez et actualisez le tableau de bord. En YAML, restaurez `?v=0.1.17`.

## 0.1.18-beta.1 — Préversion de test

Cette bêta est destinée aux essais volontaires. **La version stable recommandée reste `v0.1.17`.**

- Les deux cartes gardent le temps restant à gauche et affichent « En pause » à droite à la place de l’heure de fin, recalculée à la reprise.
- La couleur normale des badges du bandeau peut être réglée badge par badge, indépendamment de la couleur à zéro, avec retour possible à la palette d’origine.
- Les panneaux proposent cinq styles de badges techniques : **Classique**, **Premium**, **Cinéma**, **Minimaliste** et **Technique**. Le style **Classique reste le défaut** pour préserver l’apparence des configurations existantes.
- L’éditeur permet de prévisualiser la disposition compacte ou séparée et de régler les couleurs par format, la visibilité et l’ordre des informations. Pour un transcodage, affichez la destination seule ou la comparaison source → destination, selon les données disponibles.
- Dans Sections, les cartes s’ajustent désormais à leur contenu par défaut. Un bandeau seul tient sur une ligne native quand son contenu le permet, sans modifier les tailles de carte enregistrées.
- Le style Technique ajoute de courtes descriptions de formats. Si la destination est inconnue, la valeur source est affichée sans suffixe ni flèche ; la précision reste disponible dans l’infobulle.
- Le README et le guide utilisateur sont réorganisés : aperçus des cartes, installation, compatibilité et exemples de configuration plus faciles à retrouver.

### Installer la bêta ou revenir à la stable

1. Faites une sauvegarde Home Assistant. Dans **HACS → Tracearr HA**, actualisez les informations du dépôt si la bêta n’apparaît pas et activez l’affichage des préversions si l’option est proposée.
2. Choisissez **Télécharger** ou **Retélécharger**, puis sélectionnez exactement `v0.1.18-beta.1`. Redémarrez Home Assistant et actualisez le tableau de bord ; ne recréez ni l’entrée ni les cartes. En stockage, la ressource Lovelace existante est actualisée automatiquement. En mode ressources YAML, remplacez son URL par `/tracearr_ha/tracearr-card.js?v=0.1.18-beta.1`.
3. Pour revenir à **`v0.1.17`**, retéléchargez cette version depuis le même sélecteur, redémarrez Home Assistant, puis actualisez le tableau de bord. En YAML, restaurez `?v=0.1.17`. Désactivez l’affichage des préversions si vous ne souhaitez plus les tester.

## 0.1.17 — 2026-11-26

- Les cartes reçoivent à nouveau les mises à jour WebSocket après le rechargement d’une entrée. Le flux SSE tolère les trames atypiques et la récupération REST prend le relais si le flux cesse de fonctionner.
- Un rafraîchissement REST préserve les changements SSE reçus en parallèle. Une réponse REST inexploitable ne remplace pas le dernier état fiable. Le proxy d’images attend le contenu complet avant de le servir.
- En cas de refus de la clé API, Home Assistant permet de la remplacer sans recréer l’intégration, ni perdre ses entités ou options. La nouvelle clé est vérifiée avant d’être enregistrée.
- Lors d’une panne complète de Tracearr, les cartes signalent les données périmées et figent les temps de lecture jusqu’au prochain snapshot fiable.
- Les en-têtes et les panneaux affichent des débits LAN/WAN cohérents, sans déplacer le carrousel. L’éditeur JSON conserve les règles « Non classé ».
- Les badges sont plus lisibles sur les cartes étroites et leur clignotement ne redémarre plus à chaque mise à jour. Le carrousel se pilote au clavier ; les cartes nettoient les abonnements et horloges inutilisés.
- La documentation précise les routes de l’API Tracearr nécessaires et le ciblage d’un compte dans la carte individuelle.

**Mise à jour :** installez `v0.1.17` via HACS, puis redémarrez Home Assistant et actualisez le dashboard. Ne recréez ni l’entrée ni les cartes. En mode Lovelace stockage, la ressource existante est actualisée automatiquement ; en mode YAML, utilisez `/tracearr_ha/tracearr-card.js?v=0.1.17`, y compris si vous venez de la bêta.

## 0.1.17-beta.1 — Préversion de test

Cette bêta est destinée à valider l’installation et la mise à niveau via HACS. **La version recommandée hors test reste `v0.1.16`.**

### Ce qui change depuis `v0.1.16`

- **Connexions plus fiables :** les cartes continuent de recevoir les mises à jour WebSocket après rechargement d’une entrée. Les trames SSE atypiques ne coupent plus le flux ; si le flux cesse de fonctionner, la récupération REST continue.
- **Données REST/SSE cohérentes :** un rafraîchissement REST n’écrase plus les changements SSE reçus pendant ce rafraîchissement. Une réponse REST inexploitable ne remplace pas les données valides.
- **Images :** le proxy attend l’image complète avant de la servir, au lieu de livrer un contenu tronqué.
- **Réauthentification native :** si la clé API est refusée, Home Assistant permet de la remplacer sans recréer l’intégration ni perdre ses entités ou options. La clé de remplacement est vérifiée sur un snapshot exploitable avant son enregistrement.
- **Panne complète de Tracearr :** les cartes signalent que les données sont périmées et figent les temps de lecture, puis reprennent à partir du prochain snapshot fiable.
- **Débits LAN/WAN :** en-têtes et panneaux se mettent à jour ensemble, sans déplacer le carrousel. L’éditeur JSON conserve les règles « Non classé ».
- **Cartes et badges :** meilleure adaptation aux cartes étroites, navigation du carrousel au clavier, clignotement continu pendant les mises à jour et nettoyage des horloges et abonnements inutilisés.
- **Documentation :** routes requises de l’API Tracearr et sélection d’un compte dans une carte individuelle clarifiées.

### Installer ou revenir à la stable

1. Faites une sauvegarde Home Assistant. Dans **HACS → Tracearr HA**, ouvrez le menu **⋮** et sélectionnez **Mettre à jour les informations** si la bêta n’apparaît pas. Activez l’affichage des versions bêta sur cette fiche si l’option est proposée.
2. Choisissez **Télécharger** ou **Retélécharger**, puis sélectionnez précisément `v0.1.17-beta.1` dans le sélecteur de versions. Redémarrez Home Assistant, puis actualisez le tableau de bord. En mode ressources Lovelace YAML, remplacez manuellement la clé de cache par `?v=0.1.17-beta.1`. En mode stockage, la ressource existante est actualisée automatiquement.
3. Pour **revenir à `v0.1.16`**, retéléchargez cette version via le même sélecteur, sans supprimer l’entrée Tracearr. Redémarrez Home Assistant et actualisez le tableau de bord ; en mode ressources YAML, restaurez `?v=0.1.16`. Désactivez ensuite l’affichage des bêtas si vous ne souhaitez plus les tester.

## 0.1.16 — 2026-11-05

- Badge centré à largeur intrinsèque : la colonne du centre utilise `max-content` plutôt qu'un tiers fixe de l'en-tête ; les deux colonnes latérales se partagent le reste, conservant le badge au milieu.
- Suppression du passage systématique du groupe central sur une seconde ligne sous 440 px. Sur les cartes très étroites (moins de 260 px), un retour à la ligne reste possible pour conserver la lisibilité.
- Aucun changement des réglages enregistrés ; tests de régression responsive ajoutés.

## 0.1.15 — 2026-11-05

- Correction de l'alignement central des badges : trois colonnes de largeur égale lorsque le centre est utilisé, avec badge central étiré et contenu centré.
- Sur les écrans étroits, le groupe central dispose d'une ligne centrée tandis que les groupes gauche/droite conservent leur disposition compacte.
- Aucun changement des réglages enregistrés ; les personnalisations et anciennes cartes restent compatibles.

## 0.1.14 — 2026-11-05

### Affichage et personnalisation

- Fond « cinéma » utilisant l'affiche floutée derrière chaque lecture, avec intensité et assombrissement réglables. Repli vers un fond sombre si l'affiche manque.
- Liseré coloré suivant les angles arrondis de la sous-carte, avec épaisseur réglable, ancien trait droit ou masquage.
- Taille des affiches configurable entre 50 et 200 % dans les cartes groupées et individuelles, mode compact inclus.
- Alignement indépendant **gauche, centre ou droite** de chaque badge Tracearr et Home Assistant ; aucun espace réservé aux groupes vides sur mobile.
- Personnalisation de chaque statistique Tracearr (nom, icône, affichage à zéro, clignotement, durée et couleur), en complément des paramètres globaux.

### Images et fiabilité

- Application immédiate des URL signées aux affiches, sans reconstruire le carrousel.
- Jusqu'à trois nouvelles tentatives après un échec de chargement (2 s, 5 s, 15 s), avec élément de remplacement.
- Proxy d'images amélioré : négociation des formats, délai porté à 20 s, taille maximale de 8 Mo et contrôle du type de contenu.
- Configurations existantes conservées par défaut et ajout de tests de non-régression.

## Préversions de 0.1.14 — historique conservé

### 0.1.14b4 — 2026-11-05

- Préversion validée avec l'alignement mobile corrigé et toutes les options de personnalisation de b2.
- Nouvelle branche/tag créés pour éviter la mauvaise cible Git du tag b3.

### 0.1.14b3 — 2026-11-05

- Correction prévue : supprimer les colonnes de badges vides et éviter deux lignes inutiles sur mobile.
- **Incident de publication :** le tag Git publié `v0.1.14b3` pointait par erreur vers le code de b1. La correction effective a été publiée dans b4.

### 0.1.14b2 — 2026-11-05

- Alignement par badge (statistique ou entité HA), séparément à gauche, au centre ou à droite.
- Nouveaux réglages par statistique : nom, icône, masquage si valeur nulle, clignotement et couleur à zéro.

### 0.1.14b1 / préparation initiale de 0.1.14 — 2026-11-05

- Fond cinéma flouté, liseré arrondi, taille des affiches et renforcement de leur chargement.
- Alignement automatique des badges à gauche lorsque le titre est masqué.

## 0.1.13 Alpha (2026-11-04)

- Déplacement du choix Liste/Carrousel dans « Affichage général » pour la carte groupée ; suppression de la catégorie autonome « Disposition ».
- Dans « En-tête et badges → Statistiques Tracearr », retour à de simples cases à cocher pour chaque compteur, sans sous-panneau individuel.
- Aucune modification des valeurs sauvegardées, des autres sections, des capteurs ou de l’icône existante.

## 0.1.12 Alpha (2026-11-04)

- Sélection visuelle du flux de la carte individuelle : session active, utilisateur, serveur, ou lecture la plus récente. La sélection utilisateur reste valable pour les prochaines lectures.
- Suppression du mode grille adaptative (migration automatique des cartes existantes vers la liste verticale).
- Suppression des réglages de taille dans l'éditeur : largeur/hauteur pilotées exclusivement par la mise en page native de Home Assistant Sections.
- Formulaires groupés pour les localisations LAN/WAN par appareil et pour les alias utilisateur ; les valeurs précédemment enregistrées sont automatiquement préremplies et conservées.
- Récupération facultative de jusqu'à 500 lectures historiques pour identifier également les appareils inactifs, en plus des appareils actifs et déjà configurés.
- Éditeur Lovelace réorganisé avec une catégorie Affichage général et des panneaux repliables par badge/compteur dans l'en-tête.
- Aucune modification de l'icône validée, des réglages existants d'avatars ni des capteurs API.

## 0.1.11 Alpha (2026-11-04)

- Remplacement de l’icône locale de l’intégration par la variante minimaliste validée : maison cyan, bouton lecture et barre de progression. Précision : les deux fichiers livrés (`icon.png` et `icon@2x.png`) sont identiques et mesurent 1254 × 1254 pixels.
- Pas de reprise du logo officiel Tracearr ni du logo protégé Home Assistant.
- Documentation du problème connu HACS : absence d’icône dans les listes HACS malgré son affichage dans les intégrations Home Assistant.
- Mise à jour de la version et du chargement des ressources. Aucun changement fonctionnel à l’API ni aux cartes.

## 0.1.10 Alpha (2026-11-04)

- Chronomètre : « temps écoulé / temps restant » regroupés à gauche ; « Fin à HH:mm » aligné à droite.
- L'état « En pause » reste visible à côté du temps écoulé ; pas d'heure de fin estimée tant que la lecture est en pause.
- Ajout des validations HACS et hassfest à GitHub Actions, pour préparer une candidature au catalogue HACS.
- Conservation de l'icône indépendante pour le moment : le logo officiel de Tracearr nécessitera une vérification des droits de réutilisation et des marques.

# Historique des versions

## 0.1.8 — Alpha (2026-11-03)

- Horloges écoulée/restante calculées à partir du même nombre entier de secondes, sur une seule mise à jour, pour supprimer les décalages d’arrondi.
- Heure de fin de lecture estimée (HH:mm), masquée lors des pauses et activable indépendamment de la barre.
- Nouvelles icônes originales de clap vidéo et haut-parleur, sans reprendre les fichiers graphiques soumis à attribution.
- Badges d’en-tête : masquage des valeurs à zéro, clignotement au-dessus de zéro avec période réglable, couleur spécifique à zéro et affichage des noms facultatif.
- Par badge d’entité Home Assistant : icône du capteur, nom facultatif, visibilité si valeur positive, animation, durée et couleur à zéro personnalisable.
- Respect de `prefers-reduced-motion` pour ne pas imposer le clignotement.


## 0.1.7 — Alpha (2026-11-03)

- Séparation des interrupteurs « Afficher la saison » et « Afficher le numéro d’épisode », avec maintien de l'ordre personnalisable et des formats `S01E02` / `Saison 1 · Épisode 2`. Compatibilité avec l'ancien réglage `series_show_season_episode`.
- Filtre des badges de débit et du total de débit : Tous, Local ou Distant. La classification s’appuie sur des correspondances explicitement saisies pour les comptes/appareils, car Tracearr v2 ne fournit pas les IP ni le statut LAN/WAN dans `/streams`.
- Badges d’en-tête liés à des entités Home Assistant arbitraires, avec sélecteur natif, nom facultatif, valeur et unité actualisées en direct, jusqu'à 20 badges par carte. Une mise à jour d'un capteur ne reconstruit pas le carrousel.
- Trois comportements en l’absence de flux : message personnalisable, en-tête seul, ou carte complètement masquée. Conservation de l’ancien `hide_empty`.
- Tests JavaScript de migration, affichage et ordre des épisodes, compteurs Home Assistant, réseau non classé, mise à jour du bandeau et états vides.


## 0.1.6 — Alpha (2026-11-03)

- Options séparées pour les titres et les années des films et des séries, le titre de l’épisode et la saison/numéro d’épisode.
- Choix du format de saison/épisode : `S01E02` ou `Saison 1 · Épisode 2`.
- Ordre libre des informations (année incluse) par boutons haut/bas dans l’éditeur graphique, séparément pour films et séries.
- Couleur indépendante des badges de l’en-tête : palette commune, thème Home Assistant, couleurs Plex/Jellyfin/Emby ou couleur personnalisée, avec contraste automatique.
- Correction des changements brusques du carrousel lors de mises à jour SSE des états, débits et métadonnées : mise à jour des cartes en place, sans interrompre le défilement du conteneur.
- Conservation de la lecture affichée si la liste change et que ce flux existe toujours ; intervalle de défilement réinitialisé après les navigations manuelles.
- Nouveaux tests de non-régression pour les ordres, les filtres de visibilité, la palette des badges et la stabilité du carrousel.

## 0.1.5 — Alpha (2026-11-03)

- Correction des oscillations des temps de lecture et du temps restant observées dans les cartes : les positions SSE légèrement en retard ne réinitialisent plus l’horloge toutes les deux secondes.
- Horloge monotone locale pour l’animation à 250 ms, avec synchronisation douce (200 ms maximum par nouvel échantillon), sans retour en arrière durant une lecture normale.
- Détection des déplacements volontaires dans le film (avance/retour de plusieurs secondes) : synchronisation immédiate de la nouvelle position.
- Les reconstructions de la carte préservent l’horloge de chaque session ; mise en pause fige les compteurs et reprise les relance.
- Tests de non-régression avec échantillons SSE irréguliers, mise en pause/reprise et sauts volontaires.


## 0.1.4 — Alpha (2026-11-03)

- Restauration du cadre extérieur natif `ha-card` : fond, bordure, rayon et ombre pilotés par le thème Home Assistant. Les panneaux intérieurs conservent un fond légèrement contrasté, ou transparent au choix.
- Bandeau d’en-tête entièrement désactivable, titre personnalisable et statistiques activables séparément : total des flux, débit total, lectures directes, en pause, transcodage vidéo seul/audio seul/les deux, total des transcodages et nombre de flux par serveur.
- Les statistiques d’en-tête correspondent aux flux réellement affichés après application des filtres, y compris pour les vues d’un seul utilisateur.
- Couleur commune pour la progression, les badges de résolution/débit et les statistiques : thème HA, couleur Plex/Jellyfin/Emby ou couleur hexadécimale personnalisée. Choix automatique de l’écriture blanche ou noire pour maximiser le contraste.
- Affiches centrées verticalement même lorsque le pied d’informations occupe plusieurs lignes ; correction d’une puce de séparation inutile si les codecs sont absents.
- Éditeur visuel regroupé dans des catégories repliables : En-tête et statistiques, Disposition et dimensions, Navigation et carrousel, Contenu de la lecture, Bandeau d’informations du flux, Apparence et couleurs, Filtres et tri, Noms et avatars.
- Migration des anciens réglages `show_counter`, `show_transcodes`, `progress_color_mode`, `progress_custom_color` pour préserver les dashboards existants.
- Nouveaux tests sur le contraste, les métriques, les anciennes configurations, le style de la carte et le regroupement de l’éditeur.

## 0.1.3 — Alpha (2026-11-03)

- Barre de défilement horizontale masquée de façon permanente dans le carrousel.
- Boutons de navigation affichables ou masquables, sans désactiver le glissement tactile.
- Navigation au cliquer-glisser à la souris et au clavier ; option pour désactiver le glissement souris.
- Deux icônes séparées (vidéo et audio) : vert pour lecture directe, orange pour transcodage, gris si indéterminé. Les anciens badges textuels de transcodage par flux disparaissent.
- Lecture en pause : symbole de pause sur l'affiche, « En pause » orange à la place du temps restant, sans assombrir toute la carte.
- Fond des cartes transparent, informations en blanc, taille des polices personnalisable (10 à 28 px).
- Couleur de progression au choix : thème Home Assistant, couleur de serveur ou couleur personnalisée (validation hexadécimale).
- Mise à disposition d'une hauteur explicite et de limites de taille pour permettre le redimensionnement vertical natif dans les dashboards Sections ; la grille native est prioritaire sur la hauteur CSS.
- Tests supplémentaires sur les couleurs, états de pause, dimensionnement et navigation.

## 0.1.2 — Alpha (2026-11-03)

- Correction du défilement automatique : les flux avancent dans l'ordre et reviennent au premier après le dernier, même en cas de mises à jour SSE fréquentes.
- Conservation de la position du carrousel quand seule la progression d'un média change.
- Ajout d'une durée de transition réglable (100 à 3000 ms).
- Ajout de cinq effets : glissement, fondu, zoom, retournement 3D et sans animation.
- Ajout d'un réglage pour masquer la barre de défilement horizontale du carrousel.
- Liseré de couleur adapté au serveur : Plex (jaune/orange), Jellyfin (violet), Emby (vert).
- Documentation GitHub entièrement en français.
- Nouveaux tests JavaScript de navigation, d'animation, de couleurs et d'affichage.

## 0.1.1 — Alpha (2026-11-03)

- Correction du démarrage sur les versions récentes de Home Assistant (`LovelaceData.resource_mode` au lieu de `mode`).
- Maintien de la compatibilité avec les anciennes versions.
- Actualisation de la ressource Lovelace et ajout de tests de non-régression.

## 0.1.0 — Alpha (2026-11-03)

- Première intégration Home Assistant de l'API publique Tracearr v2.
- Connexion SSE unique et synchronisation REST de secours.
- Capteurs de flux actifs, transcodages séparés et disponibilité des serveurs.
- Deux cartes Lovelace : regroupée et individuelle ; liste, grille et carrousel.
- Éditeur visuel, filtres, progression, images, alias et avatars.

**Version Alpha : validation complète sur plusieurs installations Home Assistant encore nécessaire.**
