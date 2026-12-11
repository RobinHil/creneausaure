# Décisions

## D001: Stack applicative identique à la fin des haricots

- Date: 2026-12-09, status: accepted
- Contexte: il faut une page interactive (vues jour et semaine, navigation sur 3 semaines, détail d'un cours) qui reprend la charte et les dinos SVG de la fin des haricots.
- Décision: Bun 1.4.5, Vite 8.4.2, React 19.3.1, TypeScript 7.0.2, Tailwind CSS 4.3.5 (plugin @tailwindcss/vite).
- Alternatives: Preact 11.3.0 (fichier plus léger mais preset Vite peu actif, adaptations des dinos), Astro 7.4 (îles React dans Astro, deux paradigmes pour une page entièrement interactive).
- Conséquences: composants et tokens réutilisables tels quels; bundle React d'environ 60 Ko, acceptable.

## D002: Un seul fichier HTML

- Date: 2026-12-09, status: accepted
- Contexte: StaticCrypt ne chiffre que le HTML; tout JS, CSS ou JSON séparé serait publié en clair.
- Décision: vite-plugin-singlefile 2.3.4 intègre JS, CSS et données dans index.html.
- Alternatives: chiffrer un JSON à part avec du code maison (crypto à maintenir soi-même).
- Conséquences: seuls le manifeste, les icônes et les polices restent publics; ils ne contiennent aucune donnée d'EDT.

## D003: Lecture des flux ICS avec ical.js

- Date: 2026-12-09, status: accepted
- Contexte: les EDT viennent des liens ICS générés sur Zeus; il faut les lire au moment du build.
- Décision: ical.js 2.2.1 (Mozilla, sans dépendance), appelé par un script Bun pendant la tâche CI.
- Alternatives: node-ical 0.27.7 (plus récent mais tire un polyfill Temporal), API Zeus (connexion Microsoft EPITA requise).
- Conséquences: aucun identifiant EPITA stocké; seuls les deux liens ICS sont en secrets.

## D004: Protection par StaticCrypt avec mot de passe mémorisé

- Date: 2026-12-09, status: accepted
- Contexte: GitHub Pages n'a pas d'authentification; le mot de passe doit être tapé une seule fois par appareil.
- Décision: StaticCrypt 3.5.4 avec --remember 0 (sans expiration), sel fixe en secret et gabarit d'écran de mot de passe à la charte.
- Alternatives: Cloudflare Pages + Access (plus solide mais quitte GitHub Pages), dépôt privé (n'empêche pas l'accès au site).
- Conséquences: la sécurité repose sur la longueur du mot de passe; changer le sel ou le mot de passe déconnecte tout le monde.

## D005: Rafraîchissement par GitHub Actions planifié

- Date: 2026-12-09, status: accepted
- Contexte: l'EDT doit être récupéré chaque nuit à 00:30 heure de Paris, sans serveur.
- Décision: workflow avec cron "30 0 * * *" et timezone "Europe/Paris", plus push sur main; échec de Zeus = pas de déploiement, la version précédente reste en ligne; réactivation du workflow par l'API (D016, permission actions: write, sans commit) pour éviter la coupure après 60 jours d'inactivité, compatible avec la protection de main.
- Alternatives: cron en UTC (décalage d'une heure selon la saison), commit mensuel automatique (refusé par la protection de main), réactivation manuelle.
- Conséquences: retard possible de quelques minutes du planificateur GitHub; la page affiche sa date de mise à jour.

## D006: Tests avec Vitest et Playwright

- Date: 2026-12-09, status: accepted
- Contexte: la logique (lecture ICS, fenêtre de 3 semaines, créneaux libres communs) et la page chiffrée doivent être vérifiées.
- Décision: Vitest 5.1.2 pour la logique, Playwright 1.65.2 sur la page compilée en viewports mobile et desktop.
- Alternatives: bun test (moins intégré à Vite), tests manuels seulement.
- Conséquences: des fichiers ICS de test versionnés servent de jeux de données.

## D007: Reprise des dinos de la fin des haricots, tirés au hasard

- Date: 2026-12-09, status: accepted
- Contexte: Robin veut retrouver tous les dinos de la fin des haricots, pas seulement la nouvelle mascotte, placés au hasard.
- Décision: copier `src/components/Dinos.tsx` de RobinHil/la-fin-des-haricots (six espèces) et y ajouter le Créneausaure et l'humeur endormie; un tirage sans doublon par écran à chaque ouverture.
- Alternatives: un dino fixe par classe (identité de classe portée par le dino), redessiner de nouveaux dinos.
- Conséquences: la classe se lit par la position, le libellé et le fond des cartes; le composant est dupliqué et non partagé entre les deux dépôts.

## D008: Formatage avec Prettier, lint avec oxlint

- Date: 2026-12-09, status: accepted
- Contexte: le pack ne fixait pas d'outils de formatage ni de lint; la porte qualité `just check` en a besoin dès le premier commit.
- Décision: oxlint 1.97.0, déjà proposé par le générateur `create-vite` (plugins react, typescript, oxc), et Prettier 3.10.2 pour le formatage. `docs/` et `design/` sont exclus du formatage pour rester tels que livrés.
- Alternatives: Biome 2.6.10 (un seul outil, mais remplace le lint du générateur), oxfmt 0.82.0 (même chaîne qu'oxlint, encore en 0.x).
- Conséquences: deux outils rapides et stables; `just fix` applique les deux.

## D009: Panneau de détail sur l'élément `<dialog>` natif

- Date: 2026-12-09, status: accepted, remplacée par D026 à partir de 64rem, feuille à crans sous 64rem (D032)
- Contexte: le détail d'un cours (#12) doit être modal, se fermer avec Échap ou un clic sur le voile, garder le focus et le rendre à la carte.
- Décision: `<dialog>` ouvert par `showModal()`: couche supérieure, `::backdrop` pour le voile, page derrière inerte et Échap fournis par le navigateur. Seuls la boucle de Tab entre les contrôles du panneau et le retour du focus sur la carte sont codés.
- Alternatives: Radix Dialog ou React Aria (dépendance de plus, compilée dans `index.html`), un `div` avec `role="dialog"` et un piège à focus écrit à la main.
- Conséquences: aucune dépendance; le clic sur le voile se détecte comme un clic sur le `<dialog>` lui-même, d'où une coque sans marge et le contenu dans un bloc intérieur.

## D010: Glissement de jour par un hook tactile maison

- Date: 2026-12-09, status: accepted
- Contexte: sur mobile, la vue jour change de jour par un glissement horizontal (#16) sans gêner le défilement vertical ni celui, horizontal, de la vue semaine.
- Décision: `useSwipe` (`src/lib/useSwipe.ts`) lit `touchstart` et `touchend` sur la vue jour, sans `preventDefault`; un geste compte s'il parcourt au moins 50 px à l'horizontale et deux fois plus qu'à la verticale. La vue semaine n'a pas de gestionnaire.
- Alternatives: react-swipeable ou @use-gesture/react (dépendance compilée dans `index.html` pour un seul geste sans suivi du doigt), Pointer Events avec `touch-action: pan-y` (le navigateur annule le geste dès qu'il défile, et le zoom à deux doigts doit être réautorisé).
- Conséquences: une trentaine de lignes sans dépendance; l'animation du glissement (#25) devra suivre le doigt avec `touchmove` si elle le demande.

## D011: Attente rendue en HTML statique au build

- Date: 2026-12-10, status: accepted
- Contexte: entre le déchiffrement et le montage de React, la page doit peindre des squelettes de cartes et "Ouverture de l'EDT..." avec un dino tiré au hasard (#20), alors qu'aucun code de l'application ne s'exécute encore.
- Décision: `src/components/LoadingScreen.tsx` est rendu par `renderToStaticMarkup` au build (plugin de `vite.config.ts`, `runnerImport` de Vite) et placé dans `#root`; ses sept dinos y sont cachés et un court script en ligne en montre un au hasard. `createRoot().render` remplace ce contenu au premier rendu. Hors build, `bun run dev` garde un `#root` vide.
- Alternatives: copier le balisage et les SVG à la main dans `index.html` (à resynchroniser à chaque retouche des dinos), un dino fixe sans script (contredit le tirage de D007), afficher l'attente depuis React (déjà monté, donc trop tard).
- Conséquences: une source unique pour les dinos et les tokens; `runnerImport` est marqué expérimental dans Vite 8.4, à revoir s'il change; la page grossit d'environ 40 Ko avant compression.

## D012: Polices Google chargées sans bloquer le script

- Date: 2026-12-10, status: accepted, remplacée par D036 (polices embarquées)
- Contexte: la feuille Google Fonts de `index.html` était une feuille bloquante; tant qu'elle n'a pas répondu, le navigateur retient le script module de la page déchiffrée, et React ne remplace jamais l'attente de D011. Une requête restée sans réponse laissait ainsi l'EDT invisible, en production comme dans les e2e (#50).
- Décision: la feuille est déclarée `media="print"` et passe à `media="all"` à son chargement (`onload`); le texte s'affiche d'abord dans la police de repli, puis bascule, comme le permettait déjà `display=swap`.
- Alternatives: héberger les polices dans `public/` (plus de fichiers à tenir à jour pour le même résultat), `rel="preload"` puis `rel="stylesheet"` (ne retarde pas l'événement `load`, mais demande aussi un script `onload` et se lit moins bien), couper le réseau externe dans les e2e (masquerait le défaut sans le corriger).
- Conséquences: un e2e laisse la requête des polices sans réponse et exige l'affichage de la vue; un bref affichage dans la police de repli à la première visite.

## D013: Écran de mot de passe en gabarit StaticCrypt maison

- Date: 2026-12-10, status: accepted
- Contexte: l'écran de mot de passe doit suivre la charte (#22), avec un gardien tiré parmi les sept dinos, content puis inquiet après une erreur, alors que StaticCrypt ne fait que remplir un gabarit HTML.
- Décision: `scripts/password-template.html` remplace le gabarit par défaut (`--template`). `scripts/encrypt.ts` y place les quatorze dessins (sept espèces, deux humeurs) rendus par `guardDinosHtml` de `src/prerender.tsx`, chargé par `runnerImport` de Vite comme l'attente de D011. Les tokens y sont recopiés de `docs/DESIGN.md`, et un test unitaire vérifie qu'ils n'ont pas dérivé. Le gabarit s'initialise à `DOMContentLoaded` et non à `load`, que la feuille des polices peut retenir (D012).
- Alternatives: options `--template-*` du gabarit par défaut (ni dino, ni rempart, erreur par `alert()`), copier les SVG à la main dans le gabarit (à resynchroniser à chaque retouche des dinos), rendre le gabarit au build dans `dist/` (publié en clair à côté de la page).
- Conséquences: une source unique pour les dinos; le gabarit ajoute environ 60 Ko bruts et 4,5 Ko gzip à la page publiée (#7); les clés de localStorage du gabarit par défaut sont gardées, un mot de passe déjà mémorisé reste valable.

## D014: Manifeste écrit à la main, sans service worker

- Date: 2026-12-10, status: accepted
- Contexte: la page doit s'installer sur l'écran d'accueil (#24), sans mode hors-ligne (`docs/SPEC.md`), alors que la page chiffrée change chaque nuit et doit signaler des données de plus de 36 heures.
- Décision: `public/manifest.webmanifest` écrit à la main, avec les icônes déjà produites par `just brand`; les deux `head` (page et gabarit de mot de passe) le lient avec l'icône Apple et le titre d'application. Aucun service worker: Chrome n'en exige plus pour installer une page. L'e2e d'installabilité prend le nouveau headless de Chromium (`channel: "chromium"`), le headless shell répondant toujours sans erreur.
- Alternatives: vite-plugin-pwa (une dépendance et un service worker Workbox pour un fichier de vingt lignes; le cache précache servirait une page chiffrée de la veille et retarderait la publication de la nuit), un service worker réseau d'abord (du code à tester pour aucun gain sans mode hors-ligne).
- Conséquences: l'icône installée charge toujours la dernière publication, pour trois balises dans les deux `head` (environ 0,6 Ko bruts et 0,1 Ko gzip de plus à la page publiée); hors réseau, elle échoue comme l'URL. Sur iOS, l'icône a son propre stockage et redemande le mot de passe une fois (`docs/ZEUS-ICS.md`).

## D015: Arrivée du jour en animation CSS, sans View Transitions

- Date: 2026-12-10, status: accepted
- Contexte: le changement de jour doit glisser de 16 px avec un fondu, entre 120 et 200 ms (#25), sans gêner les gestes et les flèches qui enchaînent les jours, et rien avec `prefers-reduced-motion`.
- Décision: la vue jour (ou la grille de la semaine) est remontée à chaque jour (`key`) et joue une `@keyframes` de `src/index.css`, `entree-droite` ou `entree-gauche` selon le sens du pas retenu dans l'état de `App.tsx`; `motion-safe:` la coupe. Le panneau de détail et son voile jouent la même famille d'animations; les sélecteurs gardent leur transition de couleur de 150 ms.
- Alternatives: la View Transitions API par `<ViewTransition>` de React 19.3 (fondu croisé de l'ancien et du nouveau jour, mais Chromium envoie tous les touchers et clics à `<html>` pendant la transition: un second glissement ou un second tap dans les 180 ms est perdu, mesuré en e2e), la Web Animations API (même rendu, en JavaScript), Motion (une dépendance compilée dans `index.html` pour trois animations), un glissement qui suit le doigt avec `touchmove` (D010; non demandé par `docs/DESIGN.md`, qui décrit un glissement de 16 px).
- Conséquences: aucune dépendance, environ 1,4 Ko bruts de plus à la page en clair (1,6 Ko gzip une fois chiffrée); l'ancien jour disparaît d'un coup et seul le nouveau glisse. Un e2e qui mesure la page juste après un changement de jour attend la fin des animations (`settled`).

## D016: Keepalive par un appel `gh api`, sans action tierce

- Date: 2026-12-10, status: accepted
- Contexte: GitHub coupe les workflows planifiés d'un dépôt public après 60 jours sans activité (D005, #26); D005 prévoyait keepalive-workflow v2 en mode API, mais le dépôt `gautamkrishnar/keepalive-workflow` est bloqué par GitHub (HTTP 403, "Repository access blocked", depuis avril 2025): `uses:` ne peut plus le récupérer.
- Décision: un job `keepalive` de `deploy.yml` appelle `gh api -X PUT repos/<dépôt>/actions/workflows/deploy.yml/enable` à chaque exécution, avec le jeton du workflow restreint à `actions: write` pour ce seul job. Le nom du fichier vient de `GITHUB_WORKFLOW_REF`. Le job ne dépend de rien et `deploy` ne dépend pas de lui: son échec marque l'exécution en échec, visible dans l'onglet Actions, sans bloquer la publication.
- Alternatives: `liskin/gh-workflow-keepalive` épinglé par SHA (même appel `gh api` en action composite, une dépendance tierce de plus qui reçoit le jeton `actions: write`), `entepotenz/keep-github-actions-alive-min-dependencies` (peu suivi), commit vide planifié (refusé par la protection de main et demande `contents: write`), réactivation manuelle.
- Conséquences: aucune dépendance ni code tiers avec un jeton en écriture; l'appel est idempotent et ne crée aucun commit. Un job de quelques secondes de plus par exécution.

## D017: Analyse d'accessibilité par axe-core dans les e2e

- Date: 2026-12-10, status: accepted
- Contexte: les écrans principaux doivent tenir WCAG AA, en clair et en sombre, aux deux viewports, sans violation grave ou critique d'une analyse automatique (#27). `e2e/theme.spec.ts` mesure déjà les contrastes des textes, contrôles et anneaux de focus.
- Décision: `@axe-core/playwright` (dépendance de développement) analyse chaque écran avec les règles WCAG 2.2 A et AA dans `e2e/a11y.spec.ts`; les mesures maison restent pour ce qu'axe ne couvre pas: contraste des contrôles et de l'anneau de focus, ordre de Tab, cibles tactiles (tap à 21.5 px du centre dans les quatre directions), dinos cachés. Les cartes de cours sont exemptées des 44 px: leur hauteur est la durée du cours (WCAG 2.5.8, présentation essentielle). Le nom accessible d'une carte reprend la classe puis son texte visible dans l'ordre ("Cyber, Examen, Partiel Cryptographie, 10:15 - 12:15, Amphi 4"), pour la règle `label-content-name-mismatch` (WCAG 2.5.3), au lieu de "10:15 à 12:15, salle Amphi 4".
- Alternatives: une vérification maison seule (rôles, noms, ARIA et contrastes des textes à réécrire et tenir à jour, pour une couverture plus faible), pa11y ou Lighthouse (un navigateur et un serveur de plus, sans l'état de la page que pilote Playwright), des cartes d'au moins 44 px (l'axe horaire ne serait plus proportionnel).
- Conséquences: deux paquets de développement (axe-core pèse environ 3 Mo dans `node_modules`), rien dans `index.html`; une dizaine de secondes de plus pour `just e2e`. Un lecteur d'écran lit le tiret des horaires tel quel.

## D018: Mesure d'affichage par Playwright, hors de just check

- Date: 2026-12-10, status: accepted
- Contexte: l'affichage doit tenir en moins de 2 s sur un mobile milieu de gamme en 4G après déchiffrement (#28). Le déchiffrement remplace la page par `document.write`, après quoi la navigation ne donne plus de repère fiable (LCP, `load`).
- Décision: `e2e/perf.spec.ts`, projet Playwright `perf` lancé par `just perf`: Chromium en 390x844, processeur ralenti 4x et 4G lente de Lighthouse (150 ms, 1,6 Mbit/s) par CDP, mot de passe mémorisé; le temps court de l'appel à `document.write` jusqu'à la première image où la vue jour montre ses cartes, médiane de 5 ouvertures, échec au-delà de 2 s. Hors de `just check` et de la CI: le ralentissement s'applique au processeur de la machine, si bien qu'un runner partagé lent ne représente pas un mobile.
- Alternatives: Lighthouse (ne passe pas l'écran de mot de passe et ne voit pas le moment du déchiffrement), la mesure dans `just check` (seuil instable selon le runner).
- Conséquences: une régression ne se voit qu'en lançant `just perf`; mesure à la sortie (#28): médiane d'environ 430 ms sur une machine de développement, 880 ms avec un ralentissement 8x.

## D019: Correspondance Zeus confirmée, sans enseignant

- Date: 2026-12-10, status: accepted
- Contexte: #6 a comparé la correspondance de #1 aux vrais flux cyber et dev. Ils sont générés par Ical.Net, en UTC, sans paramètre ni récurrence; la salle est dans `LOCATION`, aucun événement ne nomme d'enseignant (ni `ORGANIZER`, ni ligne "Intervenant" dans `DESCRIPTION`), et `startDate` filtre bien sur la fin des événements.
- Décision: garder la correspondance telle quelle, y compris la recherche de l'enseignant dans `ORGANIZER` et `DESCRIPTION`, qui ne coûte rien et servira si Zeus en ajoute un; `teacher` reste vide en pratique. Pas de contournement pour `startDate`. Échantillon anonymisé de chaque forme dans `fixtures/ics/zeus-sample.ics`, lu par `src/lib/ics.test.ts`.
- Alternatives: retirer `teacher` du modèle et du panneau de détail (changement de `docs/SPEC.md`, à décider à part); lire l'API Zeus pour l'enseignant (connexion Microsoft EPITA, exclue par D003).
- Conséquences: le panneau de détail n'affiche pas d'enseignant; le lien Teams (`URL`) est ignoré (lu depuis D022) et les périodes de plusieurs jours ne sont pas encore affichées (`docs/ZEUS-ICS.md`, Forme des flux; affichées depuis D021).

## D020: Page compressée avant chiffrement, budget de 400 Ko gzip

- Date: 2026-12-10, status: accepted
- Contexte: `docs/SPEC.md` borne la page chiffrée à 400 Ko (#7). Mesurée en taille transférée (gzip, ce que le navigateur télécharge), la page de démonstration pesait 770 Ko bruts et 381 Ko gzip (399 Ko avec `gzip -9`), déjà à la limite avant les polices embarquées de #67. StaticCrypt chiffre la page en clair (337 Ko) et l'écrit en hexadécimal: un chiffré ne se compresse pas, si bien que le gzip du serveur ne gagnait presque rien. Le snapshot (2 Ko gzip pour la démonstration) et l'enveloppe (gabarit, dinos du gardien et code StaticCrypt, 14 Ko gzip) ne pèsent presque rien à côté.
- Décision: `scripts/encrypt.ts` compresse la page en gzip (niveau 9) et l'encode en base64 avant de la passer à StaticCrypt (`packPage`); le gabarit la décompresse par `DecompressionStream` avant `document.write` (`replaceHtmlCallback`). Un navigateur sans `DecompressionStream` (Safari avant 16.4) voit "Ce navigateur est trop ancien pour ouvrir l'EDT." au lieu d'une page blanche. `scripts/check-size.ts` (`bun run size`, à la fin de `just check`, donc en CI) mesure `dist/index.html` chiffrée en gzip au niveau par défaut et échoue au-delà de 400 000 octets en affichant la taille mesurée et le seuil; il refuse une page en clair. Le workflow de publication affiche aussi le poids de la page réelle, sans bloquer la publication. Le seuil reste à 400 Ko: après compression, la page de démonstration pèse 346 Ko bruts et 150 Ko gzip (157 Ko avec `gzip -9`).
- Marge pour #67: les sous-ensembles latins de Google Fonts pèsent 24 Ko (Bagel Fat One), 22 Ko (Space Grotesk variable, trois graisses) et 17 Ko (Space Mono), soit 63 Ko en woff2, moins après un sous-ensemble plus serré. Dans le pire cas, ces woff2 en `data:` à la fois dans le gabarit (environ 1x en gzip) et dans la page chiffrée (environ 1,35x, base64 puis hexadécimal) ajoutent environ 150 Ko: la page resterait vers 300 Ko gzip, sous le seuil, avec une centaine de Ko pour la croissance du snapshot réel.
- Alternatives: mesure brute (déjà dépassée, et sans rapport avec ce que le navigateur télécharge); relever le seuil sans alléger (la page restait à la limite et les polices le dépassaient); appeler la bibliothèque de StaticCrypt pour chiffrer des octets plutôt que du base64 (environ 25 % de moins sur le chiffré, au prix de remplacer le CLI et son gabarit); Brotli (pas de `DecompressionStream("brotli")` dans tous les navigateurs ciblés); alléger le snapshot ou les dinos du gardien (quelques Ko au mieux).
- Conséquences: la page chiffrée pèse 60 % de moins en gzip et 55 % de moins en brut, et le déchiffrement porte sur un chiffré 2,7 fois plus court; la décompression ajoute quelques ms avant `document.write`, hors de la mesure de `just perf` (médiane de 179 ms après ce changement, sur une machine de développement). La compression avant chiffrement révèle la taille compressée de la page, sans contenu contrôlé par un tiers à faire varier: aucune attaque de type CRIME ou BREACH ne s'applique. Le mot de passe mémorisé reste valable. La mesure de `just check` porte sur la démonstration; celle de la page réelle se lit dans le workflow de publication.

## D021: Périodes repérées par leur durée, en bandeau sur chaque jour couvert

- Date: 2026-12-10, status: accepted
- Contexte: #6 a montré que Zeus n'écrit jamais `VALUE=DATE`: ses périodes (`ENTREPRISE`, `International`, `Révisions`, `Férié`) vont de 00:00 à 22:45, 23:30 ou 23:45 sur un ou plusieurs jours, parfois de 00:15 au dimanche 00:00. Rangées sous leur seul jour de début, une semaine en entreprise s'affichait vide et ses jours passaient pour libres (#59).
- Décision: `src/lib/ics.ts` marque `allDay` tout événement en `VALUE=DATE` ou d'au moins 20 heures (`PERIOD_MIN_HOURS`); les heures de début et de fin restent celles du flux, à l'heure de Paris. Une période couvre chaque date civile de Paris de son début à sa dernière milliseconde (`coversDate`), si bien qu'une fin à minuit pile n'empiète pas sur le jour suivant. Elle s'affiche en bandeau au-dessus de l'axe, dans la colonne de sa classe, sur chaque jour couvert, et la classe est occupée toute la journée: aucun créneau libre commun ce jour-là. Elle n'ajoute pas la colonne du samedi. L'intitulé `ENTREPRISE` s'affiche "En entreprise" (`formatTitle`); le snapshot garde le titre brut.
- Alternatives: repérer les périodes par leur intitulé (liste à tenir à jour, rate un nouveau type); par un début à 00:00 et une fin après 22:00 (rate la forme 00:15 à 00:00); une carte de 8:00 à 20:00 sur l'axe (cache les cours horaires du même jour); un seul bandeau qui traverse les jours de la semaine (ne tient pas dans la vue jour, et la rangée de chaque jour se lit seule).
- Conséquences: un cours ordinaire de 20 heures ou plus passerait pour une période, ce qu'aucun flux ne montre; la rangée des bandeaux décale l'axe de 56 px vers le bas les jours qui en ont un, en vue jour; une semaine de bandeaux vaut au dino d'en-tête l'humeur "content".

## D022: Champs Zeus typés, lien Teams filtré au rendu

- Date: 2026-12-10, status: accepted
- Contexte: #66 demande d'afficher tout ce que donne Zeus. D'après #6 (D019), ses flux n'ont que des salles dans `LOCATION` (jusqu'à cinq, séparées par des virgules), un lien Teams dans `URL` sur le distanciel, et un type d'activité écrit en clair dans une `DESCRIPTION` d'une ligne (`TP Noté`) ou dans l'intitulé; ni enseignant, ni groupe, ni annulation.
- Décision: `room` devient `rooms`, une entrée par salle; `src/lib/ics.ts` ajoute `activityType` (`CM`, `TD` ou `TP` en mot entier et en capitales, d'abord dans la description), `graded` ("noté" avec son accent, pour ne pas prendre la "note" d'un message), `online` (présence de `URL`) et `onlineUrl` (l'URL telle quelle). La description brute reste dans le snapshot; le détail la masque quand elle ne fait que répéter le type. L'URL n'est rendue cliquable qu'au rendu, par `meetingLink` (`src/lib/meeting.ts`): `https:` sans identifiants, sur `microsoft.com`, `teams.live.com` ou `cloud.microsoft` et leurs sous-domaines; sinon le détail dit seulement "Distanciel". Pas de champ de groupe ni d'annulation, que Zeus ne donne pas.
- Alternatives: garder `room` en une chaîne (le détail ne pouvait pas aller à la ligne entre les salles d'un examen); filtrer l'URL dès `bun run fetch` (une règle de domaine trop stricte effacerait la donnée du snapshot, et la page doit filtrer de toute façon); une liste de types plus large ("Cours", "Projet", "Conférence"), sans exemple dans les flux et avec des faux positifs dans les intitulés.
- Conséquences: un nouveau type écrit autrement par Zeus ("Travaux pratiques") n'est pas reconnu et reste lisible dans la description; un lien de visio hors de Teams est signalé "Distanciel" sans lien. Le lien Teams est une donnée d'EDT, chiffrée avec le reste (vérifié par `e2e/password.spec.ts`).

## D023: Nom du jour complet, réduit puis abrégé d'après la place mesurée

- Date: 2026-12-10, status: accepted
- Contexte: #62 demande le nom du jour en entier ("mercredi 9 décembre", "Mercredi 9") partout, sauf s'il devient illisible, d'après la place réelle et non un seuil d'écran. Cette place dépend du texte (le nom et le mois varient), du panneau ouvert, du samedi en plus et du chargement de la police. À 320 px, la vue jour n'a que 192 px entre les flèches de 44 px pour une date de 20 px ("mercredi 9 décembre" en fait 200).
- Décision: `useFit` (`src/lib/useFit.ts`) compare la largeur de la forme complète, posée hors du flux sur une ligne à sa taille prévue et écrite par CSS (`content: attr(data-text)`) pour rester hors du texte de la page, à la largeur de contenu de sa place. Si elle dépasse, la forme complète rapetisse par pas de 0.5 px jusqu'à 17 px (`MIN_TITLE_SIZE`), l'interligne restant celui de la taille prévue; en dessous, elle s'abrège à sa taille prévue. Un `ResizeObserver` sur les deux relit la mesure, et `flushSync` applique le choix avant la peinture. Les têtes de jours de la vue semaine et le titre de la vue jour sous 64rem s'en servent; au-delà, l'en-tête sur une ligne laisse toujours la place au titre complet.
- Alternatives: abréger dès que la taille prévue ne tient pas (la date s'abrégeait à 320 px); une container query (le seuil dépendrait de chaque texte et de la police); un seuil de `media.ts` (ce que le ticket écarte); réduire les flèches (cibles tactiles de 44 px).
- Conséquences: à 320 px, la date garde son nom complet entre 17 et 20 px selon sa longueur ("mercredi 30 septembre" tient à 17 px); deux têtes voisines peuvent avoir des tailles différentes quand le panneau resserre la grille. La hauteur des lignes ne change jamais, donc rien ne saute au redimensionnement.

## D024: Démonstration forcée pour les e2e, actionlint dans la porte qualité

- Date: 2026-12-10, status: accepted
- Contexte: les e2e figent l'horloge sur la démonstration, mais `bun run build` prend `snapshot.json` quand il existe: après un `bun run fetch` local, `just check` testait les vrais flux et échouait selon la machine. Les workflows n'étaient vérifiés par aucun outil, et `ci.yml` exécutait les scripts d'installation des dépendances (#65).
- Décision: `DEMO_SNAPSHOT=1` (`bun run build:demo`) fait intégrer la démonstration même si `snapshot.json` existe; `just check`, `just e2e` et `just perf` compilent ainsi, et `e2e/global-setup.ts` refuse une page qui n'intègre pas la démonstration. `DEMO_SNAPSHOT=1` avec `REQUIRE_SNAPSHOT=1` fait échouer le build. `just check` lance `actionlint` sur `.github/workflows/`; en CI, le binaire officiel 1.7.12 est téléchargé et vérifié par sa somme SHA-256 avant usage. `ci.yml` installe avec `--ignore-scripts`, comme `deploy.yml`. `scripts/encrypt.ts` refuse un `STATICRYPT_PASSWORD` de moins de 16 caractères, sans le citer.
- Alternatives: retirer `snapshot.json` avant les e2e (efface le travail local); une action tierce pour actionlint (une dépendance de plus à épingler, pour une ligne de `curl`); actionlint par `go install` en CI (installe Go et compile à chaque exécution).
- Conséquences: `just check` ne teste jamais la page réelle, dont le poids reste lu dans le workflow de publication (D020); actionlint doit être installé en local (README); en CI, il lance aussi shellcheck sur les blocs `run`, absent en local s'il n'est pas installé. La publication échoue tant que le secret `STATICRYPT_PASSWORD` fait moins de 16 caractères, et la version précédente reste en ligne.

## D025: Carte de cours disposée d'après sa place mesurée, titre puis horaires puis salle

- Date: 2026-12-10, status: accepted
- Contexte: #90 demande que le titre et l'horaire restent lisibles sur toute carte, voies étroites et cours de 30 minutes compris, la salle venant après. Les seuils de hauteur (horaires au-delà de 44 px, salle au-delà de 64 px) ignoraient la largeur: en vue jour à 390 px, le second cours parallèle perdait ses horaires; un titre sur deux lignes tranchait les horaires d'une carte d'une heure. Certaines places sont trop petites pour tout: une voie de 32 px à 1024 px, une carte de 30 minutes dans une colonne de 50 px, la grille resserrée par le panneau de détail.
- Décision: `cardLayout` (`src/lib/cardLayout.ts`) choisit, dans cet ordre, les lignes du titre (celles qu'il demande, deux au plus), la forme des horaires (plage sur une ligne, coupée après le tiret, début seul) et le padding vertical (5 px, puis 2 px); si même une ligne de titre et une d'horaires ne tiennent pas, ils passent sur la même ligne. La pastille Examen ne prend jamais la ligne du titre. La salle, dernière ligne d'un conteneur `flex-wrap`, est masquée par la carte quand elle ne tient pas. Une voie étroite de la vue semaine, ou une carte trop étroite pour l'heure de début, s'écrit à la verticale en deux colonnes, titre puis horaires. `useCardLayout` mesure, comme `useFit` (D023), la largeur intérieure de la carte, les lignes du titre (hauteur de défilement) et les textes posés hors du flux par CSS, et applique le choix avant la peinture.
- Alternatives: des seuils de hauteur et de largeur fixes (justes pour un seul texte et une seule police); des container queries (même limite, et la forme des horaires dépend aussi du titre); garder la plage entière partout (illisible ou tranchée dans une voie de 32 px); agrandir les cartes courtes (l'axe horaire ne serait plus juste).
- Conséquences: là où la plage entière ne tient pas, la carte n'affiche que l'heure de début, la fin se lisant sur l'axe; sur une carte de 30 minutes d'une colonne étroite, le titre peut se réduire à quelques lettres à côté de l'heure; une voie étroite de 30 minutes, trop courte même pour "10:30" à la verticale, n'affiche que son titre. Chaque carte porte quatre ou cinq textes de mesure invisibles.

## D026: Panneau de détail non modal à partir de 64rem

- Date: 2026-12-10, status: accepted
- Contexte: sur desktop, `showModal()` (D009) rendait la page inerte: cliquer une autre carte fermait seulement le panneau, il fallait recliquer. Et la colonne de la vue jour se décalait toujours de 408 px, même quand la place suffisait (#63).
- Décision: remplace D009 à partir de 64rem. Le `<dialog>` s'y ouvre par `show()`: sans voile ni page inerte, une carte cliquée remplace le cours dans le même panneau (contenu en fondu, titre annoncé par une zone `aria-live`, focus sur le bouton fermer rond comme à l'ouverture). Échap et le clic hors du panneau et des cartes sont écoutés sur la fenêtre, en phase de capture: ce clic ferme sans atteindre ce qu'il touche, comme le voile. Sous 64rem, la feuille reste modale (D009); passé le seuil panneau ouvert, il se rouvre dans l'autre mode. En vue jour, les marges de la colonne de 48rem sont calculées (`max()`, `min()`): centrée tant qu'elle finit 24 px avant le panneau, sinon décalée juste assez, en transition de 150 ms.
- Alternatives: garder `showModal()` et rejouer le clic sous le voile sur la carte visée (`elementFromPoint`, fragile et invisible aux lecteurs d'écran); un `div` avec `role="dialog"` (D009 l'écartait déjà); laisser le clic dehors atteindre sa cible (fermer et changer de semaine d'un coup, focus rendu à une carte disparue).
- Conséquences: Échap, clic dehors et focus sont codés à la main sur desktop; la boucle de Tab reste dans le panneau. Une carte se reconnaît comme un bouton de `<main>`: tout autre bouton ajouté dans la vue garderait le panneau ouvert au lieu de le fermer.

## D027: Port des e2e réglable, sans réutilisation d'un serveur existant

- Date: 2026-12-10, status: accepted
- Contexte: les e2e visaient le port fixe 4173 et, hors CI, réutilisaient le serveur qui y répondait déjà. Deux copies de travail lançant `just check` en même temps pouvaient ainsi tester la page de l'autre et passer à tort (#97, constaté pendant #63 et #75).
- Décision: `playwright.config.ts` lit le port dans `E2E_PORT` (4173 par défaut, entier de 1 à 65535 sinon erreur) et ne réutilise jamais un serveur existant: si le port répond déjà, Playwright échoue en le disant, et `vite preview --strictPort` refuse un port occupé. Chaque copie de travail qui lance ses e2e en parallèle choisit son port.
- Alternatives: un port dérivé du chemin de la copie (automatique, mais imprévisible et sujet aux collisions, et différent du port 4173 documenté); garder la réutilisation hors CI (rapide, mais c'est la cause du faux positif).
- Conséquences: un `vite preview` laissé ouvert sur 4173 fait échouer `just e2e` au lieu d'être réutilisé; il faut l'arrêter ou choisir un autre port.

## D028: Dinos du mot de passe posés sur les caractères masqués du vrai champ

- Date: 2026-12-10, status: accepted
- Contexte: #76 remplace les points du mot de passe par de petits dinos, sans rien retirer au champ: gestionnaires de mots de passe, remplissage automatique, lecteurs d'écran, collage, sélection, clavier mobile. Un navigateur ne laisse pas choisir le caractère du masque, et sa largeur dépend de la police et du navigateur (point, rond, puce).
- Décision: le vrai `input type="password"` reste la source de vérité; ses caractères masqués, en police à chasse fixe (le dernier caractère montré en clair un instant sur mobile garde la largeur du masque), sont rendus transparents et espacés pour occuper chacun une case de 24 px, et une rangée de dinos `aria-hidden` les recouvre case par case, décalée de `scrollLeft`. L'espacement se mesure au chargement sur un champ témoin (largeur de défilement de 64 puis 128 caractères), qui dit aussi si le navigateur masque par graphème, point de code ou unité UTF-16; sans mesure juste, le champ garde son masque d'origine. Les modifications se lisent entre `beforeinput` (sélection avant) et `input` (curseur après): un dino ajouté s'intercale à sa place et les autres gardent leur teinte; une valeur posée sans `beforeinput` (gestionnaire de mots de passe) ajuste la fin de la rangée. Un remplissage automatique dont la valeur reste cachée au script jusqu'au premier geste montre le masque natif. Le bouton d'Edge qui montre le mot de passe est masqué: il le laisserait transparent sous les dinos.
- Alternatives: une police dont le caractère du masque est un dino (case juste sans mesure, mais une couleur, pas d'éclosion, et un générateur de police à maintenir); un champ texte qui masque lui-même la saisie (n'est plus un champ mot de passe pour les gestionnaires ni les lecteurs d'écran); mesurer le caractère du masque au canvas (le caractère employé varie selon le navigateur).
- Conséquences: le gabarit porte un script de saisie d'environ 130 lignes et une mesure au chargement; seul Chromium est vérifié en e2e, sans l'écho du dernier caractère des claviers mobiles ni le remplissage automatique caché au script; les autres moteurs retombent sur le masque natif si la mesure échoue.

## D029: Titre d'au moins trois lettres et heure de début sur les plus petites cartes, sans césure

- Date: 2026-12-10, status: accepted
- Contexte: #95 relève deux écarts laissés par D025 avec l'exigence de M4: la césure (`hyphens: auto`) coupait des mots en syllabes dans les voies étroites, et là où titre et horaires ne tenaient pas ensemble (carte de 30 minutes en vue semaine à 1024 px, cours parallèle de 30 minutes en vue jour à 320 px), le titre tombait à une lettre et ses points de suspension, une voie étroite de 30 minutes perdant ses horaires. Certaines places restent trop petites pour une ligne de titre à sa taille et une d'horaires en 11 px: 56 px sur 19 en vue jour à 320 px, 28 px sur 22 en vue semaine à 1024 px.
- Décision: plus de césure ni de coupure de mot (`hyphens: none`, sans `overflow-wrap: break-word`); un titre trop long se tronque par ligne, avec `text-overflow: ellipsis`. `cardLayout` garde au titre au moins ses trois premières lettres et les points de suspension (`shortestTitle`, mesurés, plus 2 px sans lesquels Chromium lâche la dernière lettre). Sur une ligne, il réduit le padding horizontal (7, 4, 2 px), puis passe l'heure de début en 10 px; sinon il serre titre et heure de début (10 px, interligne de 9 px) sur deux lignes à l'interligne 1, sans padding vertical, le titre passant en 10 px en dernier recours; une voie étroite trop courte pour l'heure à la verticale y repasse à l'horizontale. Les tailles de 10 px sont mesurées, pas déduites de 11 px: les chiffres ne rapetissent pas en proportion.
- Alternatives: agrandir les cartes courtes ou élargir la voie d'un cours court (l'axe horaire et les voies de même largeur ne seraient plus justes); abandonner l'heure de début au profit du titre (contraire à #95); écrire l'heure en "15h" (hors du format 24 h des horaires); laisser la césure (mots coupés en syllabes).
- Conséquences: sur les plus petites cartes, l'heure de début et parfois le titre passent en 10 px, plus petite taille de l'échelle (heures de l'axe, pastilles); la forme serrée garde 2 px de padding au titre, repris par sa marge, pour que ses jambages ne soient pas coupés. Seule une carte trop petite même pour 10 px sur deux lignes (cours de 30 minutes en cours, contour de 3 px, dans une voie de 320 px; voies de 16 px du panneau ouvert à 1024 px) garde son titre seul. Chaque carte porte sept ou huit textes de mesure invisibles. La démonstration gagne un cours parallèle de 30 minutes (Revue de code, jeudi 10 décembre), vérifié par l'e2e des cartes sur tous les formats.

## D030: Thème choisi posé sur `<html>` par un script en tête de page

- Date: 2026-12-10, status: accepted
- Contexte: le thème suivait seulement `prefers-color-scheme` (#23). #72 demande un choix Clair, Sombre ou Système mémorisé, appliqué sans flash à l'écran de mot de passe, à l'attente statique (D011) et à l'application, et un Système qui suit l'appareil page ouverte.
- Décision: un petit script classique, le même en tête de `index.html` et de `scripts/password-template.html`, lit `creneausaure.theme` dans localStorage et pose `data-theme="light"` ou `"dark"` sur `<html>` avant toute feuille de style et tout le corps, donc avant la première peinture; les tokens sombres et `color-scheme` s'appliquent à `:root[data-theme="dark"]` (variante `dark:` de Tailwind comprise). Les deux `theme-color` gardent leur media query en Système; un choix fixe ne laisse active que la sienne (`media="all"`, l'autre `"not all"`). Le script note aussi le choix (`data-theme-choice`) et, en Système, suit le système dès l'écran de mot de passe. Une fois montée, l'application tient le thème (`src/lib/theme.ts`, qui met à jour `data-theme-choice`): elle suit le changement du système en Système et suspend les transitions le temps du changement, pour que rien ne glisse en retard. Le sélecteur est une pastille de 36 px (cible de 44 px) qui ouvre un popover natif de trois boutons radio; pour que le titre de la semaine tienne encore sur une ligne à côté d'elle, l'en-tête desktop complet (nom, libellés longs des semaines, largeurs fixes) passe de 80rem à 82rem, et en dessous le sélecteur de semaine prend ses libellés courts.
- Alternatives: `light-dark()` avec `color-scheme` seul (pas de bloc de tokens dupliqué, mais support récent: couleurs perdues sur les navigateurs plus anciens); garder la media query pour Système et dupliquer les tokens sombres pour le choix fixe (deux blocs à tenir égaux); script injecté par un plugin Vite depuis le TypeScript (une seule source, mais le gabarit StaticCrypt n'y passe pas); trois boutons d'icônes en ligne dans l'en-tête (132 px qui ne tiennent pas sur mobile à côté du logo et du dino).
- Conséquences: le script existe en deux copies, que `src/lib/theme.test.ts` compare et exécute contre `applyTheme`; sans JavaScript, la page resterait claire, mais StaticCrypt l'exige déjà. Un futur contrôle d'en-tête (déconnexion, #73) peut rejoindre le menu du thème plutôt que la ligne.

## D031: Axe de 8:00 à minuit, débords estompés par un masque d'opacité

- Date: 2026-12-11, status: accepted
- Contexte: #68 étend la plage horaire jusqu'à minuit pour les cours du soir, et demande qu'un cours commencé avant 8:00 ou fini après minuit, ainsi que les créneaux libres qui ouvrent ou ferment la journée, s'estompent vers le bord de la plage au lieu d'être coupés net. `docs/DESIGN.md` interdisait tout dégradé. La plage plus haute (826 px en vue jour) repousse le soir sous le bas de l'écran.
- Décision: l'axe va de 8:00 à 24:00, minuit écrit "24:00" (la fin du jour affiché, pas le début du suivant; les horaires des cartes et du détail gardent "01:00" pour un cours qui finit après minuit). `axisSpan` dit quelle borne a rogné un cours; la carte rognée porte un `mask-image` en dégradé linéaire, de l'opaque au transparent sur la borne, sur 24 px ou le tiers de sa hauteur (le quart si elle est rognée des deux côtés), son texte décalé d'autant pour rester hors de l'estompage. Le masque couvre aussi les 3 px retirés sous la carte et se répète à l'horizontale (`mask-clip: no-clip`), pour finir sur la borne et garder l'ombre d'un cours en cours; l'anneau de focus, qu'il effacerait, passe sur la ligne de la carte (`has-focus-visible`). Le créneau libre qui touche une borne garde 48 px opaques contre le cours voisin, où se centre sa pastille non masquée, puis ses hachures et son contour s'estompent jusqu'à la borne. À l'ouverture de la vue jour, la page défile avant la première peinture juste assez pour montrer l'heure actuelle ou le premier cours (`revealBox`), par un `scrollBy` calculé: `scrollIntoView` déplaçait le point de départ de Tab. L'état vide garde la hauteur de 8:00-20:00.
- Alternatives: "00:00" en bas de l'axe (se lit comme le début de la journée); un dégradé de couleur du fond par-dessus la carte (cache les points du fond et dépend du thème); garder 8:00-20:00 et des flèches de débord (contraire à #68); faire défiler un conteneur de la grille plutôt que la page (prévu par #69, qui recalcule l'échelle d'après la hauteur).
- Conséquences: `docs/DESIGN.md` admet une seule exception au "Pas de dégradé": l'estompage au bord de la plage. Les vues sont plus hautes que l'écran en desktop (941 px en semaine) jusqu'à #69. Un cours tenu entièrement entre minuit et 8:00 n'apparaît sur aucun jour. La démonstration gagne Veille CERT (07:00-09:00) et Nuit de l'info (21:00-01:00), le mercredi 16 décembre.

## D032: Feuille de détail mobile à crans par un hook tactile maison

- Date: 2026-12-10, status: accepted
- Contexte: sous 64rem, la feuille de détail (D009) devient une feuille à crans qui suit le doigt (#78): cran moyen sur le résumé à l'ouverture, plein écran avec tout le détail, fermeture vers le bas, choix du cran selon la vitesse ou la position, `transform` seul, instantané avec `prefers-reduced-motion`.
- Décision: `useSheetDrag` (`src/lib/useSheetDrag.ts`) déplace la feuille par `translate3d`. Elle mesure toute la hauteur moins 16 px (le voile reste à toucher au plein cran) et descend de sa hauteur moins le résumé au cran moyen; le cran moyen coupe 24 px sous le résumé (classe, titre, horaires, type, salle ou distanciel et lien), au haut du reste du détail. Il disparaît quand le résumé prendrait plus de 60 % de la feuille (paysage): elle s'ouvre alors en plein écran. Gestes en Touch Events natifs comme D010, `touchmove` non passif: le premier mouvement décide si le geste déplace la feuille (`preventDefault`) ou laisse défiler le contenu; au plein cran, la feuille ne descend que depuis la poignée ou un contenu déjà en haut. Au relâcher, au-delà de 0,5 px/ms le geste va au cran suivant dans son sens, sinon au plus proche; un doigt immobile depuis 100 ms compte comme lent. Le calage est une transition `transform` de 200 ms ease-out posée en style, retirée avec `prefers-reduced-motion`. La poignée est un bouton (Déplier ou Réduire le détail), barre de 44 x 5 px dont un pseudo-élément porte la cible de 120 x 45 px (elle déborde de quelques pixels au-dessus de la feuille, au milieu); le focus clavier sur ce qui dépasse du cran moyen déplie la feuille. Le `<dialog>` modal reste (D009): Échap, voile et boutons ferment comme avant.
- Alternatives: vaul 1.1 (feuille à crans complète, mais bâtie sur Radix Dialog, qui remplacerait le `<dialog>` natif de D009 et D026 et s'ajouterait à `index.html`; dernière version en décembre 2024); Pointer Events avec `touch-action` (le navigateur annule le geste par `pointercancel` dès que le contenu défile, donc pas de passage du défilement à la feuille quand le contenu arrive en haut); animer `height` ou `top` (mise en page à chaque image).
- Conséquences: environ 200 lignes sans dépendance; le geste n'existe qu'au toucher (souris et clavier passent par la poignée); les e2e envoient de vrais événements tactiles par le protocole de Chromium, et la vitesse d'un geste rapide y dépend de la latence du protocole.

## D033: Déconnexion dans le menu du thème, par effacement des clés de StaticCrypt

- Date: 2026-12-11, status: accepted
- Contexte: #73 demande un bouton "Se déconnecter" discret, cible de 44 px, qui oublie le mot de passe mémorisé par "Se souvenir de moi" et ramène à l'écran de mot de passe, sans toucher aux préférences ni à la mise en page de l'en-tête de D030. Une pastille de plus (36 px et son écart) ne tient pas sur la ligne: il reste 44 px entre le nom et le thème à 320 px, et environ 45 px à côté du titre à 82rem, où D030 a déjà déplacé le seuil des libellés longs. La page déchiffrée remplace le gabarit par `document.write`: seul un rechargement rend l'écran de mot de passe.
- Décision: le bouton, à contour comme tout contrôle de la page, finit le menu du thème, piste que D030 laissait ouverte. `logout` (`src/lib/logout.ts`) efface `staticrypt_passphrase` et `staticrypt_expiration`, les clés du gabarit par défaut gardées par D013 (un test unitaire les relit dans le gabarit), puis appelle `location.replace` sur le chemin seul: la requête et le fragment, où StaticCrypt lirait un mot de passe (`staticrypt_pwd`) et `remember_me`, tombent, et la page déchiffrée sort de l'historique. Les clés `creneausaure.*` restent.
- Alternatives: une pastille de déconnexion sur la ligne de l'en-tête (plus visible, mais il faudrait relever encore le seuil de 82rem et serrer la ligne du logo à 320 px); le lien `#staticrypt_logout` de StaticCrypt (le fragment resterait dans l'URL, et chaque rechargement effacerait de nouveau un mot de passe mémorisé ensuite); `localStorage.clear()` (emporterait la vue et le thème).
- Conséquences: la déconnexion se trouve en ouvrant le menu du thème, dont la pastille garde le nom "Thème: ..."; les autres onglets déjà ouverts restent déchiffrés jusqu'à leur rechargement. Aucun changement du gabarit.

## D035: Thème sombre en nuit bleue aux couleurs franches

- Date: 2026-12-11, status: accepted
- Contexte: #74 trouve le thème sombre plat et terne: fond presque noir, trame de points à peine visible, cartes et hachures en teintes grisées. Il le veut aussi vif que le clair, en dessin d'enfant de nuit, sans toucher au clair et en tenant WCAG AA. Le texte des cartes reste l'encre du thème (crème en sombre), et un cours passé estompe fond et horaires à 0.72 au-dessus de la trame (`now.spec.ts` mesure sur `fond` et sur `fond-points`).
- Décision: palette "nuit bleue", tokens seuls: fond #121538, trame et lignes des heures #3b3f9c, surface #1d2150, encre douce #d0d2f7 (lavande claire: elle écrit les horaires des cartes, 4.8:1 sur dev), cartes cyber #5326d9 (violet électrique) et dev #834a00 (ambre), hachures libres #276418, `rose-texte` #ff5aa0 pour garder 4.5:1 sur la surface plus claire; `erreur` et les couleurs vives communes ne changent pas. Chaque fond de carte est la teinte la plus claire, à saturation franche, qui garde 4.7:1 aux horaires d'un cours passé posé sur un point de la trame; `scripts/theme.test.ts` vérifie ces contrastes et la saturation depuis `docs/DESIGN.md`. `theme-color` sombre suit le nouveau fond.
- Alternatives: garder le fond presque noir #17131a avec des cartes vives (moins "de nuit", même contraste); fond aubergine #1d1030 à points prune (plus chaud, mais le violet cyber s'y fond); dev en ocre jaune #745100 (plus proche du citron, mais terne et kaki à cette clarté); cartes vives à texte sombre (plus pop, mais un token d'encre de carte en plus, des pastilles, horaires et estompages à revoir dans les deux thèmes, hors des tokens).
- Conséquences: un jaune sombre lisible sous du texte crème tire vers le brun, d'où l'ambre pour dev, qui reste distinct du violet cyber par la teinte, la position et le libellé; plus vive, la trame limite la clarté des cartes, car un cours passé laisse voir ses points. La ligne rose de l'heure ne contrastait plus qu'à 2.0 à 2.3:1 sur les cartes et les hachures sombres (2.7:1 déjà sur cyber en clair): elle prend dans les deux thèmes un liseré `encre` de 1 px (issue #111), à 6.6:1 au moins en sombre et 12.2:1 en clair sur les cartes, les hachures et le fond, plutôt qu'un rose plus clair en sombre, qui resterait sous 3:1 sur l'ambre et changerait un token commun aux deux thèmes.

## D036: Polices embarquées en data: depuis @fontsource, CSP par `<meta>`

- Date: 2026-12-11, status: accepted
- Contexte: #67 demande une page autonome, sans aucune requête hors de son origine à l'exécution: les polices Google Fonts (Bagel Fat One, Space Grotesk 400/600/700, Space Mono) venaient d'un CDN, avec le chargement différé de D012 et un bref affichage dans la police de repli. Le rendu doit rester identique, écran de mot de passe et attente statique comprises, sous le budget de 400 Ko gzip (D020).
- Décision: les woff2 viennent des paquets `@fontsource/bagel-fat-one`, `@fontsource-variable/space-grotesk` et `@fontsource/space-mono` (5.3.1, épinglés dans `bun.lock`, licence OFL dans chaque paquet), dans leur sous-ensemble `latin` (latin de base, Latin-1 dont toutes les lettres accentuées françaises, Œ et œ, ponctuation générale dont l'apostrophe typographique, les guillemets et les points de suspension): ce sont les fichiers que servait Google Fonts, donc les mêmes glyphes. `src/index.css` les déclare par `@font-face` et Vite les intègre en `data:` dans `index.html`; `scripts/encrypt.ts` place Bagel Fat One et Space Grotesk, en `data:` aussi, dans le gabarit du mot de passe (`scripts/fonts.ts`, marqueur `<!-- polices -->`). `font-display: block`: une police en `data:` se décode aussitôt, et aucun texte ne s'affiche dans la police de repli. Une CSP par `<meta>`, en tête de `index.html` et du gabarit, n'autorise que l'origine, les scripts et styles en ligne (page en un fichier, D002, et StaticCrypt) et les polices en `data:`, et interdit `<base>` et tout envoi de formulaire, le formulaire du mot de passe ne quittant jamais la page (`preventDefault`, #109): `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; base-uri 'none'; form-action 'none'`. La page déchiffrée, écrite par `document.write` dans le document du gabarit, pose la même.
- Alternatives: sous-ensemble plus serré par `pyftsubset` (fonttools par `uv`) et `just fonts`, avec des woff2 versionnés: 7 Ko de woff2 en moins sur 63 Ko (11 %), au prix d'un outil Python, d'un script et de binaires à tenir à jour, et d'un risque de glyphe manquant dans un intitulé Zeus; woff2 servis à côté de `index.html` sur Pages (hors du poids de la page chiffrée, mais une requête par visite et un affichage de repli, ou un texte invisible, tant qu'ils n'ont pas répondu); `font-display: swap` (bascule visible si le décodage prend une trame); CSP sans `'unsafe-inline'` par empreintes (StaticCrypt et `document.write` changent les scripts à chaque build).
- Conséquences: la page de démonstration chiffrée passe de 170,1 à environ 312 Ko gzip: les polices pèsent une fois dans le gabarit et environ 1,35 fois dans la page chiffrée (base64 puis hexadécimal, D020); il reste environ 88 Ko pour la croissance du snapshot réel. Un caractère hors du sous-ensemble latin (lettre d'Europe centrale, par exemple) s'affiche dans la police système. Un e2e refuse toute requête hors de l'origine et toute violation de la CSP, de l'écran de mot de passe à la page déchiffrée, attente statique comprise. Le mécanisme `media="print"` de D012 et son e2e disparaissent.

## D037: Installation par la boîte du navigateur ou une aide par navigateur, sans service worker

- Date: 2026-12-11, status: accepted
- Contexte: #80 demande l'installation partout où une page sans service worker le permet, avec une aide dans l'application, des captures pour la boîte d'installation enrichie de Chrome et une application installée sans zone masquée par l'encoche. Chrome et Edge n'exigent plus de service worker (critères de web.dev: nom, icônes 192 et 512, `start_url`, `display`); `beforeinstallprompt` n'existe que dans Chromium. Safari (iOS, iPadOS, macOS 14 et plus), Firefox et Samsung Internet s'installent par leurs menus. Aucun navigateur ne prend de variante sombre de `theme_color` dans le manifeste. Le manifeste n'avait pas d'`id` (D014): un `id` relatif se résout à la racine de l'origine, partagée par les dépôts de `robinhil.github.io`.
- Décision: une pastille de 36 px (cible de 44 px), icône de téléchargement, avant le sélecteur de thème (`src/components/InstallButton.tsx`). Sous Chromium, elle n'apparaît qu'avec `beforeinstallprompt` et ouvre la boîte du navigateur (un appel par événement); ailleurs, `installGuide` (`src/lib/install.ts`) lit l'agent utilisateur et elle ouvre un popover d'aide: Partager puis Sur l'écran d'accueil (iPhone et iPad, tout navigateur), Fichier puis Ajouter au Dock (Safari 17 et plus sur Mac), menu de Firefox Android, icône de barre des tâches de Firefox 143 sur Windows, menu de Samsung Internet, ou "ce navigateur ne propose pas l'installation". L'événement peut arriver dès l'écran de mot de passe, dont le `document.write` du déchiffrement efface les écouteurs: un petit script en tête des deux pages l'annule (pas d'incitation propre au navigateur) et le garde sur `window.creneausaureInstall`, que `useInstall` reprend au montage. Rien en mode autonome (`display-mode: standalone` ou `fullscreen`, `navigator.standalone`) ni après `appinstalled`. Sous 360 px, le dino d'en-tête lui laisse sa place. Le manifeste prend `id: "/creneausaure/"`, l'identité qu'il avait déjà par `start_url` en production, et deux captures de la démonstration fictive en thème clair (`just screenshots`: 1440 x 900 large, 780 x 1688 étroite); les couleurs sombres restent portées par les `theme-color` du `head` (D030). Les deux `head` passent à `viewport-fit=cover`; la page, son en-tête, la feuille de détail et l'écran de mot de passe prennent les marges `env(safe-area-inset-*)`, l'en-tête et le fond allant jusqu'aux bords. La barre d'état d'iOS garde son style par défaut, colorée par `theme-color`.
- Alternatives: un service worker (exigé seulement par d'anciennes versions de Chrome et par les widgets, hors périmètre; D014 tient); l'aide rangée dans le menu du thème comme la déconnexion (D033), moins visible alors que l'installation se découvre une fois; `apple-mobile-web-app-status-bar-style` à `black-translucent` (texte blanc illisible sur le fond crème du thème clair); des captures de la vraie page (EDT réel en clair dans `public/`, contraire à `docs/SPEC.md`).
- Conséquences: une pastille de plus dans l'en-tête, absente une fois installée; l'aide dépend de l'agent utilisateur et des libellés des navigateurs, à revoir s'ils changent. Safari et Firefox ne disent pas qu'une page est installée: leur onglet garde la pastille d'aide, seule l'application installée en est privée. Les captures se régénèrent à la main quand l'interface change. Environ 3 Ko gzip de plus à la page chiffrée de démonstration (315,3 Ko).
