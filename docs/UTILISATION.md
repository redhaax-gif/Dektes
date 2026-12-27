# Utiliser Dektès

## Diagnostic

1. Ouvrir le fichier autonome ou le serveur. L’analyse démarre uniquement au clic. Le chargement initial d’une page hébergée révèle déjà les métadonnées de connexion à son hébergeur.
2. Choisir **Lancer l’analyse**. Un clic sur un état filtre le bilan. Déplier un groupe puis une ligne pour lire le critère visé et la valeur réellement observée.
3. Relancer dans le même onglet après un changement de configuration pour comparer à la première analyse. Utiliser **Changements** pour examiner les écarts. Une variation peut résulter du bruit de mesure ou d’une fenêtre redimensionnée.
4. Entre deux profils, exporter les états du premier, importer le JSON dans le second avant de lancer le test. Le format v1 contient la version et un tableau de 127 états dans l’ordre du [catalogue](observations.txt). Deux valeurs différentes toutes deux visibles ont le même état. Le fichier reste potentiellement distinctif.
5. Effacer le bilan pour repartir de zéro. Le fichier enregistré sur disque reste sous votre contrôle.

## Modes disponibles

- **Autonome** — Ouvrir `dist/index.html` ou servir ce seul fichier sur un hébergement statique. Les règles de stockage varient avec les URL fichier. Aucune sonde HTTP.
- **Serveur local** — Depuis la racine, exécuter `node server.mjs`. Adresse par défaut <http://127.0.0.1:8787>. La variable PORT permet de changer le port. Le serveur lit les sources au démarrage. Redémarrer après modification. Le navigateur interroge uniquement la même origine et omet les cookies sur la sonde. La boucle locale ne mesure aucune IP publique.
- **Serveur distant** — Utiliser une origine HTTPS dédiée et un frontal de confiance sur la même machine. Définir PUBLIC_ORIGIN sur l’origine exacte, par exemple `https://scan.example.org`, sans barre finale. Garder Node sur 127.0.0.1 et ne publier que le frontal. Le [Caddyfile](Caddyfile) est un exemple de test local sur 127.0.0.1 avec certificat fourni. Pour un hébergement, adapter le nom, les certificats et l’adresse d’écoute du frontal à l’infrastructure. Préserver Host et écraser systématiquement X-Dektes-IP, X-Dektes-Proto et X-Dektes-TLS avec les valeurs de la connexion entrante. Ne pas mettre de CDN devant ce frontal pour mesurer la connexion du navigateur. Désactiver les journaux d’accès et caches de cette origine. Limiter le débit et les tailles de requêtes au frontal.

L’adresse observée reste masquée à l’écran jusqu’au clic. L’adresse attendue se saisit dans le bandeau avant l’analyse et reste côté navigateur. Un écart vaut pour cette requête uniquement. Un accès IPv4 ne teste pas le trajet IPv6.

## Firefox sous Linux sans frontal

Exécuter `node local-firefox.mjs` avec Firefox, OpenSSL, Node.js 22 et certutil du paquet libnss3-tools. Les variables FIREFOX et CERTUTIL permettent de désigner les exécutables. Ce lanceur utilise un port temporaire, ouvre Firefox sur une adresse HTTPS de boucle locale et crée un profil neuf. La confiance du certificat ne concerne que ce profil. La clé de signature est supprimée avant le démarrage du navigateur. La fermeture de ce Firefox entraîne la suppression du profil. Ne pas utiliser cette fenêtre pour conserver des données ou des téléchargements.

La mesure décrit le **profil temporaire**. Pour examiner ses extensions et ses préférences habituelles, choisir le serveur simple depuis le profil voulu. Le lanceur ne filtre pas les communications propres à Firefox. Les tests isolés, eux, utilisent bubblewrap sans accès Internet.

## Diagnostic local approfondi

Lancer `node server.mjs`, puis ouvrir <http://127.0.0.1:8787>. Si le port est déjà utilisé, définir PORT sur un port libre. Le logiciel démarre sans frontal, sans élévation de privilèges et sans service public. Choisir **Analyse approfondie avec vérification en laboratoire** puis lancer le diagnostic. Ce choix active volontairement les tests suivants.

- Deux pairs WebRTC du même onglet tentent de transmettre un message. La livraison et le protocole de la paire sélectionnée sont vérifiés séparément. Le navigateur peut émettre du trafic sur le réseau local.
- Une fenêtre temporaire et un cadre intégré comparent la visibilité d’un témoin de stockage sous les deux noms de la machine. Le blocage des fenêtres ou le refus du stockage rend le résultat incertain.
- Un cookie fixe de 15 minutes sert de témoin à la seconde visite. Relancer dans le même onglet permet aussi de comparer les valeurs avant et après. Une relecture ne prouve pas une fermeture du navigateur.

**Sur cette machine** affiche cinq expériences complémentaires du processus Node. Les deux connexions TCP visent exclusivement 127.0.0.1 et ::1. Le résolveur de test ne connaît que dektes.test et interroge un répondeur temporaire sur la boucle locale. Le test UDP vérifie le contenu et la provenance du datagramme. Le test TLS utilise OpenSSL, un certificat éphémère et un client Node qui vérifie ce certificat sans modifier le système. Les résultats sont partagés pendant 15 secondes sur cette instance. Aucune destination fournie par le visiteur n’est acceptée. Une indisponibilité locale ne démontre aucun filtrage du trafic Internet.

### HTTPS sans frontal

Fournir deux chemins de fichiers PEM dans les variables TLS_CERT et TLS_KEY avant de lancer `node server.mjs`. Le certificat doit être valable pour le nom utilisé et approuvé par le navigateur. Les paramètres TLS et TCP sont alors ceux de la connexion directe. Le serveur écoute uniquement sur 127.0.0.1. Le mode HTTPS natif ignore les en-têtes de substitution du frontal. Le laboratoire et le partitionnement restent disponibles en HTTPS local si le certificat couvre 127.0.0.1 et localhost et que PUBLIC_ORIGIN est absent. Ne jamais déposer une clé dans le dépôt.

## Développement

Node.js 22 ou supérieur. Exécuter depuis la racine.

```sh
node build.mjs
node --test tests/*.test.mjs
bash tests/mint.sh
CERTUTIL="$(command -v certutil)" bash tests/mint.sh
bash tests/launcher.sh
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
| IP et transport | HTTPS natif ou frontal HTTPS de confiance. Ajouter X-Dektes-Cipher comme dans le Caddyfile. Seule la famille atteinte est observée. La boucle locale ne révèle aucune IP publique. |
| Réseau, zone et langue | Table locale facultative maintenue par l’hébergeur. Aucune base réelle fournie. |
| Double pile Internet forcée, DNS public faisant autorité, STUN distant, UDP Internet, paramètres fins TCP | Ces vérifications restent hors couverture. Les expériences en boucle locale ne permettent pas de les établir. |

Pour le classement réseau, définir NETWORKS_FILE sur un fichier JSON local conforme à [cet exemple fictif](networks.example.json). La table est limitée à 4 096 préfixes IPv4 ou IPv6 et chargée au démarrage. La règle la plus précise l’emporte. N’utiliser que des données datées dont la redistribution est permise. Les champs descriptifs de la règle correspondante seront envoyés au navigateur. Les écarts de langue ou de zone ne démontrent aucune fuite.

## Vérifier les 127 entrées

Le mode approfondi exécute les mesures navigateur et complète les contrôles sans observation directe par des essais fonctionnels documentés. Pour la couverture complète, utiliser Node.js 22, OpenSSL, les boucles IPv4 et IPv6, un navigateur autorisant la fenêtre de comparaison et le cookie volontaire. Le fichier autonome ne peut pas ouvrir les sockets nécessaires.

| Signal | Essai complémentaire | Limite |
|---|---|---|
| IPv4, IPv6 et choix de famille | Deux écouteurs sur le même port de boucle locale. Le client Node reçoit les deux destinations, IPv6 en premier. | Ne démontre pas la famille choisie sur Internet. |
| Résolveur et types DNS | Un répondeur observe la source et compte les deux types de requête de dektes.test. | Aucun DNS public du visiteur n’est déduit. |
| Adresse STUN | Un client Node vérifie une réponse Binding sur un port UDP éphémère. | Le trajet WebRTC public reste inconnu. |
| AS, région, réseau, langue et fuseau | Adresse documentaire 192.0.2.9 et règle fictive, essais de concordance et de divergence. | Aucune attribution de ces données au visiteur. |
| TCP, TLS et adresse attendue | Connexion entre sockets de test, certificat temporaire, validation de la source reçue. | Ne décrit pas les paquets de la liaison externe. |
| Seconde visite et comparabilité | Un second document lit le témoin volontaire et compare deux paramètres dans le même onglet. | Relancer pour vérifier la réapparition entre visites. |

Le détail **Labo seul** est indépendant de l’état observé. L’export v1 garde la valeur skip en l’absence d’observation réelle. Un échec du témoin ne valide pas le contrôle. Le compteur de lancements inclut les essais indéterminés et ne constitue pas un score de confidentialité.

### Second site de stockage en hébergement

Définir PUBLIC_ORIGIN et PARTITION_ORIGIN avec deux origines HTTPS sur des sites enregistrables distincts que vous exploitez. Un sous-domaine du même site ne suffit pas. Le frontal doit transmettre les deux noms en conservant Host. Le second nom sert uniquement /partition. Le navigateur affiche la destination avant le lancement. Le site secondaire verra les métadonnées ordinaires de connexion. Sans configuration, cette mesure reste indisponible sur le serveur distant. En local, localhost et 127.0.0.1 sont sélectionnés automatiquement.

Le serveur conserve les vérifications de laboratoire en mémoire pour 15 à 60 secondes selon la première requête. En mode hébergé, elles décrivent la machine du serveur. Aucun hôte cible n’est accepté en paramètre.

Pour reproduire la configuration hébergée de test sous Mint sans accès public, utiliser `HOSTED=1 CERTUTIL="$(command -v certutil)" bash tests/mint.sh`. Le profil jetable contacte les deux noms locaux par HTTPS. La vérification inclut aussi la perte du serveur.

## Validation continue

Le workflow GitHub Actions reconstruit le livrable et vérifie son identité, les tests Node, Firefox et Caddy. Il s’exécute sur les contributions, manuellement et chaque lundi à 06 h 27 UTC. Les tests Firefox comparent la liste exacte des contrôles non exécutés au premier passage, puis vérifient les options, une seconde visite, l’import et une interruption du serveur. Les tests unitaires des modules navigateur et média utilisent aussi des cas synthétiques. Le navigateur réel est vérifié séparément.
