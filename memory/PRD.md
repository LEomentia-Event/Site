# Léomentia Event — PRD

## Problème / Objectif
Site vitrine premium et responsive pour "Léomentia Event" (Wedding Planner & Designer — Virginie Bocquelet). Objectif : convertir les visiteurs en leads via un design haut de gamme, des offres claires et une touche émotionnelle. **Langue : Français uniquement.**

## Stack
- Frontend : React (CRA + craco), Tailwind, shadcn/ui, react-router-dom, axios, lucide-react, sonner.
- Backend : FastAPI + MongoDB (motor). Routes préfixées `/api`.
- Preview URL (source de vérité) : `https://leomentia-preview.preview.emergentagent.com` (REACT_APP_BACKEND_URL).

## Identité de marque
- Couleurs : Café `#3d211a`, Pêche `#f7d58f`, Or `#99824d`, Crème `#FFFCF8`.
- Typographies (direction éditoriale, d'après PDF brandboard/Instagram) :
  - Titres : **Cormorant Garamond** (`font-cormorant`, serif).
  - Corps : **Poppins** (`font-poppins`).
  - Poiret One (`font-poiret`) disponible pour accents/chiffres (non utilisé actuellement).
- Logo SVG : `logo-light.svg` (blanc/or, sur hero sombre) et `logo-dark.svg` (café/or, fond clair) dans `src/assets/`.

## Pages & routes
- `/` Accueil, `/services` Services, `/galerie` Galerie, `/temoignages` Témoignages, `/blog` Blog, `/blog/:slug` Article, `/contact` Contact, `/politique-de-confidentialite` (Politique de confidentialité), `/mentions-legales` (Mentions légales).

## Intégrations
- Calendly (lien externe + embed iframe sur /contact) : `https://calendly.com/virginie-bocquelet-pro/rdv-avec-virginie-de-leomentia`.
- **Google Drive** (galerie photos + vidéos) : backend `GET /api/drive/albums` (photos) et `GET /api/drive/videos` (vidéos) appellent l'API Drive v3 (REST + clé `GOOGLE_DRIVE_API_KEY`) sur le dossier public `GOOGLE_DRIVE_ROOT_FOLDER_ID`. Sous-dossiers = albums photo ; s'il n'y en a pas, toutes les images = album « Galerie ». Vidéos jouées via iframe Drive preview (`/file/d/{id}/preview`), vignette Drive avec repli si 401. Cache 5 min (auto-refresh ; `?refresh=1`). Repli Mongo si non configuré. Frontend : grille masonry + lazy loading + lightbox photo + section « Vidéos » avec lecture en modale. ✅ Testé e2e (19 photos + 26 vidéos). État Drive : pas de sous-dossiers → 1 album « Galerie ».
- **Brevo** (email transactionnel) via API REST `POST https://api.brevo.com/v3/smtp/email` (httpx async). Le formulaire de contact envoie 2 emails : notification à Virginie + confirmation au client. Config `.env` : `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `INSTAGRAM_URL`. ✅ Testé e2e.

## API
- `POST /api/contact`, `GET /api/contacts`
- `GET /api/testimonials`, `POST /api/testimonials`
- `GET /api/blog`, `GET /api/blog/{slug}`, `POST /api/blog`
- `GET /api/gallery`, `POST /api/gallery`
- `POST /api/seed` (seed manuel témoignages/blog/galerie)

## Réalisé (juin 2026)
- ✅ **Formulaire contact / Brevo fiabilisé** : cause racine = réglage compte Brevo « Adresses IP autorisées » (bloquait l'IP serveur dynamique → 401 « unrecognised IP »). Résolu : cliente a désactivé la restriction + authentifié le domaine `leomentia-event.fr`. Code : `send_brevo_email` fait désormais jusqu'à **3 tentatives** (backoff 1.2s) pour absorber les 401 transitoires pendant la propagation ; expéditeur `BREVO_SENDER_EMAIL=contact@leomentia-event.fr` (domaine authentifié, SPF/DKIM) ; endpoint `/api/contact` persiste la demande AVANT l'envoi et renvoie `email_sent`/`client_email_sent`. Validé testing_agent iteration_14 (100%, 5 envois consécutifs OK). Tests réutilisables : `/app/backend/tests/test_contact_brevo_retry.py`.
- ✅ **Avis Google en direct (auto-update) + carrousel défilant** : faux témoignages supprimés partout (collection `testimonials` vidée → aperçu accueil masqué ; page Témoignages réécrite sans grille fictive). `GET /api/google-reviews` en direct via **Places API (New)** avec la clé cliente (dans `backend/.env` `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACE_ID="ChIJK-NV7SvAR2oRP7S4TIvTXww"`). Point clé : l'établissement est une **entreprise « zone de service »** → `_resolve_place_id` utilise `includePureServiceAreaBusinesses: true` (sinon searchText renvoie 0). Cache mémoire 1h (`REVIEWS_CACHE_TTL`) → mise à jour auto sous ~1h. Repli manuel possible via `POST /api/manual-reviews` (collection `manual_google_reviews`) si pas de clé. Front : `GoogleReviews.jsx` = carrousel auto-défilant (CSS `.reviews-marquee` dans `index.css`, pause au survol, liste dupliquée pour boucle fluide) affichant les 4 avis réels (5,0 · 4 avis) + CTA « Voir tous nos avis sur Google ». Repli élégant (note 5/5 + lien fiche) si aucun avis. Auto-vérifié (curl live + screenshot défilant). ⚠️ Conseil sécurité : restreindre la clé à « Places API (New) » dans Google Cloud (étape sautée par la cliente).
- ✅ **Univers unifiés photos + vidéos** : `fetch_drive_albums` (backend) renvoie désormais pour chaque sous-dossier Drive `images[]` ET `videos[]` (+ `count` / `video_count`), et inclut les dossiers contenant photos OU vidéos. Un dossier vidéo-only (ex. « Mariage Strawberry Matcha », 27 vidéos) apparaît donc comme une carte d'univers (vignette vidéo en couverture, label « X vidéos »), et l'ouverture affiche la grille vidéos + lecteur lightbox. `GalleryPage.jsx` : ancienne section « Vidéos » globale supprimée (vidéos intégrées dans chaque univers) ; `coverOf`/`countLabel` gèrent photos et/ou vidéos. Exclusion configurable via `GALLERY_EXCLUDE_FOLDERS` (.env, défaut « Vidéos sur le site » = dossier technique de la vidéo de fond hero). Auto-vérifié (curl + screenshot : 4 univers, 27 vidéos, lecture OK).
- ✅ **Galerie par « univers » + photo interactive** : `GalleryPage.jsx` affiche désormais des **cartes d'univers** (une par sous-dossier Drive = album) avec image de couverture, nom, nombre de photos et accroche auto (champêtre/bohème/élégant/château/intimiste/destination) ; clic → grille masonry de l'album + lightbox ; carte « Toutes les photos ». Si un seul sous-dossier Drive, l'album unique s'ouvre directement (cartes univers masquées — attendu). Nouveau composant `InteractiveShowcase.jsx` : photo « en situation » avec **points chauds cliquables** (hotspots en %, `data-testid=hotspot-0..3` / `hotspot-card-N`) reliant l'image aux prestations (exemple ajustable). ✅ testing_agent iteration_11 (100%).
- ✅ **Blog « Mariages réels »** : modèle `BlogPost` étendu (`post_type` article|real_wedding, `couple_names`, `location`, `venue`, `event_date`, `prestations[]`, `gallery_images[]`, `drive_folder_id`). `GET /api/blog/{slug}` résout la galerie depuis un dossier Drive si `drive_folder_id` fourni. `POST /api/seed-real-wedding` (idempotent, upsert par slug) crée l'exemple « Marie & Alex ». `BlogPage.jsx` sépare 2 sections : « Mariages réels » (cartes feature) + « Conseils & inspirations » (articles). `BlogPostPage.jsx` : layout conditionnel real_wedding (hero prénoms + lieu/date, histoire, prestations en check or, galerie photos + lightbox) vs article classique. CTA unifié « Discutons de votre mariage ». ✅ testing_agent iteration_11 (100%).
- ✅ **Module Avis Google (Places API New)** développé (backend `GET /api/google-reviews` avec résolution auto du Place ID via Text Search + `GoogleReviews.jsx` sur page Témoignages). ⏳ EN ATTENTE de la clé `GOOGLE_PLACES_API_KEY` (facturation Google Cloud + Places API New à activer). Rend vide tant que non configuré (`configured:false`).
- ✅ **Image de partage (Open Graph)** : carte 1200×630 `frontend/public/og-image.jpg` composée d'une **vraie photo de la galerie Drive** (`entree-de-salle-mariage-romantique`) + **logo réel de la marque** (`src/assets/logo-light.svg` rendu en PNG transparent via Chrome headless — script `frontend/scripts/render_logo.js`) + baseline « Wedding Planner & Designer », avec dégradé sombre café pour lisibilité. Branchée sur toutes les pages (`Seo.jsx` `DEFAULT_IMAGE = ${SITE_URL}/og-image.jpg`) + balises statiques `og:image`/`twitter:image` (1200×630) dans `public/index.html`. ✅ Validée par la cliente. NB : visible après déploiement (URL absolue host prod) ; vider le cache réseaux via Facebook Sharing Debugger.
- ✅ **Pré-rendu statique SEO** : `frontend/scripts/prerender.js` (postbuild) sert le dossier `build/`, rend chaque route avec `puppeteer-core@25.5.0` + Chrome système (`/usr/bin/google-chrome`), et écrit un `index.html` statique par route (avec `<head>` Helmet complet : title, description, OG, Twitter, canonical). Installé via `yarn add puppeteer-core --ignore-engines` (Node 20). Le postbuild ne bloque jamais le build (`|| echo 'prerender skipped'`) et le script skip proprement si Chrome absent (repli CSR). `src/index.js` : `hydrateRoot` si HTML prérendu présent, sinon `createRoot`. ✅ Vérifié : `yarn build` génère les 8 routes avec meta SEO par page.
- ✅ **Destinataire Brevo** mis à jour vers `contact@léomentia-event.fr` (forme punycode `contact@xn--lomentia-event-bkb.fr` dans le payload — même boîte, domaine IDN OVH réel). `RECIPIENT_EMAIL` configurable via `.env`. Reply-to client = cette adresse. ⚠️ **Expéditeur (`BREVO_SENDER_EMAIL`) laissé sur le Gmail vérifié** (pour envoyer DEPUIS contact@, la cliente doit authentifier son domaine dans Brevo).
- ⚠️ **BLOQUEUR EMAILS Brevo — restriction d'IP** : le compte Brevo a une liste d'IP autorisées activée ; l'IP serveur (`35.184.53.215` en preview, différente en prod) est refusée → **401 Unauthorized**, aucun email n'est envoyé. La cliente doit soit désactiver la restriction d'IP dans Brevo (Sécurité → IP autorisées), soit y ajouter les IP. À revérifier après action cliente.
- ✅ **Bouton « Gérer les cookies »** dans le footer (`data-testid="footer-manage-cookies"`) : réouvre le bandeau RGPD via un événement `open-cookie-consent` écouté par `CookieConsent.jsx`. Vérifié via screenshot (bandeau se rouvre).
- ✅ **Domaine SEO** : canonical, `og:url`, `og:image`/`twitter:image`, JSON-LD `url` (`Seo.jsx` + `public/index.html`), `sitemap.xml` (9 URLs) et `robots.txt` pointent maintenant vers `https://xn--lomentia-event-bkb.fr` (= `léomentia-event.fr`, forme punycode valide car domaine IDN accentué). Dépend du branchement du domaine custom sur le déploiement.
- 🟢 **SEO canonical/OG** : anciennement figé sur le host preview — désormais sur le vrai domaine (voir ligne Domaine SEO).

- ✅ Conformité RGPD : (1) case de consentement (non pré-cochée) avant l'envoi du formulaire contact, bouton désactivé tant que non cochée, lien « En savoir plus » → politique de confidentialité ; (2) bandeau cookies bas de page au 1er chargement (Accepter/Refuser à égalité + En savoir plus), choix stocké en localStorage (`leomentia-cookie-consent`), analytics PostHog opt-in/opt-out selon consentement ; (3) page `/politique-de-confidentialite` ; (4) page `/mentions-legales` (SIREN 999 705 932, SIRET 999 705 932 00013, TVA FR28999705932, hébergeur Emergent) ; (5) liens footer vers les 2 pages. Composants : `CookieConsent.jsx`, `PrivacyPage.jsx`, `LegalPage.jsx`. ✅ Vérifié testing_agent iteration_10 (frontend 100%).
- ✅ Vidéo en fond du hero d'accueil : la vidéo Drive `seance-couple-mariage` (id `1rD4Rado7s4Vv9se5ZVyHponnJbMPAb9u`) remplace la photo, en autoplay/muet/boucle (`data-testid="hero-video"`), cadrée sur les visages/baiser via `object-[center_35%]`, avec image poster de repli + fondu d'apparition. Autoplay fiabilisé : `muted`/`defaultMuted` forcés via `useRef` + `play()` (fix React muted). Streamée via backend `GET /api/drive/stream/{file_id}` qui **télécharge une seule fois le fichier en cache disque** (`backend/media_cache/`, source `uc?export=download` → repli usercontent → repli API alt=media) puis le sert localement avec support Range (206). Évite les 403 de quota Drive. ✅ Vérifié bug_testing_agent iteration_9 (la vidéo se lance et boucle, frontend+backend 100%).
- ✅ Email affiché sur le site remplacé par `contact@léomentia-event.fr` (ContactPage + Footer + JSON-LD SEO). NB : les emails du formulaire partent toujours vers l'adresse Gmail (expéditeur vérifié Brevo) — le destinataire n'a pas été changé pour ne pas casser l'envoi.
- ✅ Correctif bug : logo invisible avant scroll sur l'accueil → logo SVG de marque (variante blanche/or sur hero sombre, café/or sur fond clair). Vérifié testing_agent (iteration_1, 5/5).
- ✅ Refonte design éditoriale : swap typographique global (Cormorant Garamond + Poppins), hero agrandi avec accent italique « sans stress », texture grain sur sections sombres, utilitaires CSS raffinés (grain, gold-underline, reveal, nav-glass), smooth scroll. Vérifié testing_agent (iteration_2, aucune régression).
- ✅ Section « Mes accompagnements » : suppression de tous les prix des formules (accueil + Services + options + puces sur-mesure) et mention unique « À partir de 1 200€ ». Vérifié testing_agent (iteration_3, frontend 100%).
- ✅ Embed Calendly inline (iframe) sur la page Contact (`calendly-embed-section` / `calendly-iframe`) en plus des boutons — charge calendly.com correctement, formulaire de contact toujours fonctionnel. Vérifié testing_agent (iteration_4, frontend 100%).

## SEO & Performance — Optimisations (23/09/2026)
- ✅ **Images rapatriées en interne (WebP)** : toutes les images d'illustration statiques + images de blog (base de données) sont désormais servies depuis `frontend/public/images/*.webp` (11 images converties en WebP via PIL). Plus aucune dépendance Google Drive/Unsplash/Emergent pour les images fixes. **La galerie « Univers » reste dynamique via Google Drive** (choix utilisateur — synchro auto conservée). Fichiers modifiés : `HomePage.jsx`, `ServicesPage.jsx`, `InteractiveShowcase.jsx`, `BlogPostPage.jsx`, `BlogPage.jsx`, `backend/server.py` (seed) + docs blog en base mises à jour. Vérifié : toutes les images renvoient 200 image/webp sur le preview, héro article rendu OK.
- ✅ **Prerender sécurisé (fail-loud)** : `postbuild` ne masque plus l'échec (`|| echo` retiré) ; `scripts/prerender.js` sort en `exit 1` avec message clair si Chrome/Chromium absent, si `build/index.html` manque, ou si une route échoue. Build validé (`yarn build` → « OK — 8 routes prerendered »). Chromium présent dans l'env (`/usr/bin/chromium`, `PUPPETEER_EXECUTABLE_PATH`).
- ✅ **Sitemap complété** : ajout de `/politique-de-confidentialite` et `/mentions-legales` + balise `<lastmod>` sur les 11 URLs.
- ✅ **Favicon + manifest** : favicon monogramme « L » (or sur café, généré via Chrome depuis la charte) en `favicon.ico` (16/32/48), `favicon-16/32x32.png`, `apple-touch-icon.png` (180), `icon-192/512.png` ; `manifest.json` créé ; balises `<link rel=icon/apple-touch-icon/manifest>` ajoutées dans `index.html`.
- ✅ **Google Fonts** : `@import` retiré de `index.css`, remplacé par `<link rel="stylesheet">` dans le `<head>` (après les preconnect).
- ✅ **CLS** : attributs `width`/`height` ajoutés sur toutes les `<img>` (pages + composants, logos nav inclus).
- ✅ **Lazy loading** : `loading="lazy"` sur les images des sections Services (Home + Services) et cartes Blog (hors héro).
- ✅ **Nettoyage** : `<meta name="keywords">` supprimé ; image JSON-LD `ProfessionalService` pointée sur `/images/virginie-portrait.webp`.
- ⚠️ Note déploiement : le build échoue désormais volontairement si Chrome est absent de l'environnement de build/CI (comportement demandé pour être alerté d'une dégradation SEO).

- ✅ **Sitemap auto-généré au build** : `scripts/generate-sitemap.js` (hook `prebuild`) interroge l'API `/api/blog` et fusionne routes statiques + tous les articles publiés (`/blog/{slug}`, `lastmod` = `created_at`). Chaque nouvel article est indexé sans édition manuelle. Repli sûr non bloquant : si l'API est injoignable, écrit les routes statiques seules + warning (n'échoue jamais le build). Validé : chaîne `prebuild → build → postbuild` OK (12 URLs, 4 blog).

- ✅ **Notification moteurs de recherche (IndexNow)** : `scripts/notify-indexnow.js` (hook `postbuild`, après le prerender) soumet toutes les URLs du sitemap au protocole **IndexNow** (Bing, Yandex, Seznam, Naver…) à chaque build de déploiement → re-crawl quasi instantané. Clé publique `08707e445e5155f0dfbf20c2af8eb784` hébergée à `public/08707e445e5155f0dfbf20c2af8eb784.txt` (validée en 200 sur l'origine). Non bloquant (erreurs loguées, build jamais cassé) ; `INDEXNOW_DRY_RUN=1` pour tester sans envoyer. ⚠️ **Google** : le ping sitemap classique a été supprimé par Google en 2023 (404) et Google n'utilise pas IndexNow → couvert par la directive `Sitemap:` de `robots.txt` + `<lastmod>` exacts + soumission unique dans Search Console (action manuelle recommandée).

- ✅ **Sitemap images (Google Images)** : `generate-sitemap.js` ajoute des balises `<image:image>/<image:loc>` (extension image + namespace `sitemap-image/1.1`). Images internes par page (accueil 8, services 4), image de chaque article (+ `gallery_images`), et **jusqu'à 50 photos de la galerie** récupérées en direct via `/api/drive/albums`. URLs Drive correctement échappées (`&amp;`). Seul `<image:loc>` est émis (title/caption dépréciés par Google en 2022). Validé : 12 URLs / 58 balises image, XML valide, servi en 200 `application/xml`.

## Backlog / Prochaines actions
- ✅ (Fait) SEO : sitemap.xml + robots.txt (public/), index.html optimisé (lang fr, title, description, keywords, Open Graph, Twitter, canonical, JSON-LD ProfessionalService), et meta par page via react-helmet-async (composant `src/components/Seo.jsx`, HelmetProvider dans App.js).
- ✅ (Fait) Envoi réel des emails du formulaire de contact via Brevo (notification + confirmation client) — testé e2e.
- ✅ (Fait) Email de confirmation automatique au client (objet « Léomentia Event ✨ Parlons de votre joli projet », prénom auto, lien Instagram) en plus de la notification à Virginie.
- 🟢 Confirmer/ajuster le lien Instagram de l'email client : actuellement `INSTAGRAM_URL` (env, défaut = taplink https://taplink.cc/virginie.leomentia).
- 🟠 Auto-seed des données (galerie/témoignages/blog) au démarrage ou via script de déploiement — la base est vide sur un déploiement neuf (seed manuel via POST /api/seed).
- P1 : a11y — ajouter un `DialogTitle` (visually-hidden) dans la lightbox de la galerie (warning Radix).
- P2 : Intégrer les vraies photos de mariage fournies par la cliente dans la galerie/seed.
- P2 : Nettoyer les champs `price` inutilisés dans les tableaux de données de ServicesPage/HomePage.
- P2 : Envisager un embed Calendly (iframe) sur la page Contact en plus des boutons.

## 2026-06 — Nom « Bocquelet » masqué
- Nom retiré partout (SEO meta, JSON-LD, manifest, alt, auteur des articles en base + seed, politique de confidentialité, noms des avis Google abrégés en « Prénom N. ») ; conservé uniquement dans /mentions-legales.
- Exceptions non visibles : URL Calendly (identifiant du compte) et nom du destinataire de l’email Brevo interne.

## 2026-06 — Espace admin + articles IA depuis Instagram
- /admin (noindex, JWT Bearer, admin seedé via ADMIN_EMAIL/ADMIN_PASSWORD, verrouillage après 5 échecs) : liste, éditeur (SEO, meta, HTML + aperçu, FAQ, photos Drive couverture/galerie, lien Instagram, point de l'image interactive, publier/brouillon), suppression.
- « Nouvel article IA » : lien Instagram → légende récupérée (oEmbed) → Claude Sonnet 4.5 (clé Emergent) rédige article SEO/GEO (En bref, H2 en questions, maillage interne, FAQ) en brouillon (tâche en arrière-plan + suivi).
- Article public : JSON-LD BlogPosting + FAQPage + BreadcrumbList, FAQ en accordéon, publication Instagram intégrée au clic (RGPD), galerie « En images ».
- Image interactive : liens des points dynamiques (/api/blog-showcase). 3 articles créés et publiés : plan-de-table-mariage (table), scenographie-florale-mariage (floral), coordination-prestataires-mariage (coordination).
- Sitemap dynamique /api/sitemap-blog.xml (déclaré dans robots.txt) + ping IndexNow à la publication (uniquement depuis le domaine de prod) ; articles prérendus au build.
- Correctifs SEO : balises <title>/description/og/canonical dupliquées (canonical de l'accueil sur toutes les pages) supprimées au prérendu et côté client (balises statiques data-static).
- Sécurité : GET /api/contacts, POST /blog, /gallery, /testimonials, /manual-reviews, /seed* protégés par l'admin.

## 2026-06 — Formulaire de contact simplifié
- 1 colonne, 4 champs : Prénom *, E-mail *, Téléphone (optionnel), Message * + note « champs obligatoires ». Date/lieu/invités supprimés (abordés en appel découverte).
- Backend : champ phone ajouté, email de notification mis à jour (Prénom/Email/Téléphone/Message), contenu échappé (HTML).

## 2026-06 — Photo « Organisation complète »
- Remplacée par la photo Drive « ouverture-de-bal-mariage » (WebP 1200x1800, /images/service-organisation-complete.webp) sur Accueil + Services + sitemap.

## 2026-06 — Questionnaire dans l’email de confirmation
- Email client (Brevo) : encadré + bouton « Remplir le questionnaire » vers le Google Form (QUESTIONNAIRE_URL dans server.py) + lien texte de secours. Mécanisme d’envoi/retry inchangé.

## 2026-06 — Relance questionnaire 48 h
- Chaque demande de contact enregistre reminder_due_at (+48 h), questionnaire_completed, reminder_sent.
- Cron plateforme horaire (.emergent/crons.yml « questionnaire-remind ») → POST /api/cron/questionnaire-reminders (Bearer WEBHOOK_CRON_SECRET, idempotence run_id, traitement en tâche de fond, claim anti-doublon, 3 tentatives max). E-mail Brevo de rappel avec bouton questionnaire.
- Google Form → Apps Script onFormSubmit → POST /api/questionnaire/webhook (en-tête X-Form-Secret = FORM_WEBHOOK_SECRET) : marque le prospect « rempli » (matching e-mail insensible à la casse, réponses stockées dans questionnaire_responses).
- Admin : bouton « Relance questionnaire » (compteurs + guide pas à pas + script à copier, GET /api/admin/questionnaire-script).
- À faire par la cliente : coller le script dans Google Forms + déclencheur, après déploiement.

## 2026-06 — Bio : formation
- Section « À propos » (accueil) : paragraphe formation professionnelle de 8 mois auprès de Next Step, programme de Manon (ancienne wedding planner, fondatrice des Inséparables), lien Instagram.

## 2026-06 — Couvertures des albums
- Admin « Couvertures galerie » : choix de la photo de couverture par album (collection album_covers, PUT /api/admin/album-cover ; image_id vide = automatique). /api/drive/albums renvoie cover/cover_id ; GalleryPage utilise cover en priorité.

## 2026-06 — Ordre des albums
- Admin « Albums galerie » : flèches haut/bas pour ordonner les albums (settings._id=album_order, PUT /api/admin/album-order). Nouveaux dossiers Drive non classés affichés en premier. Ordre actuel : Elégant noir et blanc en 1er.

## 2026-06 — Galerie : défilement
- Ouvrir un album fait défiler directement jusqu’au titre + 1re photo (plus de retour en haut de page) ; « Retour aux univers » ramène à la grille des albums.

## 2026-06 — Crédits liens
- Crédit photo Samuel Bocquillon → lien samuelbocquillon.com (3 albums). Crédit vidéo Nathan Moura → nathanmourafilms.com (album Strawberry Matcha : sous le titre, en-tête Vidéos, lecteur vidéo). VIDEO_CREDITS dans GalleryPage.jsx.

## 2026-10 — Correctif Brevo production
- Cause 1 : BREVO_SENDER_EMAIL (live) = adresse Gmail non validée → e-mails prospects rejetés. Corrigé par la cliente : contact@leomentia-event.fr (expéditeur validé, domaine SPF/DKIM/DMARC OK).
- Cause 2 : contact@leomentia-event.fr en liste noire Brevo (hard bounce du 13/09, boîte inexistante à l’époque) → notifications bloquées. Débloqué via API, test délivré.
- Build cloud : Chromium installé via apk (image Alpine) pour le prérendu.

## 2026-10 — Accueil : vrais avis Google
- Section « Témoignages — Ce que disent les mariés » de l’accueil : remplace les 3 témoignages fictifs (/api/testimonials) par le composant GoogleReviews (note 5.0, 10 avis, défilement). Plus aucun avis fictif affiché sur le site.

## 2026-10 — Favicon symbole
- Favicon = symbole Léomentia (3 traits, vectoriel depuis LOGO_EVENT_BLANC_OR.svg) : favicon.svg (marron, or en mode sombre), favicon.ico 16/32/48, PNG 16/32, apple-touch 180 et icônes PWA 192/512 sur fond crème. Liens versionnés ?v=2.

## 2026-10 — Synchro contenu aperçu → production
- backend/scripts/export_content.py exporte blog_posts + album_covers + album_order vers backend/content_snapshot.json (à relancer avant chaque déploiement si du contenu a été modifié dans l’aperçu).
- Au démarrage, import_content_snapshot() (server.py) importe le snapshot une seule fois par version (hash dans settings.content_snapshot) : upsert des articles par slug, libère les points « + » réclamés, couvertures + ordre des albums. Les articles propres à la prod sont conservés ; les modifs faites en prod restent tant que le snapshot ne change pas.
- Non synchronisé volontairement : demandes de contact, questionnaires, comptes admin.

## 2026-10 — SEO local Valenciennes (document seo-leomentia-event-valenciennes.pdf)
- Accueil : title « Wedding Planner Valenciennes | Léomentia Event », meta/og/twitter réécrits, H1 « Wedding planner à Valenciennes : organisez votre mariage sans stress » (eyebrow conservé), intro hero + À propos réécrits, H2 localisés, H3 services renommés, alt textes, FAQ 6 questions (accordéon + JSON-LD FAQPage sur l’accueil, composant HomeFaq.jsx), bloc Zone d’intervention, CTA « … à Valenciennes ? ».
- index.html : JSON-LD @graph (ProfessionalService Valenciennes, areaServed Nord/Pas-de-Calais/Aisne, founder « Virginie », sameAs Instagram + Facebook réels, WebSite, Service à partir de 1 200 €), sans aggregateRating.
- Images renommées : wedding-planner-valenciennes.webp, organisation-mariage-hauts-de-france.webp. Hero poster fetchPriority high.
- Footer : Valenciennes, Hauts-de-France ; vrais liens Instagram/Facebook. Redirections http→https / www→non-www déjà en 301/308.
- Hors site à faire par la cliente : Google Business Profile, annuaires (Mariages.net, Zankyou, Pages Jaunes), avis Google, liens partenaires. Articles du document : non rédigés (choix cliente).

## 2026-10 — Couvertures blog uniques
- 7 articles : couvertures toutes différentes, issues de la galerie Drive, jamais réutilisées dans les galeries d’articles (organiser→maries-mariage-celebration, coût→wedding-designer, erreurs→first-look-maries, sur-mesure→panneau-bienvenue-ceremonie, plan de table→table-dhonneur, florale→studio-photo-decor, coordination→wedding-planner-coordination). Snapshot de contenu régénéré.

## 2026-10 — Bouton menu « Me contacter »
- Bouton doré du menu (ordinateur + menu mobile) : « Réserver un appel » (Calendly) → « Me contacter » vers /contact. Boutons Calendly du hero et de la section finale inchangés.
- « Me contacter » → /contact#formulaire : arrivée directe sur « Envoyez-moi un message » (ScrollToTop gère les ancres #, sinon haut de page).

## 2026-10 — FAQ accueil révisée par la cliente
- Prix : « à partir de 1 200 € » uniquement ; partielle = prestataires déjà choisis + co-construction déco/scénographie ; coordination jour J prise en main idéalement 6 mois avant ; délais 18-24 mois (complète), 12-18 (partielle) ; intervention uniquement Hauts-de-France ; prestataires : nombre illimité en complète, « les mariés sont les invités d’honneur ». « Ailleurs en France » retiré partout.

## 2026-11 — Bandeau mobile « Me contacter »
- MobileContactBar.jsx : barre fixe en bas d’écran sur mobile uniquement (sm:hidden), toutes pages publiques, bouton doré → /contact#formulaire ; espace réservé sous le pied de page ; bannière cookies passe au-dessus tant qu’elle est affichée.

## 2026-11 — Galerie : bouton retour du navigateur
- L’album ouvert est dans l’URL (/galerie?album=<id>) : le retour du navigateur (ou « Retour aux univers ») ramène à la grille des univers au lieu de l’accueil ; la photo agrandie se ferme ; lien d’album partageable.

## 2026-11 — Crédit Mariage Botanique
- Album « Mariage Botanique » (21 photos) : Crédit photo · Maxime Decarsin → maxime-decarsin.com (PHOTO_CREDITS, GalleryPage.jsx).

## 2026-11 — Cahier des charges SEO / moteurs IA
- JSON-LD par page, 1 script par type (src/lib/schema.js) : accueil ProfessionalService (adresse 39 rue Émile Zola 59135 Bellaing, horaires lun-sam 9h-19h, areaServed, sameAs Instagram/Facebook, TODO Mariages.net + GBP) + Person « Virginie Bocquelet » (données uniquement) + WebSite + FAQPage ; Services : 4 Service + FAQPage ; articles : Article + BreadcrumbList (+ FAQPage). JSON-LD statique retiré de index.html.
- FAQ : réponses 40-60 mots, rendues dans le HTML même repliées (forceMount + data-[state=closed]:hidden). FAQ aussi sur /services + échéances de paiement 30/30/solde J-7.
- Prix : « à partir de 1 200 € (coordination jour J) » ; article cout-wedding-planner réécrit (~1 150 mots, tableau, facteurs, paiement, FAQ 3) aligné sur 4 500/2 900/1 200/sur devis ; coordination « 6 mois avant » partout.
- Blog : title/H1 « Conseils et inspirations pour votre mariage dans les Hauts-de-France », titres de liste en h2.
- llms.txt généré au build (prebuild) ; sitemap unique avec lastmod réels (git pour pages, updated_at pour articles) ; robots.txt sans sitemap-blog.
- Contact + footer : adresse + carte Google Maps à chargement au clic (MapEmbed).
- Point 5 (14 avis) non fait, à la demande de la cliente.
- Suite tests (iterations 16-17, 194/194 checks /app/tests/check_prerender_seo.py) : carte = adresse seule (la fiche Google Business est mal placée dans la Somme), prix 4 500/2 900 retirés partout (seul « à partir de 1 200 € » public), tableau article scrollable mobile, lien Services → article tarifs, « Mis à jour le », publisher @id. Toujours builder avec INDEXNOW_DRY_RUN=1 en test.

## 2026-11 — Nouvelle palette
- #3d211a (dominant, inchangé), #36381a olive = ancien « gold » (tailwind gold), #eeeaea = cream/peach (fonds clairs + accents sur fonds sombres), #000000 token ink. CSS vars shadcn mis à jour. Règles .on-dark/.bg-coffee (fin de index.css) : accents olive → #eeeaea sur fonds sombres (hero accueil, hero article, nav transparente, footer, CTA, cookie). Lien actif du menu souligné + font-medium. Calendly aux nouvelles couleurs. Logos/favicon inchangés. E-mails Brevo encore à l’ancienne palette (doré/crème).
