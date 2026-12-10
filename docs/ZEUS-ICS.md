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
  sans activité; l'action keepalive du workflow l'évite, sinon le réactiver dans l'onglet
  Actions.
