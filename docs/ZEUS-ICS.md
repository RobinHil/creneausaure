# Brancher les emplois du temps Zeus

Ce tutoriel explique, de zéro, comment récupérer les liens ICS des classes cyber
et dev sur Zeus et les donner au dépôt, puis comment choisir le mot de passe et
publier la page. Compter 15 minutes.

## Ce qu'il faut avant de commencer

- Un compte EPITA qui peut se connecter à https://zeus.ionis-it.com
- Les droits d'administration sur le dépôt GitHub du projet (public, pour
  GitHub Pages gratuit).
- Un terminal avec `curl` et `openssl` (macOS et Linux les ont déjà).

## 1. Générer le lien ICS de la classe cyber

1. Ouvrir https://zeus.ionis-it.com et se connecter avec son compte EPITA.
2. Cliquer sur le bouton "Générer un lien ICS".
3. Choisir le type "Group".
4. Sélectionner le groupe Zeus de la classe cyber (un seul groupe).
5. Copier le lien généré. Il a la forme
   `https://zeus.ionis-it.com/api/group/<identifiant>/ics/<jeton>`.
6. Le coller tel quel dans un fichier temporaire, sans `?startDate=`: le
   workflow l'ajoute lui-même. Supprimer ce fichier une fois l'étape 5 faite.

## 2. Générer le lien ICS de la classe dev

Refaire l'étape 1 en sélectionnant le groupe Zeus de la classe dev. On obtient
un deuxième lien, différent du premier.

## 3. Vérifier les deux liens

Dans un terminal, pour chaque lien:

```sh
curl -s "<lien>" | head -n 20
```

La réponse doit commencer par `BEGIN:VCALENDAR` et contenir des blocs
`BEGIN:VEVENT`. Si on obtient une page HTML ou une erreur, regénérer le lien.
Sans `?startDate=`, Zeus ne renvoie que les événements pas encore terminés: il
est normal de ne pas y voir les cours passés de la semaine. La forme attendue
d'un flux est décrite à la fin de ce document (Forme des flux Zeus).

Ces liens sont personnels: toute personne qui les a peut lire l'EDT. Ne jamais
les coller dans un fichier du dépôt, une issue ou une discussion.

## 4. Choisir le mot de passe et le sel

- Mot de passe: une phrase de passe d'au moins 16 caractères, facile à taper
  sur un téléphone, par exemple quatre ou cinq mots séparés par des tirets.
  Chacun ne la tapera qu'une fois par appareil. Toute la protection de la page
  repose sur sa longueur.
- Sel: une valeur fixe qui permet à "se souvenir de moi" de survivre au
  rechiffrement de chaque nuit. La générer une fois:

```sh
openssl rand -hex 16
```

Le résultat fait 32 caractères hexadécimaux; le chiffrement refuse toute autre
forme. Ne plus jamais le changer, sauf pour déconnecter tout le monde
volontairement.

## 5. Ajouter les secrets au dépôt

Sur GitHub, dans le dépôt: Settings, puis Secrets and variables, puis Actions,
puis New repository secret. Créer ces quatre secrets, avec exactement ces noms:

| Nom | Valeur |
| --- | --- |
| `ICS_CYBER` | lien de l'étape 1 |
| `ICS_DEV` | lien de l'étape 2 |
| `STATICRYPT_PASSWORD` | phrase de passe de l'étape 4 |
| `STATICRYPT_SALT` | sel de l'étape 4 |

Si une classe dépend un jour de plusieurs groupes Zeus, mettre un lien par
ligne dans le même secret: les cours de tous les groupes sont fusionnés, sans
doublon.

## 6. Activer GitHub Pages

Settings, puis Pages, puis Source: choisir "GitHub Actions". GitHub crée
l'environnement `github-pages`, limité à la branche main.

## 7. Lancer le premier déploiement

Onglet Actions, choisir le workflow "Publication", puis Run workflow sur la
branche main. Il lance trois jobs, `deploy` après `build` et `keepalive` en
parallèle:

- `build`: tests unitaires, récupération des flux Zeus, build, chiffrement, et
  poids de la page affiché pour information (au-delà de 400 Ko gzip, l'étape
  est signalée sans bloquer la publication);
- `deploy`: publication sur GitHub Pages;
- `keepalive`: garde la tâche planifiée active (voir En cas de problème).

Quand il est vert, ouvrir l'URL affichée sous le job `deploy` (aussi visible
dans Settings, puis Pages), taper le mot de passe en laissant "se souvenir de
moi" coché. L'en-tête de la page indique "mis à jour le <date> à <heure>".

Ensuite, le workflow tourne seul chaque nuit à 00:30 heure de Paris, et à
chaque push sur main.

## 8. Partager

Envoyer l'URL et la phrase de passe aux autres par un canal privé. La page
s'ouvre dans tout navigateur récent; avec Safari avant la version 16.4, le bon
mot de passe mène au message "Ce navigateur est trop ancien pour ouvrir l'EDT."

Installer la page comme une application: le bouton rond à l'icône de
téléchargement, à gauche de l'engrenage des réglages, ouvre la boîte d'installation
de Chrome et d'Edge (Android, Windows, macOS, Linux), ou la marche à suivre des
autres navigateurs: sur iPhone et iPad, bouton Partager, puis "Sur l'écran
d'accueil"; sur Mac, Safari, menu Fichier, puis "Ajouter au Dock" (macOS 14 et
plus). L'icône ouvre la page en plein écran, sans barre d'adresse, et charge
toujours la dernière publication: elle a besoin du réseau comme la page. Le même
bouton, dans un onglet du navigateur, dit aussi comment désinstaller
l'application; la marche à suivre de chaque système est dans le
[README](../README.md#installer-et-désinstaller-lapplication).

Sur iPhone et iPad, l'icône a son propre stockage, séparé de Safari: au premier
lancement depuis l'icône, retaper le mot de passe en laissant "se souvenir de
moi" coché. Sur Android, l'icône partage le stockage de Chrome et s'ouvre sans
mot de passe.

## Changer quelque chose plus tard

Un changement de secret ne relance rien: après chaque remplacement, relancer
le workflow (étape 7) ou attendre la nuit suivante.

- Nouveau semestre ou nouveau groupe: regénérer le lien sur Zeus (étapes 1 et
  2), vérifier le lien (étape 3), remplacer le secret, relancer le workflow.
- Lien ICS diffusé par erreur: le regénérer sur Zeus, remplacer le secret et
  relancer le workflow.
- Nouveau mot de passe: remplacer `STATICRYPT_PASSWORD` et relancer le
  workflow. Tout le monde, icônes d'écran d'accueil comprises, devra le
  retaper une fois.
- Déconnecter tout le monde sans changer le mot de passe: remplacer
  `STATICRYPT_SALT` par un nouveau sel (étape 4) et relancer le workflow.

## En cas de problème

Dans chaque cas, la version précédente reste en ligne tant que le job `deploy`
n'a pas tourné. Les messages d'erreur des scripts ne citent jamais la valeur
d'un secret.

- Le workflow est rouge dès le premier déploiement: ouvrir le job `build`.
  - "ICS_CYBER manquant" ou "ICS_DEV manquant" à l'étape Récupération des flux
    Zeus, "STATICRYPT_PASSWORD manquant" ou "STATICRYPT_SALT manquant" à
    l'étape Chiffrement: le secret n'existe pas ou son nom est mal écrit
    (étape 5).
  - "STATICRYPT_SALT doit compter 32 caractères hexadécimaux": regénérer le
    sel (étape 4).
  - "STATICRYPT_PASSWORD doit compter au moins 16 caractères": choisir une
    phrase de passe plus longue (étape 4); chacun devra la ressaisir une fois.
  - "URL invalide" ou "ICS invalide": le secret ne contient pas un lien ICS
    Zeus, ou Zeus renvoie autre chose qu'un calendrier; vérifier le lien
    (étape 3).
  - Le job `deploy` échoue alors que `build` est vert: vérifier que la source
    de Pages est "GitHub Actions" (étape 6).
- Zeus est indisponible: l'étape Récupération des flux Zeus échoue avec "réponse
  HTTP <code>", "erreur réseau" ou "délai de 30 s dépassé", en nommant le
  secret et la ligne en cause. Relancer plus tard; une réponse HTTP 401, 403
  ou 404 qui persiste indique un lien révoqué: le regénérer sur Zeus.
- La page affiche le bandeau "Données du <date> à <heure>: Zeus boude peut-être.": la
  dernière publication réussie a plus de 36 heures. Regarder l'onglet Actions:
  le workflow a échoué (voir ci-dessus) ou ne tourne plus (voir ci-dessous).
- Le workflow ne tourne plus la nuit: GitHub coupe les tâches planifiées d'un
  dépôt public après 60 jours sans activité. Le job `keepalive` réactive le
  workflow à chaque exécution, sans commit. S'il est seul rouge, la
  publication a quand même eu lieu (`build` et `deploy` verts); si le workflow a malgré tout été désactivé, onglet
  Actions, workflow "Publication", puis Enable workflow, et relancer
  (étape 7).
- L'icône d'écran d'accueil:
  - redemande le mot de passe sur iPhone ou iPad: normal au premier lancement
    (étape 8), puis après un changement de mot de passe ou de sel;
  - affiche une erreur hors réseau: normal, elle n'a pas de mode hors ligne;
  - montre des données anciennes: c'est la dernière publication, comme l'URL;
    voir le bandeau des 36 heures ci-dessus.
- L'étape Poids de la page est signalée en échec: la page réelle dépasse 400
  Ko gzip. Elle est quand même publiée, mais s'ouvre plus lentement sur
  mobile; à signaler dans une issue, sans y coller de donnée d'EDT.

## Forme des flux Zeus

Constat sur les vrais flux cyber et dev du 10 décembre 2026 (84 et 90
événements avec `startDate=2026-11-30`). L'échantillon anonymisé
`fixtures/ics/zeus-sample.ics` reprend chaque forme ci-dessous, avec des
valeurs fictives.

### Requête

- `startDate=AAAA-MM-JJ` fonctionne: Zeus renvoie les événements qui se
  terminent à partir de cette date. Sans le paramètre, il part de l'instant de
  la requête.
- Pas de borne de fin: le flux va jusqu'à la fin de l'année scolaire (août).
  Le script filtre lui-même la fenêtre de trois semaines.
- Les cours communs aux deux classes portent le même UID dans les deux flux
  (39 sur 84): chaque classe garde sa copie.

### Calendrier

- Généré par Ical.Net (`PRODID:-//github.com/rianjs/ical.net//NONSGML ical.net 4.0//EN`),
  `VERSION:2.0`, fins de ligne CRLF, lignes longues pliées (RFC 5545).
- Ni `VTIMEZONE`, ni `CALSCALE`, ni `METHOD`, ni `X-WR-CALNAME`.

### Propriétés d'un événement

Chaque `VEVENT` a toujours les mêmes neuf propriétés, plus `URL` en distanciel,
dans l'ordre alphabétique,
sans aucun paramètre (`;TZID=`, `;VALUE=`, `;CN=`):

| Propriété | Forme | Usage |
| --- | --- | --- |
| `CLASS` | toujours `PUBLIC` | ignorée |
| `DESCRIPTION` | presque toujours vide; sinon une seule ligne courte (`TP Noté`, `TD Noté`, `Délégués`, une note en majuscules sur un rattrapage) | `description`, et `activityType`, `graded`, `isExam` |
| `DTSTART`, `DTEND` | toujours en UTC (`20261207T080000Z`), jamais de date seule | `start`, `end`, convertis en heure de Paris |
| `DTSTAMP` | UTC, heure de génération | ignorée |
| `LOCATION` | vide ou une liste de salles séparées par `\,` (voir plus bas) | `rooms`, une entrée par salle |
| `SEQUENCE` | toujours `0` | ignorée |
| `SUMMARY` | intitulé du cours ou type de période | `title`, `isExam`, `activityType` à défaut de `DESCRIPTION` |
| `UID` | UUID v4 | `uid` |
| `URL` | seulement sur un événement en distanciel: lien Teams `https://teams.microsoft.com/meet/<numéro>?p=<code>` | `onlineUrl`, et `online` |

Absents de tous les événements: `ORGANIZER`, `ATTENDEE`, `CATEGORIES`,
`STATUS` (aucun événement marqué annulé ou provisoire),
`RRULE`, `EXDATE`, `RECURRENCE-ID` (chaque séance est un événement à part),
`TRANSP`, `PRIORITY`, `VALARM`, propriétés `X-`.

### Enseignant et type d'activité

- Aucun enseignant, nulle part: ni `ORGANIZER`, ni ligne "Intervenant : ..."
  dans `DESCRIPTION`. Le champ `teacher` reste vide.
- Aucun champ de type d'activité (cours, TD, TP): le type n'apparaît que dans
  l'intitulé ou dans `DESCRIPTION` (`TP Noté`, `TD Noté`). `src/lib/ics.ts` y
  cherche `CM`, `TD` ou `TP` en mot entier et en capitales, d'abord dans
  `DESCRIPTION`, et "noté" (avec son accent) pour `graded` (D022).
- Aucun groupe ni aucune annulation (`STATUS`): rien à lire.

### Salles

`LOCATION` vaut l'une de ces formes, seule ou en liste séparée par `\,` (une
virgule après lecture), jusqu'à cinq salles pour un examen:

- code de salle seul (`SA101`), suivi d'une lettre (`SA102 B`) ou d'un libellé
  entre parenthèses (`SA101 (salle 1)`);
- bâtiment, tiret, code (`SB 12 - SB204`, `SB AB - SB301`);
- campus, tiret, amphithéâtre (`Site Fictif - 1er Amphithéâtre 2`);
- vide pour les périodes et pour le distanciel.

`src/lib/ics.ts` découpe la liste sur les virgules: `rooms` garde une salle
par entrée, dans l'ordre du flux.

### Distanciel

Le seul événement en ligne n'a pas de `LOCATION` et porte le lien Teams dans
`URL`; `DESCRIPTION` reste vide. Un événement avec `URL` est `online`; la page
n'en fait un lien cliquable que s'il est en `https:` sur un domaine Teams ou
Microsoft (`src/lib/meeting.ts`, D022). Le lien reste dans la page chiffrée.

### Périodes sur une ou plusieurs journées

Toujours des `DATE-TIME` en UTC, jamais `VALUE=DATE`, sans `LOCATION` ni
`DESCRIPTION`, avec des heures de fin irrégulières (heure de Paris):

| `SUMMARY` | Début | Fin | Exemple |
| --- | --- | --- | --- |
| `ENTREPRISE` | 00:00 | 22:45, 11 à 28 jours plus tard | du lundi 23 novembre au dimanche 6 décembre 2026 |
| `ENTREPRISE` | lundi 00:15 | dimanche 00:00 | été |
| `International` | lundi 00:00 | dimanche 00:30, quatre semaines | été |
| `Révisions` | 00:00 | 23:45 le même jour | |
| `Férié` | 00:00 | 23:30 le même jour | |

Une période en entreprise couvre donc des semaines entières d'un seul
événement, qui commence avant la fenêtre affichée quand elle chevauche son
début. `bun run fetch` la garde dans `snapshot.json` (elle chevauche la
fenêtre) avec `allDay: true`, comme tout événement d'au moins 20 heures ou en
`VALUE=DATE` (D021); la page la montre en bandeau sur chaque jour couvert
(`src/lib/dayLayout.ts`, `periodsOn`).

### Intitulés particuliers

- `EXAMEN`: épreuves, repérées par `isExam`, étiquette "Examen".
- `RATTRAPAGES`: sessions de rattrapage, avec salles, repérées comme
  examens (étiquette "Rattrapage").
- `TP Noté`, `TD Noté` en description: activités notées, repérées comme
  examens (étiquette "TP noté", "TD noté").
- Une note en majuscules sur un rattrapage en description (`RATTRAPAGE POUR UN
  AUTRE GROUPE`) dit un cours rattrapé, pas une épreuve: "rattrapage" ne compte
  que dans l'intitulé (`src/lib/exam.ts`, D043).
