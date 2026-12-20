# Triathlon App Frontend

Mobile and desktop interface (React + Vite + TypeScript) for triathlon training tracking, in a Glass theme
(photo background, translucent blurred cards, one accent). Talks to `triathlon-app-backend`.

## Getting started

```bash
npm install
cp .env.example .env     # VITE_API_URL = backend URL
npm run dev
npm run build            # type-checks, then generates dist/
```

On first launch, enter the backend's `API_TOKEN` (stored in the phone's browser).

## Screens

A slim icon rail on the left (bottom tab bar on phones). Real data only: a card with no data behind it is
left out, and every card footer names its source.

- **Today**: readiness (empty for now, to be defined), this week's volume by day, race countdown, last workout,
  planned sessions, a daily checklist (items and ticks saved in this browser), plus two health tiles
  (HRV over 14 days, motivation / soreness / sleep quality over 14 days).
- **Health**: the morning check-in (resting HR, HRV, sleep, Body Battery, motivation, soreness and perceived
  sleep quality on 1–5 scales, how you feel), then HRV, resting HR, sleep (hours only), Body Battery and the three
  1–5 scores with 7-day mean and 30-day baseline, plus recent notes.
- **Workouts**: last 14 days of sessions, load and fitness (CTL/ATL/TSB, estimated), split by sport, 12-week volume,
  `.FIT` import and RPE / notes per session.
- **Nutrition**: placeholder, to be defined.
- **Race plan**: races and phases on a timeline (stored in the backend), plus this week's completed sessions.
- **Coach's memory**: a 3D cloud of your sessions, notes, races and phases.
- **Coach summary**: generates the text summary to paste into the Triathlon coach project conversation.
- **Settings**: max / resting / threshold HR, TRIMP coefficient, trainer FTP (no default values).

Garmin-derived data is labelled "Garmin"; anything built partly from it says "Derived in part from Garmin device data".

## Theme

`src/theme.ts` holds the background photo (credit shown at the bottom of each screen), the initials badge and the
source labels. The accent is `#6B93FF`. To change the photo, replace `PHOTO.url` with a direct image URL or a file in `public/`.

## Deployment

`dist/` is a static site (Netlify, Cloudflare Pages, Vercel…). Set `VITE_API_URL` at build time and
add the site URL to `CORS_ORIGINS` on the backend. Use HTTPS.
