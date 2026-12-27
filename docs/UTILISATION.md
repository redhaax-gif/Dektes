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
node --test tests/server.test.mjs
bash tests/mint.sh
bash tests/tls.sh
```

La première commande reconstruit le livrable. Les tests Node couvrent le serveur et le fichier généré. Le test Mint demande Firefox dans /usr/lib/firefox, Bash, bubblewrap et des espaces de noms utilisateurs disponibles. Il crée un profil temporaire dans un espace réseau isolé. Le dernier test demande Bash, Caddy, curl et OpenSSL et utilise les ports locaux 8787 et 9443 avec un certificat éphémère. Aucun déploiement public nécessaire.
