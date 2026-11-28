# Déployer ce backend sur Hostinger (sans VPS/KVM)

Testé en local (Node 22 + MariaDB 10.11) : migration, auth admin, CRUD blog/galerie/témoignages,
formulaire de contact, cron de relance, webhook questionnaire, hotspot/showcase — tout passe.
Ce qui reste à vérifier en conditions réelles : Brevo (restriction IP éventuelle côté Brevo,
comme déjà rencontré avec Emergent), Google Drive/Places (clés à activer), et Anthropic (clé à
créer).

## 1. Base de données MySQL

Dans hPanel (Hostinger) : **Bases de données > Créer une base de données MySQL**.
Notez l'hôte, le nom de la base, l'utilisateur et le mot de passe.

Importez le schéma :
```
mysql -h <DB_HOST> -u <DB_USER> -p <DB_NAME> < schema.sql
```
(ou via phpMyAdmin : onglet « Importer » > sélectionner `schema.sql`)

## 2. Variables d'environnement

Copiez `.env.example` → `.env` et remplissez (clés Brevo, Google, Anthropic, secrets...).
Sur Hostinger, ces mêmes variables se saisissent dans hPanel au niveau de l'app Node.js
(et non dans un fichier `.env` commité).

Générez des secrets forts pour `JWT_SECRET`, `WEBHOOK_CRON_SECRET`, `FORM_WEBHOOK_SECRET`
(ex. `openssl rand -hex 32`).

## 3. Créer l'app Node.js dans hPanel

hPanel > **Sites web > [votre domaine] > Node.js** (disponible sur les plans Business web
hosting et Cloud, sans VPS) :
- Déploiement : soit en connectant le repo GitHub directement, soit en uploadant ce dossier
  `backend-node/`.
- Fichier d'entrée (« Startup file ») : `server.js`.
- Dossier racine : `backend-node/` si vous déployez tout le repo d'un coup.
- Renseignez les variables d'environnement (étape 2).
- Après le premier déploiement, exécutez une fois (terminal hPanel ou SSH si fourni) :
  ```
  npm install
  npm run migrate      # si vous n'avez pas déjà importé schema.sql à la main
  ```
  (`npm start` / le démarrage de l'app appelle automatiquement la création du compte admin.)

Hostinger redémarre le process automatiquement après une période sans trafic (comportement
« à la demande », pas un process always-on) : la première requête après une veille peut être
un peu plus lente, c'est normal.

## 4. Cron de relance à 48h

L'ancien système (`.emergent/crons.yml`) appelait l'API toutes les heures. Il faut un
déclencheur équivalent, externe à l'app :
- **hPanel > Cron Jobs** si disponible sur votre plan, avec une commande du type :
  ```
  curl -X POST https://votre-domaine.fr/api/cron/questionnaire-reminders \
       -H "Authorization: Bearer $WEBHOOK_CRON_SECRET" \
       -H "Content-Type: application/json" -d '{}'
  ```
- ou un service de cron externe gratuit (ex. cron-job.org) qui appelle la même URL toutes
  les heures.

## 5. Google Apps Script (relance questionnaire)

Une fois l'app en ligne, récupérez le script à coller dans le Google Form via :
```
GET /api/admin/questionnaire-script   (avec le Bearer du compte admin)
```
Collez-le dans l'éditeur Apps Script du formulaire (comme avant).

## 6. Frontend

Le dossier `frontend/` n'a pas changé. Avant de builder (`yarn build`), pointez
`REACT_APP_BACKEND_URL` vers l'URL du nouveau backend Node.js (ex.
`https://api.leomentia-event.fr` ou un sous-dossier selon votre configuration DNS),
puis déployez le `build/` statique sur l'hébergement web Hostinger habituel.

## Différences fonctionnelles à connaître

- **Génération d'articles IA** : utilise désormais directement l'API Anthropic
  (`ANTHROPIC_API_KEY`) avec le même modèle Claude qu'avant, au lieu de la lib
  `emergentintegrations` propre à la plateforme Emergent. Il faut créer une clé API
  sur https://console.anthropic.com.
- **Stockage des médias Drive en cache** (`backend-node/media_cache/`) : vérifiez que le
  stockage fichier de l'app Node Hostinger persiste bien entre deux réveils du process
  (c'est le comportement attendu — seul le process est mis en veille, pas le disque).
- Les routes `/api/seed` et `/api/seed-real-wedding` (données de démo initiales) n'ont
  pas été portées — voir `README-MIGRATION.md` à la racine du dossier.
