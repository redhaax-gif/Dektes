# Scanner de confidentialité web indépendant

Étude fonctionnelle · Référentiel de conception de Dektès

## Question centrale

Une personne veut savoir ce qu’une page peut lire sur son navigateur, ce qui traverse réellement sa connexion et ce qui reste reconnaissable après un changement de configuration. Le site doit répondre sans dépendre de services de diagnostic tiers. Les examens des cinq services portent sur leurs pages et descriptions publiques. Ils ne constituent ni un audit de leur code interne ni une nouvelle mesure du PC.

Le catalogue propose 127 vérifications dans neuf familles. Certaines portent sur la fiabilité du bilan. Elles ne représentent ni 127 fuites, ni 127 signatures indépendantes. Les rapprochements avec les sites indiquent la provenance d’une idée. La méthode et le verdict proposés appartiennent au nouveau projet.

## Ce que recherchent les cinq services

| Service | Ce qui est présenté publiquement | Ce que le scanner peut en retenir |
|---|---|---|
| [BrowserLeaks](https://browserleaks.com/) | Explore [JavaScript](https://browserleaks.com/javascript), le [CSS](https://browserleaks.com/css), [Canvas](https://browserleaks.com/canvas), [WebGL](https://browserleaks.com/webgl), [WebGPU](https://browserleaks.com/webgpu), les [polices](https://browserleaks.com/fonts), les [rectangles](https://browserleaks.com/rects), les [capacités du moteur](https://browserleaks.com/features), les [indices client](https://browserleaks.com/client-hints) et les protocoles. | Présenter les observations par couche. Rendre chaque résultat vérifiable, y compris les résultats négatifs. |
| [IPLeak](https://ipleak.net/) | Distingue IP de connexion, chemins de secours, WebRTC, DNS, en-têtes et localisation approximative. Des contrôles de géolocalisation et de client torrent sont proposés à part. | Comparer les chemins empruntés. L’adresse IP reçue par un serveur HTTPS ne permet pas de déduire le comportement de toutes les applications. |
| [BrowserScan](https://www.browserscan.net/) | Rapproche déclarations réseau et JavaScript, fuseaux, langues, rendu graphique et audio, géométrie, affichage, périphériques et polices. | Rapprocher deux sources qui décrivent le même fait et donner plusieurs explications possibles en cas d’écart. Une note d’authenticité ne dit pas si la navigation est privée. |
| [Pixelscan](https://pixelscan.net/fingerprint-check) | Sa [présentation](https://pixelscan.net/manifest) et son [historique](https://pixelscan.net/changelog) décrivent des vérifications de cohérence, de rendu, de matériel et de fréquence. La page interactive dépend de JavaScript. Les règles internes et pondérations n’ont pas été vérifiées. | Comparer les mesures entre passages. La stabilité sur deux essais ne dit pas si le navigateur est rare parmi des millions d’utilisateurs. |
| [Whoer](https://whoer.net/) | La vue étendue rapproche réseau, DNS, ICE, paramètres de transport, en-têtes, système, Canvas, polices, audio, écran et matériel. Le site propose aussi des contrôles complémentaires de persistance et de réputation. | Séparer les faits reçus, les estimations de réseau et les interprétations. Une IP d’hébergement, un voyage ou une langue étrangère ne prouvent pas une fuite. |

## Quelle preuve permet quelle conclusion ?

| Constat | Conclusion permise | Conclusion à éviter |
|---|---|---|
| Une API est présente | La page peut essayer de l’appeler. | Le navigateur a envoyé des informations. |
| Une permission est déjà accordée | L’origine peut disposer d’un accès selon le contexte. | Le micro ou la caméra est utilisé. |
| Une couleur Canvas n’est pas reproduite | Une différence est observée dans ces conditions. | Le navigateur est anonyme ou bloque toute lecture. |
| Une destination autorisée voit une IP | Le serveur connaît l’adresse de sortie de cette connexion. | Il s’agit forcément de l’IP du domicile. |
| Le DNS faisant autorité voit un résolveur | Un résolveur a interrogé la zone de test. | On connaît toute la chaîne de résolution ou le fournisseur du visiteur. |
| Un contrôle indépendant valide une sortie interdite | Le trajet observé contredit la politique déclarée. | On connaît déjà la cause de la violation. |
| Le serveur ne reçoit rien | Le résultat dépend de la santé du témoin et des preuves locales. | Le blocage est certain. |

Cette distinction suit les catégories d’observation et de corrélation décrites par le [W3C](https://www.w3.org/TR/fingerprinting-guidance/). Le [statut d’une permission](https://developer.mozilla.org/en-US/docs/Web/API/Permissions_API) dépend du contexte. La [liste des périphériques](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/enumerateDevices) peut être réduite. Le retour de [sendBeacon](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon) ne constitue pas un accusé de réception.
