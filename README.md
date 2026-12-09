<p align="center"><img src="assets/brand/logo.svg" alt="" width="96" height="96"></p>

# Créneausaure

Les emplois du temps cyber et dev de l'EPITA côte à côte sur trois semaines, avec
leurs créneaux libres en commun et des dinos. Page GitHub Pages protégée par mot
de passe, rafraîchie chaque nuit à 00:30.

## Prérequis

- [Bun](https://bun.sh) 1.4.5
- [just](https://just.systems) et [lefthook](https://lefthook.dev)
- Facultatif: [gitleaks](https://gitleaks.io) pour la vérification des secrets avant commit

## Démarrer

```sh
just setup   # dépendances, Chromium pour Playwright, hooks git
just dev     # serveur de développement
just check   # format, lint, types, tests, build, e2e
```

Mise en place des liens ICS Zeus, du mot de passe et de la publication:
[docs/ZEUS-ICS.md](docs/ZEUS-ICS.md).

## Licence

[MIT](LICENSE)
