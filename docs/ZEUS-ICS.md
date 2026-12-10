# Brancher les emplois du temps Zeus

Ce tutoriel explique, de zéro, comment récupérer les liens ICS des classes cyber
et dev sur Zeus et les donner au dépôt, puis comment choisir le mot de passe et
publier la page. Compter 15 minutes.

## Ce qu'il faut avant de commencer

- Un compte EPITA qui peut se connecter à https://zeus.ionis-it.com
- Les droits d'administration sur le dépôt GitHub du projet.
- Un terminal avec `openssl` (macOS et Linux l'ont déjà).

## 1. Générer le lien ICS de la classe cyber

1. Ouvrir https://zeus.ionis-it.com et se connecter avec son compte EPITA.
2. Cliquer sur le bouton "Générer un lien ICS".
3. Choisir le type "Group".
4. Sélectionner le groupe Zeus de la classe cyber (un seul groupe).
5. Copier le lien généré. Il a la forme
   `https://zeus.ionis-it.com/api/group/<identifiant>/ics/<jeton>`.
6. Le coller tel quel dans un fichier temporaire, sans `?startDate=`: le
   workflow l'ajoute lui-même.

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
est normal de ne pas y voir les cours passés de la semaine.

Ces liens sont personnels: toute personne qui les a peut lire l'EDT. Ne jamais
les coller dans un fichier du dépôt, une issue ou une discussion.

## 4. Choisir le mot de passe et le sel

- Mot de passe: une phrase de passe d'au moins 16 caractères, facile à taper
  sur un téléphone, par exemple quatre ou cinq mots séparés par des tirets.
  Chacun ne la tapera qu'une fois par appareil.
- Sel: une valeur fixe qui permet à "se souvenir de moi" de survivre au
  rechiffrement de chaque nuit. La générer une fois:

```sh
openssl rand -hex 16
```

Le résultat fait 32 caractères hexadécimaux. Ne plus jamais le changer, sauf
pour déconnecter tout le monde volontairement.

## 5. Ajouter les secrets au dépôt

Sur GitHub, dans le dépôt: Settings, puis Secrets and variables, puis Actions,
puis New repository secret. Créer ces quatre secrets:

| Nom | Valeur |
| --- | --- |
| `ICS_CYBER` | lien de l'étape 1 |
| `ICS_DEV` | lien de l'étape 2 |
| `STATICRYPT_PASSWORD` | phrase de passe de l'étape 4 |
| `STATICRYPT_SALT` | sel de l'étape 4 |

Si une classe dépend un jour de plusieurs groupes Zeus, mettre un lien par
ligne dans le même secret.

## 6. Activer GitHub Pages

Settings, puis Pages, puis Source: choisir "GitHub Actions".

## 7. Lancer le premier déploiement

Onglet Actions, choisir le workflow "Publication", puis Run workflow sur la
branche main. Quand il est vert, ouvrir l'URL affichée dans le job de
déploiement, taper le mot de passe en laissant "se souvenir de moi" coché.

Ensuite, le workflow tourne seul chaque nuit à 00:30 heure de Paris.

## 8. Partager

Envoyer l'URL et la phrase de passe aux autres par un canal privé. Sur
téléphone, ajouter la page à l'écran d'accueil: Safari, bouton Partager, puis
"Sur l'écran d'accueil"; Chrome Android, menu, puis "Ajouter à l'écran
d'accueil" (ou "Installer l'application"). L'icône ouvre la page en plein
écran, sans barre d'adresse, et a besoin du réseau comme la page.

Sur iPhone et iPad, l'icône a son propre stockage, séparé de Safari: au premier
lancement depuis l'icône, retaper le mot de passe en laissant "se souvenir de
moi" coché. Sur Android, l'icône partage le stockage de Chrome et s'ouvre sans
mot de passe.

## Changer quelque chose plus tard

- Nouveau semestre ou nouveau groupe: regénérer le lien sur Zeus (étapes 1 et
  2), remplacer le secret, relancer le workflow (étape 7).
- Lien ICS diffusé par erreur: le regénérer sur Zeus et remplacer le secret.
- Nouveau mot de passe: remplacer `STATICRYPT_PASSWORD` et relancer le
  workflow. Tout le monde devra le retaper une fois.

## En cas de problème

- Le workflow échoue à l'étape de récupération: Zeus est peut-être
  indisponible; la version précédente reste en ligne. Relancer plus tard.
- La page dit que les données ont plus de 36 heures: regarder l'onglet Actions.
- Le workflow ne tourne plus: GitHub coupe les tâches planifiées après 60 jours
  sans activité; le job keepalive du workflow l'évite, sinon le réactiver dans l'onglet
  Actions.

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
| `DESCRIPTION` | presque toujours vide; sinon une seule ligne courte (`TP Noté`, `TD Noté`, `Délégués`, une note en majuscules sur un rattrapage) | `description` |
| `DTSTART`, `DTEND` | toujours en UTC (`20261207T080000Z`), jamais de date seule | `start`, `end`, convertis en heure de Paris |
| `DTSTAMP` | UTC, heure de génération | ignorée |
| `LOCATION` | vide ou une liste de salles séparées par `\,` (voir plus bas) | `room`, tel quel |
| `SEQUENCE` | toujours `0` | ignorée |
| `SUMMARY` | intitulé du cours ou type de période | `title`, `isExam` |
| `UID` | UUID v4 | `uid` |
| `URL` | seulement sur un événement en distanciel: lien Teams `https://teams.microsoft.com/meet/<numéro>?p=<code>` | ignorée pour l'instant |

Absents de tous les événements: `ORGANIZER`, `ATTENDEE`, `CATEGORIES`,
`STATUS` (aucun événement marqué annulé ou provisoire),
`RRULE`, `EXDATE`, `RECURRENCE-ID` (chaque séance est un événement à part),
`TRANSP`, `PRIORITY`, `VALARM`, propriétés `X-`.

### Enseignant et type d'activité

- Aucun enseignant, nulle part: ni `ORGANIZER`, ni ligne "Intervenant : ..."
  dans `DESCRIPTION`. Le champ `teacher` reste vide.
- Aucun champ de type d'activité (cours, TD, TP): le type n'apparaît que dans
  l'intitulé ou dans `DESCRIPTION` (`TP Noté`, `TD Noté`).

### Salles

`LOCATION` vaut l'une de ces formes, seule ou en liste séparée par `\,` (une
virgule après lecture), jusqu'à cinq salles pour un examen:

- code de salle seul (`SA101`), suivi d'une lettre (`SA102 B`) ou d'un libellé
  entre parenthèses (`SA101 (salle 1)`);
- bâtiment, tiret, code (`SB 12 - SB204`, `SB AB - SB301`);
- campus, tiret, amphithéâtre (`Site Fictif - 1er Amphithéâtre 2`);
- vide pour les périodes et pour le distanciel.

### Distanciel

Le seul événement en ligne n'a pas de `LOCATION` et porte le lien Teams dans
`URL`; `DESCRIPTION` reste vide.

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
fenêtre), mais la page ne range un cours que sous le jour de son début
(`src/lib/dayLayout.ts`, `coursesOn`): une semaine en entreprise s'affiche
vide.

### Intitulés particuliers

- `EXAMEN`: épreuves, repérées par `isExam`.
- `RATTRAPAGES`: sessions de rattrapage, avec salles, pas repérées comme
  examens.
