# Coach 365 — entraînement conversationnel

Application française responsive et installable en PWA. Cinq espaces : Accueil, Entraînement, Coach IA, Progression, Profil. Les anciens programmes, habitudes, repas, courses, mensurations et sauvegardes sont conservés.

## Démarrer

Node.js 24 ou supérieur :

```powershell
npm.cmd start
```

Ouvrir http://127.0.0.1:8000. Dans Profil, cliquer sur « Connecter le serveur ». Sans mot de passe configuré, laisser le champ vide sur localhost. Le navigateur conserve une session HttpOnly. Le serveur et les tests métier utilisent uniquement les modules intégrés à Node. SQLite intégré est encore signalé expérimental par Node 24.

Pour installer les outils de test navigateur : `npm.cmd ci`.

## Configurer l’IA

Copier `.env.example` dans `.env`, renseigner `AI_API_KEY`, `AI_MODEL` et `APP_PASSWORD`, puis relancer. La clé reste exclusivement côté serveur. Sans clé ou modèle, l’interpréteur déterministe fonctionne sans frais API. Le mode utilisé est indiqué dans le coach.

L’intégration utilise HTTP Chat Completions : sortie JSON, puis validation stricte des paramètres métier. `AI_URL` permet un fournisseur compatible ; ses options JSON et `max_completion_tokens` doivent être compatibles. Laisser `AI_REASONING_EFFORT` vide si non supporté. Aucun appel payant au démarrage.

Fournisseur configuré : **OVHcloud AI Endpoints**, modèle `Mistral-Small-3.2-24B-Instruct-2506`. URL complète : `https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions`. Dans `.env`, renseigner `AI_API_KEY` avec la clé OVHcloud AI Endpoints, puis redémarrer. Laisser `AI_REASONING_EFFORT` vide : ce champ ne figure pas dans le contrat OpenAPI fourni. La limite `max_completion_tokens` et le format `json_object` sont conservés conformément à ce contrat. La configuration est issue du document OpenAPI fourni ; aucun appel réel ni coût n’a été déclenché pendant cette modification.

Le contexte comprend seulement la séance ouverte, deux séances terminées, le catalogue, les objectifs, le niveau, les limitations et la récupération déclarée. Les pesées, la nutrition et l’intégralité de l’historique ne sont pas envoyées. Timeout de 15 secondes, limitation des messages, plafond de sortie de 800 tokens. Une panne ou une réponse invalide produit une proposition locale explicite, sans écriture automatique.

## Parcours

1. « Aujourd’hui je fais push » → vérifier les exercices → Confirmer.
2. « DC haltères 3x10 à 26 kg » → vérifier → Confirmer.
3. « Développé incliné haltères : 12 reps à 20 kg, 10 reps à 24 kg et 8 reps à 26 kg ».
4. « Corrige la deuxième série, j’ai fait 9 répétitions et pas 10 ». Sans exercice explicite, le dernier exercice enregistré est utilisé et affiché avant confirmation.
5. « J’ai terminé ma séance » → bilan et données manquantes → Confirmer.

Le mode manuel permet d’ajouter un exercice, saisir chaque série, modifier ou supprimer une série et terminer. Chronomètre de repos persistant. L’annulation restaure le dernier instantané disponible (20 actions). Les corrections concernent la séance ouverte.

Haltères : charge par haltère, volume calculé pour les deux haltères. Barre : charge totale, barre comprise. Machine : charge affichée. Les records entre matériels différents ne sont pas assimilés.

Progression : séances hebdomadaires, répartition musculaire, historique détaillé, records de charge, courbes sélectionnables charge/répétitions/volume, comparaison des dernières performances, poids et tour de taille. Les points des courbes proposent des info-bulles au survol et au focus. Aucune performance ou mensuration n’est préremplie.

## Audit et architecture

Le projet initial est une PWA HTML/JavaScript sans serveur, compte, fournisseur IA ou dépendance. `app.js` stocke les habitudes, programmes A/B/C, nutrition, courses, mensurations et exports dans `coach365.v1`. Les anciennes charges sont agrégées par exercice : elles ne permettent pas de reconstituer les séries. Elles restent consultables sans être converties en performances supposées.

- `app.js` : fonctions historiques conservées dans les sections dépliables et Profil.
- `premium.css` : interface sombre responsive, cibles tactiles, contrastes, mouvement réduit.
- `coach-core.js` : catalogue à IDs stables, synonymes, conventions de charge, interprétation locale, validation et moteur métier partagé.
- `coach-ui.js` : conversation, propositions confirmables, entraînement, statistiques et reprise.
- `server.cjs` : sessions, autorisation, contexte IA borné et transactions SQLite.

Flux : message → interprétation JSON → validation → proposition → confirmation → validation serveur → transaction SQLite → état autoritaire retourné → actualisation de l’interface. Le modèle ne possède aucun outil SQL. Identifiant durable pour l’idempotence, révision optimiste pour les conflits, audit et instantanés d’annulation.

SQLite contient des comptes, sessions et états JSON versionnés. L’état sportif contient séances, exercices, séries, reçus d’idempotence et audit. Sauvegarder `data/coach.sqlite` avec SQLite ou serveur arrêté ; ne pas copier uniquement le fichier principal pendant une écriture WAL.

## Données et mode autonome

Les nouvelles séries locales s’ajoutent dans `coach365.v1.coach`, sans supprimer les autres propriétés. Le miroir serveur est distinct (`remoteCoach`) pour préserver l’archive locale.

Un hébergement statique (GitHub Pages ou `python -m http.server 8000`) fonctionne avec l’interpréteur local et la saisie manuelle. Le service worker cache uniquement les ressources statiques : aucune réponse `/api/` n’est mise en cache.

Les modifications locales ne sont pas fusionnées automatiquement avec SQLite. Garder le même mode pour une séance. Le mode serveur exige une connexion pour valider ses écritures ; un échec laisse une proposition réessayable avec le même identifiant. Les anciennes données ne sont pas envoyées automatiquement au serveur.

L’export JSON inclut les nouvelles séries et le miroir serveur. L’import restaure les données locales après confirmation ; il ne remplace pas SQLite. Conserver une sauvegarde avant de changer d’appareil ou d’origine du site.

## Accès distant

Écoute sur 127.0.0.1 par défaut. Pour un téléphone du réseau local : `HOST=0.0.0.0`, `APP_PASSWORD` fort, puis ouvrir l’adresse IP de l’ordinateur, port 8000. Le mot de passe sert de code d’accès au service. Chaque nouveau navigateur reçoit un espace indépendant et vide, même avec un code commun. Un navigateur déjà connecté retrouve ses séances grâce à son cookie privé. Sans mot de passe, seuls les clients loopback sont acceptés. Il n’y a pas de synchronisation entre navigateurs ; conserver une sauvegarde avant de changer de navigateur ou d’effacer ses cookies.

Les nouveaux profils n’ont aucun objectif chiffré, mensuration, niveau, menu ou planning imposé. Les programmes du catalogue sont des propositions génériques choisies explicitement. Les données déjà saisies sont conservées ; les anciennes sessions du propriétaire restent accessibles uniquement avec leur cookie existant et ne sont jamais attribuées à un nouvel utilisateur.

Pour exposer publiquement : HTTPS via proxy et `COOKIE_SECURE=1`. Les fichiers privés et `.env` ne sont pas servis. Cette version ne fournit pas d’inscription multiutilisateur, récupération de mot de passe ou révocation de sessions.

## Vérification

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
```

19 tests Node couvrent les phrases françaises, synonymes, séries variables, corrections, ambiguïtés, doublons, validation, volume, durée, annulation, reprise, sessions, isolation entre amis avec code commun, profil vierge, préservation des données existantes, origine des requêtes, persistance SQLite après redémarrage, réponse IA valide sans écriture avant confirmation, compatibilité OVHcloud et erreurs fournisseur.

Playwright vérifie conversation → séries → correction → saisie manuelle → rechargement → clôture → progression à 390 et 1 440 px. Un autre parcours vérifie le mode autonome et la préservation des données historiques. Le script utilise Chrome installé à son emplacement Windows courant. Captures dans `tests/preview-*.png`.

## Limites

Le mode local comprend les commandes documentées et propose des programmes génériques ; il n’adapte pas automatiquement les exercices aux limitations déclarées. En mode IA, préférences et historique récent contextualisent la proposition. L’appel à un véritable fournisseur nécessite une clé et n’a pas été exécuté pendant les tests.

Le contexte ne reprend que les deux dernières séances terminées : une référence plus ancienne peut nécessiter une clarification. Les records et nouvelles statistiques concernent les séries du nouveau suivi, sans inclure les données historiques agrégées. Une hausse de volume ne prouve pas une amélioration de technique ou de récupération. Aucun diagnostic, traitement audio ou connexion montre. Aucun hébergement modifié ou publication effectuée.
