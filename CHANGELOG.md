# Journal des modifications

Format: [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions:
[SemVer](https://semver.org/lang/fr/).

## [0.5.0] - 2026-12-15

Finitions: dinos des bandes libres mieux placés, Dino+ plus fidèle, bande de fin de journée estompée jusqu'à la borne, mesures de performance plus fiables.

### Ajouté

- Dinos d'une bande libre posés à gauche et à droite de la pastille horaire quand ils y sont plus grands ([#182](https://github.com/RobinHil/creneausaure/pull/182)).

### Modifié

- Un seul observateur pour les tailles des pastilles au redimensionnement, un seul rendu par image ([#185](https://github.com/RobinHil/creneausaure/pull/185)).
- Mesures de `just perf` sur trois passages avec plafonds, et test de vitesse du tirage des dinos comparé à une boucle de référence ([#180](https://github.com/RobinHil/creneausaure/pull/180), [#181](https://github.com/RobinHil/creneausaure/pull/181)).
- Export inutile de `FLOOR_MARGIN` retiré ([#183](https://github.com/RobinHil/creneausaure/pull/183)).

### Corrigé

- Dinos du détail conservés quand Dino+ est éteint ([#187](https://github.com/RobinHil/creneausaure/pull/187)).
- Bande libre qui ferme la journée estompée jusqu'à la borne de l'axe, sur ordinateur et téléphone ([#189](https://github.com/RobinHil/creneausaure/pull/189)).

## [0.4.0] - 2026-12-15

Retours mobile: dinos plus vivants et plus stables, créneaux libres courts lisibles, détail et thèmes mieux tenus.

### Ajouté

- Humeur triste des sept dinos, posée dans le maximum de cartes de cours et dans le détail ([#152](https://github.com/RobinHil/creneausaure/pull/152), [#155](https://github.com/RobinHil/creneausaure/pull/155), [#159](https://github.com/RobinHil/creneausaure/pull/159)).
- Dinos contents sur tous les créneaux libres, même petits, et deux dinos d'espèces différentes autour de l'horaire des grandes bandes libres ([#159](https://github.com/RobinHil/creneausaure/pull/159), [#171](https://github.com/RobinHil/creneausaure/pull/171)).
- Chaque dino tourné à gauche ou à droite au hasard ([#154](https://github.com/RobinHil/creneausaure/pull/154)).
- Dino devant le nom du jour et dans les boutons de classe des têtes du calendrier ([#172](https://github.com/RobinHil/creneausaure/pull/172)).
- Réglage Dino+ pour ne garder que les dinos des cartes et des pastilles horaires ([#173](https://github.com/RobinHil/creneausaure/pull/173)).
- Têtes de classes grisées quand le filtre n'a pas de sens ([#151](https://github.com/RobinHil/creneausaure/pull/151)).

### Modifié

- Captures du README en clair et sombre, mobiles côte à côte puis bureau ([#149](https://github.com/RobinHil/creneausaure/pull/149)).
- Exports inutiles retirés et durée du fondu Dino+ reliée au token CSS ([#176](https://github.com/RobinHil/creneausaure/pull/176)).

### Corrigé

- Mêmes dinos conservés quand on ouvre, change ou ferme le détail ([#163](https://github.com/RobinHil/creneausaure/pull/163)).
- Ordre des espèces de l'axe varié à chaque écran, placement des doublons de la vue semaine tiré au hasard ([#164](https://github.com/RobinHil/creneausaure/pull/164), [#166](https://github.com/RobinHil/creneausaure/pull/166)).
- Pastille des créneaux libres courts réduite à la hauteur de leur bande, avec une forme compacte quand elle est trop basse, et gardée à l'ouverture et à la fermeture en vue semaine ([#160](https://github.com/RobinHil/creneausaure/pull/160), [#168](https://github.com/RobinHil/creneausaure/pull/168), [#170](https://github.com/RobinHil/creneausaure/pull/170)).
- Horaires des créneaux libres courts dégradés comme les autres libellés ([#147](https://github.com/RobinHil/creneausaure/pull/147)).
- Bouton Fermer du détail visible quand la barre d'adresse est en bas ([#146](https://github.com/RobinHil/creneausaure/pull/146)).
- Thème clair fidèle quand le navigateur force le mode sombre ([#150](https://github.com/RobinHil/creneausaure/pull/150)).
- Dinos des têtes du calendrier gardés quand Dino+ est éteint ([#175](https://github.com/RobinHil/creneausaure/pull/175)).
- Tests e2e de mouvement: attente de la fin du fondu avant de lire l'opacité ([#134](https://github.com/RobinHil/creneausaure/pull/134)).

## [0.3.0] - 2026-12-14

Retours des utilisateurs: lisibilité des cartes, thèmes, installation, filtre par classe et animations fluides.

### Ajouté

- Filtre de la vue sur une seule classe depuis la tête de colonne ([#71](https://github.com/RobinHil/creneausaure/issues/71)).
- Bandes libres refaites, avec option pour les masquer ([#70](https://github.com/RobinHil/creneausaure/issues/70)).
- Dinos posés à la mesure de chaque place libre ([#79](https://github.com/RobinHil/creneausaure/issues/79)).
- Examens étiquetés d'après le cours, avec toutes les informations du cours et les cas particuliers ([#118](https://github.com/RobinHil/creneausaure/issues/118)).
- Tous les champs Zeus affichés, dont le distanciel avec lien Teams ([#66](https://github.com/RobinHil/creneausaure/issues/66)).
- Menu Réglages: thème Clair, Sombre ou Système, affichage et déconnexion ([#72](https://github.com/RobinHil/creneausaure/issues/72), [#73](https://github.com/RobinHil/creneausaure/issues/73), [#126](https://github.com/RobinHil/creneausaure/issues/126)).
- Vues jour et semaine ajustées à la hauteur disponible, plage horaire étendue jusqu'à minuit avec débords estompés ([#68](https://github.com/RobinHil/creneausaure/issues/68), [#69](https://github.com/RobinHil/creneausaure/issues/69)).
- Feuille de détail mobile qui se déplie et se réduit au doigt ([#78](https://github.com/RobinHil/creneausaure/issues/78)).
- Application installable sur tous les systèmes, icône arrondie et désinstallation documentée ([#80](https://github.com/RobinHil/creneausaure/issues/80), [#119](https://github.com/RobinHil/creneausaure/issues/119)).
- Écran de connexion avec de vrais remparts et de petits dinos à la place des points du mot de passe ([#75](https://github.com/RobinHil/creneausaure/issues/75), [#76](https://github.com/RobinHil/creneausaure/issues/76)).

### Modifié

- Thème sombre plus vif, en nuit bleue, avec un fond plus sombre et des cartes dev ravivées ([#74](https://github.com/RobinHil/creneausaure/issues/74), [#117](https://github.com/RobinHil/creneausaure/issues/117)).
- Polices embarquées, sans aucune requête externe à l'exécution, puis allégées et intégrées une seule fois ([#67](https://github.com/RobinHil/creneausaure/issues/67), [#108](https://github.com/RobinHil/creneausaure/issues/108)).
- Animations fluides et mesurées ([#77](https://github.com/RobinHil/creneausaure/issues/77)).
- Content Security Policy durcie avec base-uri et form-action ([#109](https://github.com/RobinHil/creneausaure/issues/109)).
- Intégration continue: actionlint, installation et publication durcies ([#65](https://github.com/RobinHil/creneausaure/issues/65)).
- Chaque copie de travail a son propre port pour les tests e2e ([#97](https://github.com/RobinHil/creneausaure/issues/97)).

### Corrigé

- Événements de journée entière et sur plusieurs jours affichés ([#59](https://github.com/RobinHil/creneausaure/issues/59)).
- Colonnes Cyber et Dev séparées pour que l'ombre du cours en cours ne déborde plus ([#60](https://github.com/RobinHil/creneausaure/issues/60)).
- Cours parallèles d'une même classe affichés côte à côte ([#61](https://github.com/RobinHil/creneausaure/issues/61)).
- Nom du jour écrit en entier quand la place le permet ([#62](https://github.com/RobinHil/creneausaure/issues/62)).
- Colonne du jour gardée en place et navigation d'un cours à l'autre dans le panneau desktop ([#63](https://github.com/RobinHil/creneausaure/issues/63)).
- Focus aux bornes, heure au retour d'onglet et lecture de l'intervenant ([#64](https://github.com/RobinHil/creneausaure/issues/64)).
- Titre et horaire lisibles sur toutes les cartes, aucun mot coupé ([#90](https://github.com/RobinHil/creneausaure/issues/90), [#95](https://github.com/RobinHil/creneausaure/issues/95)).
- Ligne de l'heure lisible sur les cartes du thème sombre ([#111](https://github.com/RobinHil/creneausaure/issues/111)).
- Cartes verticales non couvertes et texte aligné ([#115](https://github.com/RobinHil/creneausaure/issues/115)).
- Espace vertical entre deux cours qui se suivent ([#116](https://github.com/RobinHil/creneausaure/issues/116)).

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

[0.5.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.5.0
[0.4.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.4.0
[0.3.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.3.0
[0.2.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.2.0
[0.1.0]: https://github.com/RobinHil/creneausaure/releases/tag/v0.1.0
