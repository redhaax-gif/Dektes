# Dektès

[![Validation](https://github.com/redhaax-gif/dektes/actions/workflows/validation.yml/badge.svg)](https://github.com/redhaax-gif/dektes/actions/workflows/validation.yml)

**Que révèle votre navigateur ?** Dektès est un diagnostic libre en français. Explorez neuf familles de signaux, examinez les résultats et comparez deux configurations sans recourir à un service de test tiers.

[Mode d’emploi](docs/UTILISATION.md) · [Étude des cinq outils](docs/ETUDE.md) · [Confidentialité et limites](docs/security/threat-model.md)

![Accueil de Dektès](docs/accueil.png)

### Essayer

Téléchargez [le fichier autonome](dist/index.html) avec le bouton de téléchargement de GitHub puis ouvrez-le dans un navigateur moderne. Pour ajouter les observations HTTP, lancez `node server.mjs` avec Node.js 22 ou supérieur et ouvrez [la page locale](http://127.0.0.1:8787). Aucune dépendance npm.

Pour le mode le plus complet sans frontal sous Linux, lancer `node local-firefox.mjs` avec Firefox, OpenSSL et certutil (libnss3-tools). Dans le profil temporaire, utiliser **Analyse approfondie avec vérification en laboratoire**, puis lancer une deuxième analyse dans les 15 minutes. Le bilan distingue les échanges locaux et les observations qui nécessitent un témoin distant.

Le parcours approfondi peut lancer les **127 contrôles** avec le serveur Node, OpenSSL, IPv6 local et une fenêtre témoin autorisée. En hébergement, configurez le [second site de stockage](docs/UTILISATION.md). Le fichier HTML seul reste limité.

### Interpréter

Les **127 entrées** forment un référentiel. La mention **Labo seul** signale un test fonctionnel contrôlé sans mesure réelle de la connexion. Le compteur de lancement inclut aussi les tentatives indéterminées. Le bilan distingue les observations, les refus, les absences, les incertitudes et les contrôles non exécutés. Une API disponible ne prouve aucune transmission. Le laboratoire local vérifie IPv4, IPv6, DNS, UDP et TLS sur la machine. Le DNS public, STUN distant, la double pile Internet et les paramètres TCP détaillés restent hors couverture. Le bilan explique les prérequis de chaque ligne.

Un second passage compare les valeurs dans l’onglet. L’export JSON permet de comparer les états entre profils sans y inclure les valeurs brutes.

Licence GPL-3.0-only.
