<p align="center"><img src="assets/brand/logo.svg" alt="" width="96" height="96"></p>

# Créneausaure

Les emplois du temps cyber et dev de l'EPITA côte à côte sur trois semaines, avec
leurs créneaux libres en commun et des dinos. Page GitHub Pages protégée par mot
de passe, rafraîchie chaque nuit à 00:30.

<p align="center">
  <img src="docs/screenshots/vue-jour-mobile-clair.png" alt="Vue jour sur mobile en thème clair: cours cyber et dev côte à côte, têtes de classes à bascule du filtre, boutons d'installation et de réglages, créneaux libres communs hachurés en vert avec leurs dinos" width="300" height="649">
  <img src="docs/screenshots/vue-jour-mobile-sombre.png" alt="Vue jour sur mobile en thème sombre: les mêmes cours, créneaux libres et dinos sur fond bleu nuit, cartes cyber violettes et dev mandarine" width="300" height="649">
</p>

<p align="center">
  <img src="docs/screenshots/vue-semaine-bureau-clair.png" alt="Vue semaine sur ordinateur en thème clair: six jours avec deux sous-colonnes à bascule du filtre, examens, créneaux libres communs et dinos posés à leur mesure" width="800">
</p>

<p align="center">
  <img src="docs/screenshots/vue-semaine-bureau-sombre.png" alt="Vue semaine sur ordinateur en thème sombre: les mêmes six jours, examens, créneaux libres communs et dinos sur fond bleu nuit" width="800">
</p>

Captures prises sur les données de démonstration, en thème clair puis sombre, régénérées par `just screenshots`.

## Installer et désinstaller l'application

Le bouton rond à l'icône de téléchargement, à gauche de l'engrenage des réglages, ouvre
la boîte d'installation du navigateur quand il en a une, sinon l'aide de ce
navigateur, qui dit aussi comment désinstaller.

| Système                            | Installer                                                                                                | Désinstaller                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Chrome ou Edge sur Android         | bouton d'installation, ou menu, Ajouter à l'écran d'accueil (Edge: Ajouter au téléphone), puis Installer | rester appuyé sur l'icône, puis Désinstaller ou Supprimer (ou la glisser jusqu'à Désinstaller)   |
| Chrome sur Windows, macOS ou Linux | bouton d'installation, ou Installer à droite de la barre d'adresse                                       | dans la fenêtre de l'application, menu à trois points, Désinstaller Créneausaure, puis Supprimer |
| Chrome sur ChromeOS                | bouton d'installation, ou Installer à droite de la barre d'adresse                                       | clic droit sur l'icône dans le lanceur, Désinstaller, puis confirmer                             |
| Edge sur Windows, macOS ou Linux   | bouton d'installation, ou Installer à droite de la barre d'adresse                                       | `edge://apps`, Détails sous Créneausaure, puis Désinstaller                                      |
| iPhone et iPad (tout navigateur)   | Partager, Sur l'écran d'accueil, puis Ajouter                                                            | rester appuyé sur l'icône, Supprimer le signet (ou Supprimer l'app), puis confirmer              |
| Safari sur Mac (macOS 14 et plus)  | Fichier, Ajouter au Dock, puis Ajouter                                                                   | Finder, Aller, Départ, dossier Applications: glisser Créneausaure dans la Corbeille              |
| Firefox sur Android                | menu, Ajouter à l'écran d'accueil (ou Installer)                                                         | rester appuyé sur l'icône, puis Désinstaller ou Supprimer                                        |
| Samsung Internet                   | menu, Ajouter la page à, puis Écran d'accueil                                                            | rester appuyé sur l'icône, puis Désinstaller ou Supprimer                                        |
| Firefox sur Windows (143 et plus)  | icône Ajouter l'onglet à la barre des tâches, dans la barre d'adresse                                    | dans la fenêtre de l'application, icône Retirer l'onglet de la barre des tâches                  |

## Prérequis

- [Bun](https://bun.sh) 1.4.5
- [just](https://just.systems) et [lefthook](https://lefthook.dev)
- [actionlint](https://github.com/rhysd/actionlint) 1.7.12, lancé par `just check`:
  `go install github.com/rhysd/actionlint/cmd/actionlint@v1.7.12` ou le paquet de la distribution
- Facultatif: [gitleaks](https://gitleaks.io) pour la vérification des secrets avant commit

## Démarrer

```sh
just setup   # dépendances, Chromium pour Playwright, hooks git
just dev     # serveur de développement
just check   # format, lint, types, tests, build, e2e, poids de la page chiffrée
```

Mise en place des liens ICS Zeus, du mot de passe et de la publication:
[docs/ZEUS-ICS.md](docs/ZEUS-ICS.md).

## Licence

[MIT](LICENSE)
