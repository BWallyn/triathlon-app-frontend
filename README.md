# Triathlon App Frontend

Interface mobile (React + Vite + TypeScript) du suivi d'entraînement triathlon. Parle à `triathlon-app-backend`.

## Démarrage

```bash
npm install
cp .env.example .env     # VITE_API_URL = URL du backend
npm run dev
npm run build            # vérifie les types puis génère dist/
```

À la première ouverture, saisis le jeton `API_TOKEN` du backend (stocké dans le navigateur du téléphone).

## Écrans

- **Tableau** : temps de la semaine par discipline, volume sur 12 semaines, CTL/ATL/TSB (estimés).
- **Séances** : import de `.FIT`, liste, RPE et notes par séance.
- **Matin** : FC repos, VFC, sommeil, Body Battery, ressenti.
- **Coach** : génère le résumé texte à coller dans la conversation du projet Coach triathlon.
- **Réglages** : FC max / repos / seuil, coefficient TRIMP, FTP home trainer (aucune valeur par défaut).

## Déploiement

`dist/` est un site statique (Netlify, Cloudflare Pages, Vercel…). Définir `VITE_API_URL` au build et
ajouter l'URL du site dans `CORS_ORIGINS` côté backend. Utiliser HTTPS.
