# Dektès

[![Validation](https://github.com/redhaax-gif/dektes/actions/workflows/validation.yml/badge.svg)](https://github.com/redhaax-gif/dektes/actions/workflows/validation.yml)

**Que révèle votre navigateur ?** Dektès propose un diagnostic local et des mesures Internet facultatives. Comparez deux passages et examinez la source de chaque résultat.

[Mode d’emploi](docs/UTILISATION.md) · [Étude des cinq outils](docs/ETUDE.md) · [Confidentialité et limites](docs/security/threat-model.md)

![Accueil de Dektès](docs/accueil.png)

### Essayer

Sur Linux, décompressez [la dernière version](https://github.com/redhaax-gif/dektes/releases/latest) et lancez `node local-firefox.mjs` avec Node.js 22, Firefox, OpenSSL et certutil (libnss3-tools). Le profil temporaire dispose du HTTPS natif. Pour utiliser votre navigateur habituel en HTTP local, lancez `node server.mjs` et ouvrez <http://127.0.0.1:8787>. Le fichier [HTML autonome](dist/index.html) est réservé au diagnostic hors ligne.

### Mesurer sa connexion

1. Cochez **Mesurer ma connexion Internet** après avoir lu la liste des services. Laissez les options DNS, WebRTC et stockage actives pour la couverture maximale.
2. Lancez l’analyse et autorisez la fenêtre témoin. Sur une connexion lente, chaque passage peut prendre jusqu’à 65 secondes. Sélectionnez **Mesurer une seconde fois** dans les 15 minutes pour les contrôles de comparaison et de persistance.
3. Vérifiez les résultats incertains et les contrôles non exécutés. Une indisponibilité, un quota, l’absence d’IPv6 ou un navigateur restrictif peuvent limiter la couverture.

Les adresses IP, DNS et WebRTC sont affichées par défaut. Utilisez **Masquer les adresses** avant de partager votre écran. Les autres informations visibles, dont les noms de périphériques fournis par le navigateur, restent affichées.

Les essais de laboratoire sont exclus du total interprétable. Une absence d’API ou un statut de permission non pris en charge est une observation. Aucun score d’anonymat n’est déduit. Le rapport JSON exporte les états sans les valeurs brutes.

Licence GPL-3.0-only. La liste de langues dérivée de CLDR est sous [licence Unicode](docs/UNICODE-LICENSE.txt).
