# Créneausaure - Spécification

## Vue d'ensemble

Créneausaure (anciennement cd epita, pour cyber dev epita) est une page web statique qui affiche côte à côte les
emplois du temps de deux classes de l'EPITA, cyber et dev, sur trois semaines
(précédente, en cours, suivante). Elle reprend la charte de la fin des haricots
(fond crème, encre, rose, citron, lilas, dinos cartoon en SVG). Les données
viennent des liens ICS générés sur Zeus, récupérés chaque nuit à 00:30 heure de
Paris par GitHub Actions. La page est publiée sur GitHub Pages, chiffrée par
StaticCrypt, et le mot de passe se tape une seule fois par appareil.

## Utilisateurs et objectifs

- Étudiants cyber et dev (une dizaine de personnes au plus): voir d'un coup
  d'oeil qui a cours quand, et repérer les créneaux libres en commun.
- Administrateur (Robin): mettre en place et maintenir les liens ICS, le mot de
  passe et la publication, en suivant `docs/ZEUS-ICS.md`.

## Périmètre

### Inclus

- Deux classes fixes: cyber et dev, un groupe Zeus chacune.
- Fenêtre de trois semaines: lundi de la semaine précédente au dimanche de la
  semaine suivante, navigation par boutons uniquement dans cette fenêtre.
- Vue jour et vue semaine, au choix sur tous les appareils; par défaut vue
  semaine si la largeur est au moins 64rem, vue jour sinon; le choix est
  mémorisé sur l'appareil.
- Thème Clair, Sombre ou Système (par défaut, celui de l'appareil), au choix
  dans l'en-tête et mémorisé sur l'appareil; il s'applique dès l'écran de mot
  de passe. Le choix Clair reste le thème clair de base même quand le navigateur
  force un mode sombre sur les pages claires (Brave, Chromium), et le choix en
  cours est toujours coché dans le menu.
- Déconnexion depuis le menu Réglages: oublie le mot de passe mémorisé et
  revient à l'écran de mot de passe, préférences gardées.
- Bascule "Créneaux libres" dans le même menu: masque les bandes des créneaux
  libres en vue jour et en vue semaine pour n'afficher que l'EDT, choix
  mémorisé sur l'appareil.
- Bascule "Dino+" dans la section Affichage du même menu, activée par défaut:
  désactivée, la page ne garde que les dinos des cartes de cours, ceux des
  pastilles horaires des créneaux libres, ceux des têtes du calendrier (nom du
  jour, boutons de classe) et ceux du détail ouvert (pastille de classe, place
  sous le panneau), avec ceux de l'en-tête, du bandeau des données périmées et
  de l'état vide; les autres s'effacent en fondu. Choix
  mémorisé sur l'appareil (D062).
- Filtre de classe: toucher la tête "Cyber" ou "Dev" d'une colonne (vue jour)
  ou d'un jour (vue semaine) n'affiche que cette classe, sur toute la largeur;
  la retoucher rend les deux, toucher l'autre passe directement à elle. Avec
  une seule classe, les créneaux libres communs disparaissent et l'axe,
  l'état vide et l'humeur du dino ne suivent qu'elle. Choix mémorisé sur
  l'appareil (D048). Quand le jour affiché n'a aucun cours, ou que toutes les
  classes y ont exactement les mêmes cours, filtrer n'a pas de sens: les deux
  têtes restent affichées, grisées et sans effet, annoncées comme désactivées.
- Vue jour: un axe horaire vertical commun, deux colonnes (cyber, dev), une
  bande pour chaque créneau libre en commun, un marqueur de l'heure actuelle.
- Vue semaine: lundi à vendredi (samedi affiché seulement s'il a des cours),
  chaque jour avec ses deux colonnes sur l'axe horaire commun.
- Carte de cours: matière, horaires, salles ou mention "Distanciel", pastille
  du type d'activité ("TD", "TP noté"). Détail au tap ou au clic: tout ce que
  donne Zeus, une ligne par champ présent: matière, horaires, type d'activité,
  salles (une par ligne), distanciel et lien "Rejoindre sur Teams", enseignant,
  description brute, plus la durée, l'examen et sa raison, et les autres classes
  d'un cours commun. Un champ que le flux ne donne pas n'est pas affiché; ce que
  Zeus fournit réellement est décrit dans `docs/ZEUS-ICS.md`.
- Périodes d'une ou plusieurs journées (en entreprise, international,
  révisions, férié): un bandeau en tête de la colonne de la classe sur chaque
  jour couvert, en vue jour comme en vue semaine; la classe est occupée toute
  la journée, sans créneau libre commun ce jour-là.
- Signalement visuel des examens (intitulé ou description contenant partiel,
  examen, QCM, soutenance, rattrapage, etc., ou activité notée): contour tireté
  rouge et étiquette qui reprend ce qui est écrit ("Partiel", "TP noté"),
  expliquée dans le détail. Distanciel et cours communs à plusieurs classes:
  marque discrète sur la carte, ligne dans le détail.
- Dinos un peu partout, avec élégance, tirés au hasard: chaque emplacement
  (dino d'en-tête dont l'humeur suit la journée, têtes de colonnes cyber et dev,
  pastilles des créneaux libres, marqueur de l'heure, panneau de détail, états
  vide, chargement et erreur, écran de mot de passe) et chaque place libre assez
  grande (marges de la vue jour sur un écran large, créneaux libres hauts, bas
  et creux d'une colonne sans cours, place laissée par le détail) reçoit un dino
  pris au hasard parmi les six de la fin des haricots (T-Rex, Tricératops,
  Stégosaure, Brachiosaure, Ptérodactyle, Bébé dans l'oeuf) et le Créneausaure,
  tiré à chaque ouverture de la page, à la taille de sa place, sans jamais
  couvrir une information ni gêner un clic. Les cartes de cours portent aussi un
  dino quand elles ont de la place à côté de leur texte; chaque dino a une
  humeur selon son lieu (triste dans une carte de cours et dans le détail,
  content sur un créneau libre, comme l'en-tête et les états suivent leur règle)
  et regarde à gauche ou à droite au hasard. Pas de doublon sur un même écran
  tant que c'est possible; au-delà de sept dinos, toutes les espèces servent et
  les doublons sont éloignés les uns des autres (au moins un huitième de la diagonale de l'écran jusqu'à trente dinos, un dixième au-delà). Seuls le logo et l'icône d'application gardent le Créneausaure.
- Page installable partout où une page sans service worker le permet
  (Android, iPhone et iPad, Chrome et Edge sur ordinateur, Safari sur Mac),
  sans mode hors-ligne: bouton discret "Installer" qui ouvre la boîte du
  navigateur, ou aide propre au navigateur qui dit aussi comment désinstaller,
  absent dans l'application installée (D037, D041). Icône d'application à coins
  arrondis sur fond transparent là où le système l'affiche sans masque (GNOME,
  Windows), pleine là où il applique le sien (Android, ChromeOS, macOS, iOS).
- Rafraîchissement automatique chaque nuit à 00:30 Europe/Paris, et à chaque
  push sur main.
- Tutoriel complet `docs/ZEUS-ICS.md` pour générer les liens ICS et configurer
  le dépôt.

### Exclus

- Widget d'écran d'accueil: impossible pour une page web sur iOS et Android;
  sur Windows 11, les widgets d'une PWA exigent un service worker et des
  données lisibles sans mot de passe (#80).
- Notes, absences, notifications, édition de cours.
- Autres classes que cyber et dev, comptes individuels.
- API Zeus et connexion Microsoft EPITA.
- Mode hors-ligne (service worker).
- Semaines hors de la fenêtre de trois semaines.

## Parcours utilisateur

1. Première visite: l'utilisateur ouvre l'URL, voit l'écran de mot de passe
   avec un dino gardien, tape le mot de passe avec "se souvenir de moi" coché
   par défaut. Résultat: la page s'ouvre sur la vue par défaut de l'appareil,
   positionnée sur aujourd'hui.
2. Visite suivante: l'utilisateur rouvre l'URL ou l'icône installée.
   Résultat: la page s'ouvre directement, sans mot de passe, y compris après le
   rechiffrement de la nuit.
3. Mauvais mot de passe: l'utilisateur se trompe. Résultat: message d'erreur
   lisible, champ conservé, aucune donnée affichée.
4. Consulter aujourd'hui (vue jour): l'utilisateur voit les cours cyber à
   gauche et dev à droite sur le même axe horaire, de 8:00 à 20:00 au moins,
   étendu à l'heure pleine autour des cours du jour (minuit au plus, écrit
   "00:00"), qui occupe toute la hauteur de l'écran (en paysage sur un écran
   bas, 432 px au moins et la page défile).
   Résultat: la vue s'ouvre sur l'heure actuelle ou le premier cours, le cours
   en cours est mis en avant, l'heure actuelle est marquée, chaque créneau
   libre commun d'au moins 30 minutes sur l'axe apparaît comme une
   bande qui ne montre que ses horaires ("12:15 - 13:30"), sauf si les
   créneaux libres sont masqués depuis le menu Réglages. Un cours fini après minuit s'estompe vers le
   bord de l'axe et son détail donne ses vrais horaires.
5. Changer de jour: boutons précédent et suivant, et glissement horizontal sur
   mobile. Résultat: le jour change; aux bornes de la fenêtre le bouton est
   désactivé.
6. Changer de semaine: sélecteur à trois positions (précédente, en cours,
   suivante). Résultat: la vue affiche la semaine choisie, le jour sélectionné
   est le même jour de la semaine.
7. Basculer jour et semaine: un sélecteur dans l'en-tête. Résultat: la vue
   change et le choix est mémorisé sur l'appareil.
8. Voir un cours: tap ou clic sur une carte. Résultat: un panneau affiche le
   détail avec l'enseignant quand le flux le donne; Échap, un tap hors du panneau
   ou le bouton Fermer le ferme, bouton toujours visible sur mobile même quand la
   barre d'adresse du navigateur est en bas.
9. Week-end ou jour sans cours: Résultat: état vide avec dino endormi; un
   samedi ou un dimanche, la vue jour s'ouvre sur le lundi suivant.
10. Rafraîchissement nocturne (automatique): à 00:30 Europe/Paris, le workflow
    télécharge les deux flux, construit la page, la chiffre et la publie.
    Résultat: la page affiche "mis à jour le <date> à <heure>".
11. Zeus indisponible la nuit: Résultat: le workflow échoue avant le
    déploiement, la version précédente reste en ligne, et la page montre un
    avertissement si sa date de mise à jour a plus de 36 heures.
12. Mise en place (admin): Robin suit `docs/ZEUS-ICS.md`. Résultat: les secrets
    sont créés, le premier déploiement réussit, la page est accessible.
13. Changement de lien ICS ou de mot de passe (admin): Robin met à jour le
    secret et relance le workflow. Résultat: les nouvelles données sont en
    ligne; un changement de mot de passe ou de sel déconnecte tout le monde.
14. Se déconnecter: l'utilisateur ouvre le menu Réglages et choisit "Se
    déconnecter". Résultat: l'écran de mot de passe s'affiche, et le mot de
    passe est redemandé à la visite suivante; la vue et le thème choisis sont
    gardés.

## Modèle de données

Les données sont produites au build et intégrées dans index.html avant
chiffrement. Rien n'est stocké côté serveur.

```mermaid
erDiagram
    SNAPSHOT ||--|{ CLASS : contient
    CLASS ||--o{ COURSE : a
    SNAPSHOT {
        string generatedAt "ISO 8601, Europe/Paris"
        string windowStart "lundi de la semaine précédente"
        string windowEnd "dimanche de la semaine suivante"
    }
    CLASS {
        string id "cyber ou dev"
        string label "Cyber ou Dev"
    }
    COURSE {
        string uid "UID ICS"
        string classId
        string title
        string start "ISO 8601"
        string end "ISO 8601"
        stringArray rooms "salles de LOCATION, vide si aucune"
        string teacher "vide si absent"
        string activityType "CM, TD, TP ou vide"
        boolean graded "activité notée"
        boolean online "distanciel"
        string onlineUrl "URL brute du flux, vide si absente"
        string description "DESCRIPTION brute"
        boolean isExam
        boolean allDay "période d'une ou plusieurs journées"
    }
```

Préférences stockées dans le navigateur (localStorage): vue choisie (jour ou
semaine), thème choisi (clair, sombre ou système), affichage des créneaux
libres, classe filtrée (cyber, dev ou les deux), mot de passe mémorisé par
StaticCrypt.

## Architecture

```mermaid
flowchart LR
    subgraph Zeus["Zeus (zeus.ionis-it.com)"]
        ICSC["Flux ICS cyber"]
        ICSD["Flux ICS dev"]
    end
    subgraph GHA["GitHub Actions (cron 00:30 Europe/Paris, push main)"]
        F["fetch-schedule.ts (Bun + ical.js)"]
        J["snapshot.json"]
        B["vite build + vite-plugin-singlefile"]
        S["StaticCrypt (sel fixe, remember 0)"]
        K["keepalive (gh api, D016)"]
    end
    subgraph Secrets["Secrets du dépôt"]
        SC["ICS_CYBER"]
        SD["ICS_DEV"]
        SP["STATICRYPT_PASSWORD"]
        SS["STATICRYPT_SALT"]
    end
    subgraph Pages["GitHub Pages"]
        H["index.html chiffré"]
        M["manifest + icônes (publics)"]
    end
    U["Navigateur (mobile, desktop)"]
    SC --> F
    SD --> F
    ICSC --> F
    ICSD --> F
    F --> J --> B --> S --> H
    SP --> S
    SS --> S
    H --> U
    M --> U
```

- Chaque secret ICS peut contenir plusieurs URL, une par ligne, fusionnées dans
  la même classe (au cas où une classe dépend de plusieurs groupes Zeus).
- Le script ajoute `?startDate=<lundi de la semaine précédente>` à chaque URL,
  filtre la fenêtre de trois semaines, déduplique par UID et trie.
- Toute erreur réseau, HTTP ou de lecture ICS fait échouer le job avant le
  déploiement.

## Interfaces

- Écran mot de passe: gabarit StaticCrypt personnalisé à la charte.
- En-tête: logo, dino d'humeur, date affichée, sélecteur jour ou semaine,
  sélecteur de semaine, mention "mis à jour le ...", menu Réglages.
- Vue jour, vue semaine, panneau de détail, états vide, chargement et erreur.
- Variables de build: `ICS_CYBER`, `ICS_DEV`, `STATICRYPT_PASSWORD`,
  `STATICRYPT_SALT` (`STATICRYPT_PASSWORD` d'au moins 16 caractères, sinon le
  chiffrement échoue), `REQUIRE_SNAPSHOT=1` pour que le build échoue sans
  snapshot.json au lieu de prendre la démonstration, et `DEMO_SNAPSHOT=1`
  (`bun run build:demo`, pour les e2e) qui prend la démonstration même si
  snapshot.json existe; les deux ensemble sont refusés.
- Commandes: `bun run fetch` (génère snapshot.json), `bun run dev` (avec un
  snapshot de démonstration), `bun run build`, `bun run encrypt` (chiffre
  dist/index.html), `bun run size` (poids de la page chiffrée), `bun run test`,
  `bun run e2e`, `bun run perf`.

## Exigences non fonctionnelles

- Performance: index.html chiffré de moins de 400 Ko transférés, c'est-à-dire
  compressé en gzip (1 Ko = 1000 octets), vérifié par `bun run size` dans
  `just check`, polices embarquées comprises (D020, D036);
  affichage en moins de 2 s sur un mobile milieu de gamme en 4G après
  déchiffrement.
- Accessibilité: WCAG AA (contraste 4.5:1 texte, 3:1 contrôles), focus visible,
  navigation clavier, `prefers-reduced-motion` respecté, classes distinguées
  par texte et position, pas seulement par la couleur.
- Sécurité et confidentialité: liens ICS uniquement en secrets, jamais dans les
  logs ni le dépôt; aucune donnée d'EDT en clair sur Pages; mot de passe d'au
  moins 16 caractères, exigé par le chiffrement (D024); aucune requête hors de
  l'origine à l'exécution, polices comprises, garantie par une CSP (D036).
- Plateformes: Safari iOS 17+, Chrome Android récent, navigateurs desktop
  récents; largeur minimale 320 px.
- Langue et formats: interface en français uniquement, fuseau Europe/Paris,
  dates "mercredi 9 décembre", heures au format 24 h "08:30", chiffres
  tabulaires.
- Fiabilité: le planificateur GitHub peut décaler de quelques minutes; la page
  signale des données de plus de 36 heures.

## Stratégie de vérification

- Unitaires (Vitest): tirage des dinos (sept espèces possibles, pas de doublon
  sur un écran de sept emplacements ou moins, toutes les espèces et doublons
  éloignés au-delà), places libres de l'axe (ni carte ni pastille touchée), lecture ICS (fuseaux, cours sans salle, doublons),
  calcul de la fenêtre de trois semaines (y compris passage d'année et
  changement d'heure), détection des examens, calcul des créneaux libres
  communs, choix du jour par défaut le week-end.
- Intégration (Vitest): script de récupération sur des fichiers ICS de test
  servis localement, y compris réponses 503 et ICS invalide.
- Bout en bout (Playwright, viewports 390x844 et 1440x900): page compilée sur
  la démonstration et chiffrée avec un mot de passe de test; parcours 1 à 9; persistance du
  mot de passe après rechiffrement avec le même sel.
- Performance (`just perf`, Playwright, 390x844): vue jour affichée moins de
  2 s après le déchiffrement, en 4G avec un processeur ralenti 4x (médiane de
  5 mesures), lancée à la main hors de la CI.
- CI: actionlint, tests unitaires et e2e à chaque push; le workflow nocturne exécute les
  tests unitaires avant de publier.

## Risques et questions ouvertes

- Format des événements Zeus: vérifié en M1 (#6, `docs/ZEUS-ICS.md`, Forme des
  flux; échantillon `fixtures/ics/zeus-sample.ics`). Salle dans `LOCATION`;
  aucun enseignant dans les flux, le champ reste vide (D019). Revérifié le
  14 décembre 2026 sur les deux flux: toujours dix propriétés, aucun enseignant,
  code d'activité, groupe ni type d'activité hors de l'intitulé et de la
  description, aucune propriété `X-` ni `CATEGORIES`. Le détail ne peut montrer
  que ce que les flux contiennent (voir la question ouverte du jalon M5).
- Le paramètre `startDate` fonctionne (vérifié en M1): Zeus renvoie les
  événements qui se terminent à partir de cette date, sans borne de fin.
- Périodes en entreprise: un seul événement de plusieurs semaines, jamais en
  `VALUE=DATE`; repéré par sa durée et montré en bandeau sur chaque jour
  couvert (D021).
- Validité des liens ICS dans le temps (expiration, changement de semestre).
- Si le lien ICS fuit, n'importe qui peut lire l'EDT: le régénérer sur Zeus.

## Jalons

- M1, squelette: script de récupération sur un vrai flux, snapshot.json, page
  minimale vue jour à deux colonnes, chiffrement StaticCrypt, déploiement
  Pages planifié à 00:30.
- M2, coeur: vue semaine, navigation trois semaines, créneaux libres communs,
  détail, bascule de vue mémorisée, tests complets.
- M3, finition: charte complète et dinos, écran de mot de passe personnalisé,
  manifeste installable, états vide, chargement et erreur, keepalive, tutoriel
  finalisé.
- M4, retours: prise en charge complète des données Zeus, finitions d'interface,
  filtre de classe, dinos à la mesure des places, autonomie sans CDN, installation.
- M5, retours mobile: thème fidèle sur les navigateurs qui forcent le mode
  sombre, détail et créneaux libres lisibles sur petit écran, têtes de classes
  grisées quand le filtre n'a pas de sens, dinos dans les cartes, tristes ou
  contents selon leur lieu, tournés au hasard.
