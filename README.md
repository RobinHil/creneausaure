<p align="center"><img src="assets/brand/logo.svg" alt="" width="96" height="96"></p>

# Créneausaure

Les emplois du temps cyber et dev de l'EPITA côte à côte sur trois semaines, avec
leurs créneaux libres en commun et des dinos. Page GitHub Pages protégée par mot
de passe, rafraîchie chaque nuit à 00:30.

<p align="center">
  <img src="docs/screenshots/vue-jour-mobile.png" alt="Vue jour sur mobile: cours cyber et dev côte à côte, créneaux libres communs hachurés en vert" width="260">
  <img src="docs/screenshots/vue-semaine-bureau.png" alt="Vue semaine sur ordinateur: six jours avec deux sous-colonnes, examens et créneaux libres communs" width="560">
</p>

Captures prises sur les données de démonstration.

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
