# Triathlon App Frontend

Mobile interface (React + Vite + TypeScript) for triathlon training tracking. Talks to `triathlon-app-backend`.

## Getting started

```bash
npm install
cp .env.example .env     # VITE_API_URL = backend URL
npm run dev
npm run build            # type-checks, then generates dist/
```

On first launch, enter the backend's `API_TOKEN` (stored in the phone's browser).

## Screens

- **Dashboard**: this week's time by sport, daily load, recovery tiles and charts (HRV, resting HR, sleep, Body Battery with 7-day mean and 30-day baseline), CTL/ATL/TSB (estimated), and 12-week volume.
- **Add data**: `.FIT` import with the session list (RPE and notes), and the morning check-in (resting HR, HRV, sleep, Body Battery, how you feel).
- **Coach**: generates the text summary to paste into the Triathlon coach project conversation.
- **Settings** (gear icon, top right): max / resting / threshold HR, TRIMP coefficient, trainer FTP (no default values).

## Deployment

`dist/` is a static site (Netlify, Cloudflare Pages, Vercel…). Set `VITE_API_URL` at build time and
add the site URL to `CORS_ORIGINS` on the backend. Use HTTPS.
