# Léomentia Event — migration Hostinger (sans VPS/KVM)

Cette branche ajoute un **nouveau backend Node.js/MySQL** dans `backend-node/`, qui
remplace l'ancien backend Python (FastAPI + MongoDB) du dossier `backend/`.

Pourquoi : chez Hostinger, Python n'est disponible que sur VPS/KVM, alors que Node.js
tourne sur les offres Business et Cloud. MongoDB est remplacé par la base MySQL incluse
dans ces offres.

| | Avant (Emergent) | Après (Hostinger) |
|---|---|---|
| Backend | `backend/` — FastAPI (Python) | `backend-node/` — Express (Node.js) |
| Base de données | MongoDB | MySQL (`backend-node/schema.sql`) |
| Génération d'articles IA | `emergentintegrations` (lib propre à Emergent) | API Anthropic en direct, même modèle Claude |
| Frontend | React | inchangé, il suffit de repointer `REACT_APP_BACKEND_URL` |

Toutes les routes `/api/*` gardent les mêmes chemins et les mêmes formats de réponse.
Seules exceptions : `/api/seed` et `/api/seed-real-wedding`, qui servaient une seule fois
à créer des données de démo et n'ont pas été reprises.

Déploiement pas à pas : voir `backend-node/README-DEPLOY-HOSTINGER.md`.

Une fois la migration validée, on pourra supprimer `backend/` (Python) et `.emergent/`,
puis renommer `backend-node/` en `backend/`.

## ⚠️ Sécurité

`memory/test_credentials.md` contient le mot de passe admin en clair, et ce repo est
public. Il faut supprimer ce fichier, changer `ADMIN_PASSWORD`, et nettoyer l'historique
git ou passer le repo en privé.
