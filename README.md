# Dektès

**Que révèle votre navigateur ?** Dektès est un diagnostic libre en français. Explorez neuf familles de signaux, examinez les résultats et comparez deux configurations sans recourir à un service de test tiers.

[Mode d’emploi](docs/UTILISATION.md) · [Étude des cinq outils](docs/ETUDE.md) · [Confidentialité et limites](docs/security/threat-model.md)

![Accueil de Dektès](docs/accueil.png)

### Essayer

Téléchargez [le fichier autonome](dist/index.html) avec le bouton de téléchargement de GitHub puis ouvrez-le dans un navigateur moderne. Pour ajouter les observations HTTP, lancez `node server.mjs` avec Node.js 22 ou supérieur et ouvrez [la page locale](http://127.0.0.1:8787). Aucune dépendance npm.

### Interpréter

Les **127 entrées** forment un référentiel. Le bilan distingue les observations, les refus, les absences, les incertitudes et les contrôles non exécutés. Une API disponible ne prouve aucune transmission. Les tests réseau actifs DNS et STUN restent hors périmètre de cette version.

Un second passage compare les valeurs dans l’onglet. L’export JSON permet de comparer les états entre profils sans y inclure les valeurs brutes.

Licence GPL-3.0-only.
