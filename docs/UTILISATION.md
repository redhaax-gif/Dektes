# Utiliser Dektès

## Diagnostic

1. Ouvrir le fichier autonome ou le serveur. L’analyse démarre uniquement au clic. Le chargement initial d’une page hébergée révèle déjà les métadonnées de connexion à son hébergeur.
2. Choisir **Lancer l’analyse**. Un clic sur un état filtre le bilan. Déplier un groupe puis une ligne pour lire le critère visé et la valeur réellement observée.
3. Relancer dans le même onglet après un changement de configuration pour comparer à la première analyse. Utiliser **Changements** pour examiner les écarts. Une variation peut résulter du bruit de mesure ou d’une fenêtre redimensionnée.
4. Entre deux profils, exporter les états du premier, importer le JSON dans le second avant de lancer le test. Le format v1 contient la version et un tableau de 127 états dans l’ordre du [catalogue](observations.txt). Deux valeurs différentes toutes deux visibles ont le même état. Le fichier reste potentiellement distinctif.
5. Effacer le bilan pour repartir de zéro. Le fichier enregistré sur disque reste sous votre contrôle.

## Trois modes

- **Autonome** — Ouvrir `dist/index.html` ou servir ce seul fichier sur un hébergement statique. Les règles de stockage varient avec les URL fichier. Aucune sonde HTTP.
- **Serveur local** — Depuis la racine, exécuter `node server.mjs`. Adresse par défaut <http://127.0.0.1:8787>. La variable PORT permet de changer le port. Le serveur lit les sources au démarrage. Redémarrer après modification. Le navigateur interroge uniquement la même origine et omet les cookies sur la sonde. La boucle locale ne mesure aucune IP publique.
- **Serveur distant** — Utiliser une origine HTTPS dédiée et un frontal de confiance sur la même machine. Définir PUBLIC_ORIGIN sur l’origine exacte, par exemple `https://scan.example.org`, sans barre finale. Garder Node sur 127.0.0.1 et ne publier que le frontal. Le [Caddyfile](Caddyfile) est un exemple de test local sur 127.0.0.1 avec certificat fourni. Pour un hébergement, adapter le nom, les certificats et l’adresse d’écoute du frontal à l’infrastructure. Préserver Host et écraser systématiquement X-Dektes-IP, X-Dektes-Proto et X-Dektes-TLS avec les valeurs de la connexion entrante. Ne pas mettre de CDN devant ce frontal pour mesurer la connexion du navigateur. Désactiver les journaux d’accès et caches de cette origine. Limiter le débit et les tailles de requêtes au frontal.

L’adresse observée reste masquée à l’écran jusqu’au clic. L’adresse attendue se saisit dans le bandeau avant l’analyse et reste côté navigateur. Un écart vaut pour cette requête uniquement. Un accès IPv4 ne teste pas le trajet IPv6.

## Développement

Node.js 22 ou supérieur. Exécuter depuis la racine.

```sh
node build.mjs
node --test tests/*.test.mjs
bash tests/mint.sh
bash tests/tls.sh
```

La première commande reconstruit le livrable. Les tests Node couvrent le serveur et le fichier généré. Le test Mint demande Firefox dans /usr/lib/firefox, Bash, bubblewrap et des espaces de noms utilisateurs disponibles. Il crée un profil temporaire dans un espace réseau isolé. Le dernier test demande Bash, Caddy, curl et OpenSSL et utilise deux ports locaux temporaires avec un certificat éphémère. Aucun déploiement public nécessaire.

## Couverture et témoins

Le premier passage répète 35 mesures du navigateur pour vérifier leur stabilité immédiate. La comparaison de deux analyses est une étape distincte. La liste sous **Pourquoi certains contrôles sont-ils non testés ?** détaille les prérequis. Les incertitudes restent visibles même quand tous les tests logiciels passent.

| Mesure | Condition |
|---|---|
| Contexte local, affichage, langues, rendu et permissions | Disponible aussi dans le fichier autonome. Un contexte graphique indisponible rend ses propriétés indéterminées. |
| WebRTC local | Option volontaire. Aucun serveur ICE externe. Le navigateur peut utiliser le réseau local. Seules les catégories et la présence de masquage sont conservées dans l’onglet. |
| Préférence de thème HTTP, CSS sans script, filtrage et balise | Serveur Node. Une page isolée sans script charge sa feuille de style. Deux ressources inertes testent le filtrage. Une balise vide est vérifiée par un accusé de réception temporaire. |
| Persistance | Cocher le témoin volontaire, lancer une première analyse puis rouvrir dans les 15 minutes pour une seconde analyse. Le témoin fixe est supprimé à sa lecture. Le scanner ne peut pas prouver le redémarrage du navigateur. |
| IP et transport | Frontal HTTPS de confiance. Ajouter X-Dektes-Cipher comme dans le Caddyfile. Seule la famille atteinte est observée. La boucle locale ne révèle aucune IP publique. |
| Réseau, zone et langue | Table locale facultative maintenue par l’hébergeur. Aucune base réelle fournie. |
| Double pile forcée, DNS faisant autorité, STUN, UDP, caractéristiques TCP, stockage intersites | Non implémentés. Ces vérifications demandent des points de mesure indépendants. |

Pour le classement réseau, définir NETWORKS_FILE sur un fichier JSON local conforme à [cet exemple fictif](networks.example.json). La table est limitée à 4 096 préfixes IPv4 ou IPv6 et chargée au démarrage. La règle la plus précise l’emporte. N’utiliser que des données datées dont la redistribution est permise. Les champs descriptifs de la règle correspondante seront envoyés au navigateur. Les écarts de langue ou de zone ne démontrent aucune fuite.

## Validation continue

Le workflow GitHub Actions reconstruit le livrable et vérifie son identité, les tests Node, Firefox et Caddy. Il s’exécute sur les contributions, manuellement et chaque lundi à 06 h 27 UTC. Les tests Firefox comparent la liste exacte des contrôles non exécutés au premier passage, puis vérifient les options, une seconde visite, l’import et une interruption du serveur. Les tests unitaires des modules navigateur et média utilisent aussi des cas synthétiques. Le navigateur réel est vérifié séparément.
