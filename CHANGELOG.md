# Journal des modifications

Format: [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions:
[SemVer](https://semver.org/lang/fr/).

## [0.2.0] - 2026-12-10

Finition: dinos, thème sombre, installation sur l'écran d'accueil, page bornée
en poids et lecture validée sur les vrais flux Zeus.

### Ajouté

- Dinos tirés au hasard, sans doublon sur un même écran ([#18](https://github.com/RobinHil/creneausaure/issues/18)).
- Humeur du dino d'en-tête selon la journée affichée ([#19](https://github.com/RobinHil/creneausaure/issues/19)).
- États vide et chargement ([#20](https://github.com/RobinHil/creneausaure/issues/20)).
- Bandeau d'avertissement quand les données ont plus de 36 heures ([#21](https://github.com/RobinHil/creneausaure/issues/21)).
- Écran de mot de passe à la charte, avec le dino gardien du rempart ([#22](https://github.com/RobinHil/creneausaure/issues/22)).
- Thème sombre selon le réglage du système ([#23](https://github.com/RobinHil/creneausaure/issues/23)).
- Page installable sur l'écran d'accueil ([#24](https://github.com/RobinHil/creneausaure/issues/24)).
- Transitions animées, désactivées quand le système demande moins d'animations ([#25](https://github.com/RobinHil/creneausaure/issues/25)).

### Modifié

- Publication planifiée gardée active par un appel à l'API GitHub ([#26](https://github.com/RobinHil/creneausaure/issues/26)).
- Accessibilité WCAG AA vérifiée sur les écrans principaux, dans les deux thèmes ([#27](https://github.com/RobinHil/creneausaure/issues/27)).
- Affichage de la vue jour mesuré après déchiffrement en 4G, sous 2 s ([#28](https://github.com/RobinHil/creneausaure/issues/28)).
- Lecture validée sur les vrais flux Zeus, avec un échantillon anonymisé versionné ([#6](https://github.com/RobinHil/creneausaure/issues/6)).
- Page compressée avant chiffrement et bornée à 400 Ko gzip; un navigateur trop ancien affiche un message au lieu d'une page blanche ([#7](https://github.com/RobinHil/creneausaure/issues/7)).
- Tutoriel de mise en place `docs/ZEUS-ICS.md` finalisé ([#29](https://github.com/RobinHil/creneausaure/issues/29)).

### Corrigé

- L'EDT s'affiche même quand les polices Google Fonts ne répondent pas ([#50](https://github.com/RobinHil/creneausaure/issues/50)).

### À venir

- Milestone M4 - Retours: retours des utilisateurs ([#59](https://github.com/RobinHil/creneausaure/issues/59) à [#80](https://github.com/RobinHil/creneausaure/issues/80)).

## [0.1.0] - 2026-12-10

Première version: la page chiffrée publiée chaque nuit avec les vues jour et
semaine.

### Ajouté

- Génération de `snapshot.json` depuis les flux ICS cyber et dev ([#1](https://github.com/RobinHil/creneausaure/issues/1)).
- Échec de la récupération sur une erreur Zeus, sans afficher les liens des flux ([#2](https://github.com/RobinHil/creneausaure/issues/2)).
- Vue jour à deux colonnes, cyber et dev ([#3](https://github.com/RobinHil/creneausaure/issues/3)).
- Page protégée par mot de passe avec StaticCrypt, mot de passe mémorisé sur l'appareil ([#4](https://github.com/RobinHil/creneausaure/issues/4)).
- Publication sur GitHub Pages chaque nuit à 00:30 ([#5](https://github.com/RobinHil/creneausaure/issues/5)).
- Navigation de jour en jour sur trois semaines: précédente, en cours, suivante ([#8](https://github.com/RobinHil/creneausaure/issues/8)).
- Créneaux libres communs aux deux classes en vue jour ([#9](https://github.com/RobinHil/creneausaure/issues/9)).
- Cours en cours mis en avant et marqueur de l'heure actuelle ([#10](https://github.com/RobinHil/creneausaure/issues/10)).
- Examens signalés par une étiquette ([#11](https://github.com/RobinHil/creneausaure/issues/11)).
- Détail d'un cours au tap ou au clic ([#12](https://github.com/RobinHil/creneausaure/issues/12)).
- Sélecteur de semaine à trois positions ([#13](https://github.com/RobinHil/creneausaure/issues/13)).
- Vue semaine avec deux sous-colonnes par jour ([#14](https://github.com/RobinHil/creneausaure/issues/14)).
- Bascule entre vue jour et vue semaine, choix mémorisé ([#15](https://github.com/RobinHil/creneausaure/issues/15)).
- Changement de jour par glissement horizontal sur mobile ([#16](https://github.com/RobinHil/creneausaure/issues/16)).
- Tests de bout en bout des parcours 1 à 9 sur la page chiffrée ([#17](https://github.com/RobinHil/creneausaure/issues/17)).

### Sécurité

- Lecture de l'enseignant dans un flux ICS en temps linéaire, même sur une longue suite de lignes vides ([#45](https://github.com/RobinHil/creneausaure/pull/45)).
- Page en clair supprimée aussi quand le chiffrement échoue dès la création du dossier temporaire ([#45](https://github.com/RobinHil/creneausaure/pull/45)).
- Installation des dépendances sans scripts dans le job de publication qui reçoit les secrets ([#45](https://github.com/RobinHil/creneausaure/pull/45)).

### Connu

- La récupération n'est pas encore validée sur les vrais flux Zeus ([#6](https://github.com/RobinHil/creneausaure/issues/6)).
- La taille de la page chiffrée n'est pas encore bornée à 400 Ko ([#7](https://github.com/RobinHil/creneausaure/issues/7)).

[0.2.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.2.0
[0.1.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.1.0
