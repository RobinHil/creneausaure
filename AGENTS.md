# Créneausaure

Page statique qui affiche côte à côte, sur trois semaines (précédente, en cours,
suivante), les emplois du temps des classes cyber et dev de l'EPITA et leurs
créneaux libres communs. Données lues chaque nuit depuis les flux ICS Zeus par
GitHub Actions, intégrées dans un seul `index.html`, chiffré par StaticCrypt et
publié sur GitHub Pages.

## Stack

- Bun 1.4.5, Vite 8.4, React 19.3, TypeScript 7.0, Tailwind CSS 4.3 (`@tailwindcss/vite`)
- vite-plugin-singlefile 2.3: tout le JS, le CSS et les données dans `index.html` (D002)
- ical.js 2.2 (lecture des flux dans `scripts/`) et StaticCrypt 3.5 (chiffrement de `dist/index.html`)
- Polices @fontsource 5.3 (Bagel Fat One, Space Grotesk variable, Space Mono), sous-ensembles latins allégés dans `assets/fonts/` et intégrés en `data:` (D036, D038)
- Vitest 5.1 (unitaires), Playwright 1.65 (e2e sur `dist/`, 390x844 et 1440x900), axe-core 4.14 (`@axe-core/playwright`, D017)
- Prettier 3.10 et oxlint 1.97 (D008)

## Carte du dépôt

- `src/`: application React; tests unitaires à côté du code (`*.test.ts(x)`)
- `src/lib/`: logique partagée avec le script (fenêtre, fuseau, lecture ICS, format du snapshot) et calculs de la page (placement, créneaux libres, état des cours, jours de la semaine); `exam.ts`: mots-clés des examens (`EXAM_KEYWORDS`), étiquette complète et courte d'après l'intitulé, la description ou la notation (`examKind`, D043); `sharedCourses.ts`: cours communs à plusieurs classes, relevés par UID et lus par les cartes et le détail (`SharedCourses`, `useOtherClasses`); `meeting.ts`: lien Teams rendu cliquable seulement en https sur un domaine Teams ou Microsoft (`meetingLink`); `clock.ts`: source d'heure unique (`useNow`), relue à chaque minute et au retour sur l'onglet (`watchNow`); `drawDinos.ts`: tirage des dinos par ouverture et pose sur les emplacements d'un écran, places latérales des bandes tirées à la fin et omises si le plancher des jumeaux résiste (`placeLate`, `twinFloor`, D065), doublons éloignés, ordre des espèces de l'axe varié par écran (`placeDinos`, `screenSeed`, D049, D056), placement des jumeaux tiré au hasard au-delà de trente dinos (`scatterSpecies`, D057), deux places d'une même bande d'espèces différentes (`separatePairs`, D060), têtes de jours et de classes (`heads`, `classHeads`, D061), et sens à gauche ou à droite de chaque emplacement (`facingSeed`, `isMirrored`, D050); `useScreenDinos.ts`: mémoire des espèces par clé d'emplacement, pour qu'ouvrir ou fermer le détail ne retire aucun dino (D055); `dinoSpots.ts`: places libres de l'axe d'un jour où poser un dino à leur mesure, deux de part et d'autre de l'horaire d'une grande bande, au-dessus et en dessous ou à ses côtés selon la plus grande taille, d'après la largeur de la bande et de la pastille que `FreeBand` mesure (`dinoSpots`, `daySlots`, `spotDinoSize`, D060, D065); `mood.ts`: humeur du dino d'en-tête selon le jour affiché (`dayMood`); `media.ts`: largeur de 64rem qui donne la vue par défaut et la mise en page de l'en-tête (`useMediaQuery`), préférence de mouvement réduit (`reducedMotion`); `useSwipe.ts`: glissement horizontal de la vue jour, qui suit le doigt puis passe au jour voisin ou revient en place (D040); `useAxisHeight.ts`: hauteur de l'axe horaire laissée par l'écran, mesurée avant la peinture, d'où son échelle (D034); `useSheetDrag.ts`: feuille de détail mobile à crans qui suit le doigt (`useSheetDrag`, `releaseSnap`); `visibleViewport.ts`: hauteur visible et bas recouvert par la barre du navigateur, posés sur la feuille de détail (`useVisibleViewport`, `readVisibleViewport`, D051); `useFit.ts`: forme d'un libellé selon la place mesurée, complète, réduite jusqu'à 17 px puis abrégée (`useFit`, `shapeOf`); le dino qui la précède rétrécit avec elle et s'efface avant l'abréviation (D061); `cardLayout.ts`: disposition d'une carte de cours selon sa place mesurée, titre puis horaires puis salle (`useCardLayout`); `cardRoom.ts`: plus grand carré que le texte d'une carte laisse libre, où poser son dino triste de 12 px au moins (`cardRoom`, `useCardRoom`, `cardKey`, D050); `install.ts`: bouton d'installation, boîte du navigateur (`beforeinstallprompt`) ou aide selon le navigateur, installation et désinstallation (`useInstall`, `installGuide`, D037, D041); `usePopover.ts`: popover natif posé sous un bouton de l'en-tête; `preferences.ts`: vue, thème, affichage des créneaux libres, Dino+ et classe filtrée choisis, mémorisés dans localStorage; `dinoPlus.ts`: fondu des dinos que Dino+ ajoute ou retire, avant leur sortie du tirage (`useDinoPlus`, D062); `isPlusSlot` et `withoutPlus` de `drawDinos.ts` disent lesquels; `useRefade.ts`: fondu d'un élément quand une clé change, sans le remonter (filtre de classe, D048); `uselessFilter.ts`: jour où le filtre de classe n'a pas de sens, vide ou mêmes cours (`filterUseless`, `effectiveFilter`, `visibleOn`); `theme.ts`: thème posé sur `<html>` (`data-theme`), Système qui suit l'appareil (`useTheme`), même règle que le script de thème en tête de `index.html` et du gabarit (D030); `logout.ts`: déconnexion qui oublie le mot de passe mémorisé par StaticCrypt et recharge l'écran de mot de passe (`logout`, D033); `staleness.ts`: données de plus de 36 heures (`isStale`)
- `src/prerender.tsx`: HTML statique de l'attente (`LoadingScreen.tsx`), placé dans `#root` au build (D011)
- `src/components/`: composants de la page (état vide, attente avant le montage, dinos de `Dinos.tsx`, copiés de la fin des haricots (D007), leur sens tiré par emplacement (`dinoFacing.ts`, D050), et leurs places à la mesure de l'espace libre (`DinoSpots.tsx`, D049; `cardRooms.ts`: cartes qui ont la place d'un dino, signalée à `App`, D050), en-tête, bandeau des données périmées, sélecteurs de vue et de semaine (segment choisi en fondu, `segmentFill.ts`), têtes de classes à bascule du filtre (`ClassToggle.tsx`, D048), menu Réglages (`SettingsMenu.tsx`: thème, affichage, déconnexion), bouton d'installation et son aide, navigation de jour ou de semaine, vue jour, vue semaine, axe horaire, carte de cours et bandeau de période, panneau de détail, bande libre, marqueur de l'heure; `pillSizes.ts`: mesure des pastilles par un observateur partagé que chaque `FreeBand` sollicite, D065, D066)
- `src/data/demo-snapshot.json`: snapshot fictif pris par `bun run dev` et `bun run build` sans `snapshot.json`
- `scripts/fetch-schedule.ts`: `bun run fetch [fichier]` lit `ICS_CYBER` et `ICS_DEV` et écrit `snapshot.json`
- `scripts/encrypt.ts`: `bun run encrypt [fichier]` compresse puis chiffre `dist/index.html` en place
  avec `STATICRYPT_PASSWORD` et `STATICRYPT_SALT` (D020); en cas d'échec, la page en clair est supprimée
- `scripts/check-size.ts`: `bun run size [fichier]` mesure la page chiffrée en gzip et échoue
  au-delà de 400 Ko (D020)
- `scripts/password-template.html`: gabarit StaticCrypt de l'écran de mot de passe; `encrypt.ts`
  y place les sept dinos du gardien rendus par `src/prerender.tsx` (D013); il décompresse la page
  déchiffrée (D020) et dessine un dino par caractère du mot de passe (D028)
- `scripts/fonts.ts`: polices embarquées (`FONTS`), déclarées aussi dans `src/index.css`; `encrypt.ts` les
  place en `data:` dans le gabarit (D036), les retire de la page chiffrée et le gabarit les lui rend
  avant `document.write` (D038)
- `scripts/prerender.ts`: place le HTML statique de `src/prerender.tsx` dans `index.html` (build)
  et dans le gabarit (chiffrement)
- `scripts/design-tokens.ts`: tokens de `docs/DESIGN.md` lus par les tests, qui vérifient
  `src/index.css` et le gabarit dans les deux thèmes
- `scripts/snapshot-source.ts`: choix du snapshot intégré au build (`import snapshot from "virtual:snapshot"`);
  `REQUIRE_SNAPSHOT=1` fait échouer le build sans `snapshot.json`; `DEMO_SNAPSHOT=1` (`bun run build:demo`)
  force la démonstration même si `snapshot.json` existe, et refuse `REQUIRE_SNAPSHOT=1` (D024)
- `fixtures/ics/`: flux ICS fictifs pour les tests
- `e2e/`: tests Playwright sur la page compilée par `bun run build:demo` (toujours la démonstration, horloge figée),
  chiffrée par `e2e/global-setup.ts` avec les secrets factices de `e2e/test-secrets.ts`
- `public/`: favicon, icônes et image OG, générés par `just brand`, captures de la démonstration pour
  la boîte d'installation, générées par `just screenshots`, et `manifest.webmanifest` écrit à la main
  (D014, D037), publics en clair
- `assets/brand/`: sources du logo (`logo.svg`, `logo-mono.svg`) et de l'icône `any` en carré arrondi
  transparent (`app-icon.svg`, qui pose `logo.svg`, D041)
- `assets/fonts/`: woff2 allégés produits par `just fonts`, avec la licence OFL de chacun (D038)
- `.github/workflows/`: `ci.yml` (`just check`, seul job requis par la protection de main) et
  `deploy.yml` ("Publication": tests unitaires, récupération, build, chiffrement, déploiement
  Pages et keepalive (D016) à 00:30 Europe/Paris, à chaque push sur main et à la demande)
- `design/`: maquettes validées, référence visuelle seulement (hors lint, format et build)
- `docs/`: `SPEC.md`, `DESIGN.md`, `DECISIONS.md`, `ZEUS-ICS.md`

## Commandes

- `just setup`: dépendances, Chromium, hooks lefthook
- `just dev`: serveur de développement
- `just check`: format, lint, actionlint, types, tests, build de démonstration, e2e, poids de la page chiffrée
  (identique en CI)
- `just fix`: formatage et corrections automatiques
- `just test`, `just e2e`, `just build`, `just clean` (`just e2e` compile la démonstration et la chiffre avec des secrets factices)
- `E2E_PORT=<port> just check` (ou `just e2e`, `just perf`): port du serveur de preview des e2e, 4173 par défaut. Les e2e ne
  réutilisent jamais un serveur déjà lancé et échouent si le port est pris: chaque copie de travail qui lance ses e2e
  en même temps qu'une autre prend son propre port (D027)
- `just perf`: affichage de la vue jour après déchiffrement en 4G, processeur ralenti 4x (médiane de 5 mesures,
  échoue au-delà de 2 s), puis fluidité des animations sous la trace Chromium (`e2e/motion-perf.spec.ts`: chaque
  scénario tourne 3 fois; aucune mise en page pendant une animation, médiane des images de plus de 20 ms au plus
  égale au plafond par passage et image la plus longue sous son plafond, D064 qui remplace le critère de D040),
  hors de `just check` car la mesure dépend de la machine
- `bun run fetch`: écrit `snapshot.json` depuis les vrais flux Zeus, avec `ICS_CYBER` et `ICS_DEV` de `.env`
- `bun run encrypt`: chiffre `dist/index.html` après `just build`, avec les secrets de `.env`
- `bun run size`: poids gzip de la page chiffrée, en échec au-delà de 400 Ko
- `just brand`: régénère `public/` depuis `assets/brand/logo.svg`
- `just screenshots`: régénère les captures du manifeste (`public/screenshot-*.png`, en clair) et du README (`docs/screenshots/`, en clair et en sombre) depuis la démonstration
- `just fonts`: régénère `assets/fonts/` depuis @fontsource avec fonttools (par `uvx`), seulement si les polices changent

## Conventions

- Tokens de couleur et typographie: `docs/DESIGN.md`, déclarés dans `src/index.css`
  (`@theme`); n'utiliser que ces tokens.
- Fuseau Europe/Paris pour tout calcul de date; heures en 24 h, chiffres tabulaires.
- Aucune donnée d'EDT en dehors de `index.html` chiffré: rien d'EDT dans `public/`.
- Secrets `ICS_CYBER`, `ICS_DEV`, `STATICRYPT_PASSWORD`, `STATICRYPT_SALT`: en local
  dans `.env` (voir `.env.example`), en CI dans les secrets du dépôt; ne jamais les
  afficher dans un log, une issue ou une PR.
- Toute nouvelle décision technique va dans `docs/DECISIONS.md` (Dnnn).

## Langues

- Code: identifiants en anglais, commentaires en français.
- Commits, issues, PR: français, sujets Conventional Commits (`feat: ajoute ...`).
- Docs du dépôt (README, `docs/`, ce fichier): français.
- Interface: français uniquement, sans bibliothèque i18n.
- Docs utilisateur: aucune; le tutoriel d'installation est `docs/ZEUS-ICS.md`.
