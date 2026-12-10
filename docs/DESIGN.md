# Créneausaure - Design

## Principes

- Un carnet de dinos, pas un tableau de bord: fond crème pointillé, contours encre épais, ombres franches décalées, comme la fin des haricots.
- La comparaison d'abord: deux colonnes sur un même axe horaire, les créneaux libres en commun sont la seule chose qui attire l'oeil en couleur vive.
- Des dinos partout, tirés au hasard, mais jamais sur l'information: ils habitent les marges, les états vides et les transitions, un seul grand dino par écran.

## Tokens de couleur

| Token | Clair | Sombre | Usage | Contraste |
| --- | --- | --- | --- | --- |
| `fond` | #fff6e5 | #17131a | fond de page | - |
| `fond-points` | #ffc2dc | #3a2f3f | trame de points 1.5 px tous les 22 px | décoratif |
| `surface` | #fffdf8 | #241e29 | panneaux, en-tête | - |
| `encre` | #17131a | #fff6e5 | texte, contours, ombres | 17.1:1 sur fond |
| `encre-douce` | #5c5560 | #b8afb9 | texte secondaire, heures | 6.7:1 / 8.6:1 |
| `rose` | #ff2e88 | #ff2e88 | accent: logo, marqueur de l'heure, focus | 5.2:1 encre sur rose; jamais en texte sur fond clair |
| `rose-encre` | #17131a | #17131a | texte du bouton Entrer de l'écran de mot de passe, sombre dans les deux thèmes | 5.2:1 sur rose |
| `rose-texte` | #c9156a | #ff2e88 | liens et texte accentué | 5.2:1 / 5.2:1 |
| `cyber` | #a58bff | #a58bff | dino et pastille cyber | 6.8:1 encre sur lilas |
| `cyber-pale` | #e4dcff | #3b3160 | fond des cartes cyber | 14.0:1 / 10.9:1 |
| `dev` | #ffd23f | #ffd23f | dino et pastille dev | 12.7:1 encre sur citron |
| `dev-pale` | #fff0b3 | #4a3f12 | fond des cartes dev | 16.1:1 / 9.7:1 |
| `libre` | #6cc24a | #6cc24a | bande des créneaux libres communs | 8.3:1 encre sur vert |
| `libre-pale` | #d6f2c9 | #22401a | hachures de la bande libre | 15.2:1 / 10.8:1 |
| `examen` | #ff2e88 | #ff2e88 | contour tireté et étiquette Examen | 5.2:1 encre sur rose |
| `examen-encre` | #17131a | #17131a | texte de l'étiquette Examen, sombre dans les deux thèmes | 5.2:1 sur rose |
| `alerte` | #ffd23f | #ffd23f | bandeau données périmées (texte encre) | 12.7:1 |
| `alerte-encre` | #17131a | #17131a | texte et contour du bandeau données périmées, sombre dans les deux thèmes | 12.7:1 sur citron |
| `erreur` | #c9156a | #ff6aab | message de mot de passe incorrect | 5.2:1 / 6.9:1 |
| `dino-ombre` | #c9156a | identique | ombre interne du Créneausaure (les six autres dinos gardent leurs couleurs d'origine) | décoratif |
| `voile` | rgba(23,19,26,0.45) | identique | voile derrière la feuille de détail mobile | - |

Thème Clair, Sombre ou Système, au choix dans l'en-tête; Système, par défaut, suit `prefers-color-scheme`, même pendant que la page est ouverte (D030). Les classes se distinguent aussi par leur position (gauche cyber, droite dev), leur libellé et leur dino, jamais par la seule couleur.

## Typographie

- Titres, noms de jours, logo: Bagel Fat One 400 (Google Fonts).
- Texte et interface: Space Grotesk 400, 600, 700, avec `font-variant-numeric: tabular-nums` pour toutes les heures.
- Salles et codes: Space Mono 400, pour aligner les codes de salle.
- Échelle (px, telle que dessinée): 10 heures de l'axe et étiquettes Examen, 11 horaires, salles et mention de mise à jour, 12 à 13 titres de cartes (12 en vue semaine, 13 en vue jour), 14 à 15 texte et libellés, 20 date en vue jour mobile, 22 titre de semaine desktop, 26 nom en en-tête desktop, 28 titre du détail, 32 titre de l'écran de mot de passe. Interligne 1.2 pour les cartes, 1.05 pour Bagel. Nom du jour (date de la vue jour, têtes de jours): toujours complet; quand il ne tient pas sur une ligne dans la place mesurée, il rapetisse par pas de 0.5 px jusqu'à 17 px, plus petite taille lisible en Bagel, en gardant l'interligne de sa taille prévue; il ne s'abrège, à sa taille prévue, que si même 17 px ne suffit pas.

## Espacements, rayons, élévation

- Base 4 px: 4, 8, 12, 16, 24, 32, 48.
- Rayons: 6 px cartes de cours, 12 px panneaux, 999 px pastilles et sélecteurs.
- Contours: 2 px encre partout; 3 px sur l'élément actif.
- Élévation: une seule ombre, franche, `3px 3px 0 encre` pour le cours en cours et le panneau de détail, `6px 6px 0 encre` pour l'écran de mot de passe. Aucune ombre floue. Entre deux colonnes de cartes, l'écart tient l'ombre de 3 px plus 4 px de vide et l'anneau de focus (3 px décalé de 2 px): 8 px au moins.

## Mise en page et densité

- Vue jour (défaut sous 64rem): en-tête compact sur trois lignes (logo et dino d'humeur; sélecteurs Jour ou Semaine et semaine; flèches autour de la date avec la mention de mise à jour dessous), puis une ligne de têtes de colonnes (dino et libellé Cyber, dino et libellé Dev), puis l'axe horaire 8:00 à 20:00 à gauche (34 px) et les deux colonnes séparées de 8 px, à 0.86 px par minute (619 px), le reste défile. Les bandes libres traversent les deux colonnes.
- Vue semaine (défaut à partir de 64rem): en-tête sur une ligne (logo fixe qui tient lieu de dino d'en-tête, flèches autour de "Semaine du 7 au 11 décembre" avec la mise à jour dessous, sélecteurs à droite), têtes de jours au nom complet ("Mercredi 9", réduit si la colonne est trop étroite, "Mer 9" seulement quand même 17 px ne suffit pas) avec le jour courant en encre plein, cinq jours (samedi seulement s'il a des cours) de deux sous-colonnes cyber et dev séparées de 8 px, 12 px entre les jours, axe commun à gauche, 0.98 px par minute. Le panneau de détail occupe 360 px à droite. Choisie sous 64rem, la vue semaine garde une grille d'au moins 60rem qui défile à l'horizontale sous l'en-tête compact.
- En-tête: logo et nom, dino d'humeur, date écrite en entier sur une ligne ("mercredi 9 décembre", réduite si besoin pour tenir entre les flèches, "mer. 9 décembre" seulement quand même 17 px ne suffit pas), sélecteur Jour ou Semaine, sélecteur de semaine à trois positions (Préc., Cette sem., Suiv.; à partir de 82rem: Précédente, Cette semaine, Suivante), mention "mis à jour le 9 déc. à 00:31", sélecteur de thème au bout de la première ligne (à gauche du dino d'humeur sous 64rem, après le sélecteur de semaine au-delà). La mise en page de l'en-tête suit la largeur, pas la vue: compacte sous 64rem (les deux sélecteurs sur une ligne, celui des semaines passe dessous quand elle est trop étroite, 320 px), sur une ligne au-delà; entre 64rem et 82rem, le nom s'efface derrière le logo et les deux sélecteurs prennent la largeur de leurs libellés, courts pour les semaines, pour que le titre tienne sur une ligne à côté du sélecteur de thème.
- Carte de cours: ordre de priorité titre, puis horaires, puis salle; le titre est toujours le plus important, les horaires toujours lisibles, la salle s'efface la première. Aucun mot n'est coupé, ni par une césure ni en cours de mot: un titre trop long se tronque en fin de ligne par des points de suspension. Matière (2 lignes max, puis points de suspension), précédée de la pastille du type d'activité sur une carte empilée; horaires sous le titre, en entier sur une ligne ("10:30 - 12:00"), sinon coupés après le tiret sur deux lignes, sinon l'heure de début seule ("10:30", la fin se lisant sur l'axe); salles en Space Mono sur une ligne (points de suspension au-delà), ou "Distanciel" avec une caméra, en dernier, masquées plutôt que tranchées quand elles ne tiennent pas. Le padding vertical passe de 5 à 2 px avant qu'une ligne de titre ou d'horaires ne tombe. Une carte trop courte pour une ligne de titre et une d'horaires (45 min ou moins en vue jour, 30 min en vue semaine) met titre et horaires sur la même ligne, centrée: la plage entière si le titre y tient en entier, sinon le début seul, le titre tronqué avant les horaires. Le titre y garde toujours au moins ses trois premières lettres: le padding horizontal passe de 7 à 4 puis 2 px, puis l'heure de début passe en 10 px, plus petite taille lisible; sinon titre et heure de début (10 px) se serrent sur deux lignes à l'interligne 1, sans padding vertical, le padding horizontal descendant au besoin jusqu'à 0, le titre passant en 10 px en dernier recours; sans place même pour cela, le titre reste seul, avec toute la place. La règle, d'après la place mesurée, tient dans `cardLayout` (`src/lib/cardLayout.ts`, D025, D029).
- Cours parallèles d'une classe (groupes, options), même en partie: côte à côte dans la colonne, chacun sur une voie de même largeur, à 4 px l'un de l'autre (l'ombre de 3 px d'un cours en cours n'atteint pas le voisin; au focus, la carte passe au-dessus de ses voisines); une chaîne de chevauchements partage ses voies, deux cours bout à bout gardent toute la largeur. Ordre de lecture et de tabulation: début, puis de gauche à droite. Dans les sous-colonnes de la vue semaine, un cours parallèle s'écrit à la verticale de haut en bas, sans padding horizontal: le titre sur une ligne (12 px, interligne 1.2), puis les horaires dans une colonne à sa gauche (11 px, interligne 1.05), la plage entière ou, si elle dépasse la hauteur de la carte, l'heure de début; trop étroite pour deux colonnes, la voie met l'heure de début à la suite du titre, si le titre garde ses trois premières lettres. Trop courte pour l'heure de début à la verticale (cours de 30 minutes), la voie repasse à l'horizontale, titre et heure de début serrés sur deux lignes comme sur les plus petites cartes. Jamais coupés ni en syllabes: points de suspension au-delà; ni pastille de type, ni étiquette Examen (l'examen garde son contour tireté et "Examen" dans son nom accessible), ni salle; le détail donne le reste. Toute carte trop étroite pour l'heure de début à l'horizontale (panneau de détail ouvert sur un écran moyen) s'écrit de même à la verticale plutôt que de trancher ses horaires.
- Densité serrée: 4 px entre cartes, pas de marge morte; largeur minimale 320 px.

## Composants et états

- Carte de cours: défaut (fond pâle de la classe, contour 2 px, rayon 6 px, padding 5 px 7 px), survol (fond un cran plus vif), focus-visible (anneau rose 3 px décalé de 2 px), en cours (contour 3 px et ombre 3 px), passé (fond, contour et texte estompés à 0.72 un à un, l'anneau de focus restant plein; horaires passés en encre pour garder 4.5:1), examen (contour tireté rose 2 px et pastille rose Examen en haut, quel que soit l'état: en cours, il garde ce contour et prend l'ombre 3 px; passé, fond et texte sont estompés à 0.72 mais le contour et la pastille restent pleins pour garder 3:1 et 5.2:1; sans place pour sa ligne, la pastille passe en tête d'un titre sur deux lignes, ou devant le titre d'une carte courte s'il tient en entier à côté; sinon elle s'efface devant le titre, le contour tireté et le nom accessible disant encore l'examen), parallèle (voies impaires, la deuxième et la quatrième depuis la gauche: contour pointillé au lieu de plein, 3 px en cours, pour que deux voisines ne se ressemblent pas; un examen garde son tireté rose).
- Bandeau de période (en entreprise, férié...): au-dessus de l'axe horaire, en tête de la colonne de la classe, sur chaque jour couvert; 44 px de haut, fond pâle de la classe, contour 2 px, rayon 6 px, titre en gras ("En entreprise" pour l'intitulé Zeus `ENTREPRISE`) puis "toute la journée" en 11 px, titre seul sur deux lignes au plus en vue semaine; passé, estompé comme une carte passée. La rangée n'existe que les jours (en vue semaine, les semaines) qui ont une période. Annoncé "Cyber, En entreprise, toute la journée"; ouvre le panneau de détail, qui donne ses jours ("Du lundi 30 novembre au vendredi 4 décembre").
- Pastille de type d'activité ("TD", "TP noté"): 10 px gras, contour 1 px encre, rayon 999 px, sans fond propre, en tête du titre; omise quand l'intitulé donne déjà le type ("TP Réseaux"). Distanciel: caméra Lucide de 12 px et "Distanciel" en 11 px gras à la place des salles, lisible sans la couleur.
- Bande libre commune: hachures `libre-pale` à 135 degrés (6 px pleins, 6 px vides), contour 2 px `libre`, pastille centrée sur `surface` avec un petit dino de 18 px et "Libres ensemble 12:15 - 13:30" (sans dino si la bande fait moins de 32 px de haut). En vue semaine, la pastille ne montre que les heures et seulement pour les créneaux d'au moins une heure.
- Marqueur de l'heure: ligne rose 2 px traversant les colonnes; en vue jour, un petit dino de 22 px posé sur l'axe à gauche, l'heure qu'il couvrirait s'efface; en vue semaine, la ligne seule sur le jour courant.
- Sélecteurs (Jour ou Semaine, semaines): pastilles de 40 px de haut à contour encre (cible tactile de 44 px, contour compris), segments séparés par un trait encre, segment actif plein encre et texte crème. Boutons ronds de 44 px pour les flèches; désactivés aux bornes de la fenêtre avec opacité 40 %.
- Sélecteur de thème: pastille ronde de 36 px à contour encre (cible de 44 px), icône Lucide au trait de 16 px du thème choisi (soleil Clair, lune Sombre, écran Système); elle ouvre sous elle, aligné sur son bord droit, un menu `surface` à contour 2 px, rayon 12 px et ombre 3 px: légende "Thème" en 11 px `encre-douce`, puis trois lignes de 44 px, chacune cible entière de son choix (bouton radio rond de 16 px à contour encre, plein encre une fois choisi, icône de 18 px, libellé 14 px). Le menu apparaît en fondu; Échap ou un tap dehors le ferment. Le changement de thème est immédiat, sans transition de couleur.
- Panneau de détail: feuille du bas sur mobile (coins 18 px, poignée, voile encre à 45 %), panneau latéral de 360 px avec ombre 3 px à partir de 64rem. Contenu: pastille de classe avec son dino, bouton fermer rond, pastille Examen, titre Bagel 28 px, lignes à icône Lucide, chacune masquée quand le champ manque (horaires, type d'activité, salles en Space Mono une par ligne, distanciel, lien "Rejoindre sur Teams" en `rose-texte` souligné qui s'ouvre dans un nouvel onglet, enseignant, description sauf si elle ne fait que répéter le type), bouton Fermer plein encre. Ferme avec Échap, les boutons ou un tap dehors; le focus revient sur la carte. À partir de 64rem, sans voile: une autre carte remplace le cours affiché en fondu, et la colonne de la vue jour ne s'écarte du centre que si elle passerait sous le panneau, juste assez pour finir 24 px avant lui (D026).
- Écran de mot de passe: dino gardien de 150 px, tiré au hasard parmi les sept, debout derrière le parapet d'un rempart (pieds cachés par le mur, jambes visibles entre les merlons), puis une carte `surface` à ombre 6 px: titre, phrase "Le gardien du rempart demande le mot de passe. Une seule fois, promis.", champ de 48 px où chaque caractère masqué devient un mini Créneausaure de 20 px sur une case de 24 px (teintes `rose`, `cyber`, `dev` puis `libre` tour à tour, contour `encre` du thème, crème en sombre pour rester lisible sur le champ, sélection sur `fond-points`; le champ défile comme du texte), case "Se souvenir de moi" cochée, bouton Entrer rose plein à texte `rose-encre`. Erreur: contour du champ 3 px `erreur`, message sous le champ, dino inquiet. Chargement: bouton "Ouverture..." désactivé. Rempart, à la largeur de la carte en portrait: courtine entre deux tours de 56 px à fanion `rose`, merlons de 28 x 18 px séparés de créneaux de 14 px, y compris contre les tours, appareil de pierres en quinconce de 28 x 14 px au trait `encre` 2 px sur `surface`, meurtrière `encre` dans chaque tour, ombre franche 6 px `encre` (les fanions n'en ont pas); rempart et carte prennent une largeur multiple de 42 px (pleine largeur sans `round()`) pour que les merlons tombent juste et qu'aucun éclat de pierre ne touche une tour. Mobile en paysage (hauteur de 32rem au plus): rempart à gauche, carte resserrée (padding 16 px, écarts 10 px) à droite, tout tient sans défiler dès 360 px de haut.
- États: vide (jour sans cours: grand dino tiré, endormi, de 150 px centré, "Rien aujourd'hui." en Bagel 22 px et une phrase), chargement (avant le montage de React: en-tête réduit au logo, squelettes de cartes aux contours tiretés `encre-douce` qui pulsent, sauf avec `prefers-reduced-motion`, et dino tiré de 64 px avec "Ouverture de l'EDT..."), erreur (données de plus de 36 heures: bandeau citron `alerte` sous l'en-tête, dino tiré inquiet de 30 px et "Données du 9 déc. à 00:31: Zeus boude peut-être."; mot de passe incorrect: voir ci-dessus).
- Dinos: les six composants de la fin des haricots (`src/components/Dinos.tsx`: TRex, Triceratops, Stegosaure, Brachiosaure, Pterodactyle, BebeOeuf), repris tels quels avec leurs couleurs, plus le Créneausaure du logo. Chaque emplacement tire une espèce au hasard à l'ouverture, sans doublon sur un écran. Les couleurs de classe ne passent plus par les dinos: cyber et dev se distinguent par la position, le libellé et le fond des cartes. Humeurs: content, inquiet (celles des composants existants), plus endormi (yeux fermés, sans reflet ni sourcil) pour chaque espèce. Le dino d'en-tête prend l'humeur du jour affiché (en vue semaine, du jour retenu dans la semaine), cyber et dev confondus: endormi sans aucun cours, inquiet s'il y a un examen, content sinon; la règle tient dans `moodOf` (`src/lib/mood.ts`). À partir de 64rem, le logo qui en tient lieu reste fixe. En thème sombre, leur contour reste #17131a, sauf les dinos de saisie du mot de passe.

## Ton et textes

Français, tutoiement, court et complice, une pointe d'humour dino dans les états vides et les erreurs, jamais dans les informations de cours. Exemples: "Rien aujourd'hui. Le créneausaure fait la sieste.", "Données d'avant-hier: Zeus boude peut-être." Pas de traduction prévue; pas de texte dans les images.

## Mouvement

120 à 200 ms ease-out pour le changement de jour (glissement horizontal de 16 px et fondu), l'ouverture du panneau et le passage des sélecteurs. Chaque dino du mot de passe éclot en 160 ms (fondu, montée de 3 px depuis 40 %). Le dino d'en-tête change d'humeur sans animation. Tout mouvement est coupé avec `prefers-reduced-motion`.

## Accessibilité

WCAG AA: 4.5:1 texte, 3:1 contrôles. Navigation clavier complète (flèches gauche et droite pour les jours, Tab sur les cartes), anneau de focus rose visible, zones tactiles de 44 px minimum, dinos décoratifs en `aria-hidden`, chaque carte annoncée par sa classe puis son texte visible, "Cyber, Réseaux, 10:00 - 12:00, KB-604" (D017). Les cartes de cours, dont la hauteur est la durée, sont seules exemptées des 44 px.

## Jamais

- Pas de haricots.
- Pas de dégradé, de glassmorphism, d'ombre floue ni de néon.
- Pas d'emoji comme icône: icônes SVG Lucide au trait 2 px, ou dessins dino maison.
- Pas de dino posé sur une carte, une heure ou un texte.
- Pas de bordure colorée sur le seul côté gauche des cartes.
- Pas de rose en texte sur fond clair.
- Pas de couleur comme seul moyen de distinguer cyber et dev.
- Pas de dino fixe par classe: les dinos sont tirés au hasard, la classe se lit ailleurs.
