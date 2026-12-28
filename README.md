# Triathlon App Frontend

Responsive React/Vite/TypeScript interface for triathlon training tracking. The app uses a glass-style theme,
translucent cards and one accent, and communicates with `triathlon-app-backend`.

## Requirements

- Node.js and npm
- A running `triathlon-app-backend`
- A backend access token (`API_TOKEN`)

## Development

```bash
npm install
npm run dev
```

Create a `.env` file and set `VITE_API_URL` to the backend URL, for example:

```dotenv
VITE_API_URL=http://localhost:8000
```

On first launch, enter the backend's `API_TOKEN`. The token is stored in local browser storage and can be removed
from the Settings screen.

Build and preview the static site:

```bash
npm run build
npm run preview
```

## Current screens

A slim icon rail on the left (bottom tab bar on phones). Real data only: a card with no data behind it is
left out, and every card footer names its source.

- **Today**: training readiness, volume and sport split for the current week, sleep, latest wellness scores,
  race countdown, last workout, planned sessions and a browser-saved daily checklist.
- **Health**: 14-, 30- or 90-day trends for HRV, resting HR, sleep, Body Battery, motivation, soreness,
  perceived sleep quality, fatigue and stress. Includes a morning check-in, recent notes and Withings body
  measurements (weight, body fat, muscle mass, water and bone mass).
- **Workouts**: recent sessions, estimated daily load and fitness/fatigue/form (CTL/ATL/TSB), sport split,
  12-week volume, `.FIT` import and per-session RPE or notes. CTL, ATL and TSB metrics include explanations
  on hover.
- **Nutrition**: searchable foods from the Ciqual database or custom entries, saved recipes and ingredients,
  batch-cooking inventory, and a monthly meal calendar with breakfast, lunch, dinner and snack slots.
- **Race plan**: race and training-phase timelines with month navigation, plus completed sessions in the
  current week.
- **Coach's memory**: a 3D network of sessions, notes, races and phases.
- **Coach summary**: generates a text summary for the last day or a configurable number of days, with an
  option to summarize the previous day.
- **Settings**: athlete values for max/resting/threshold HR, TRIMP coefficient and trainer FTP; Garmin and
  Withings status and manual sync controls; account sign-out.

## Planning and calendar views

- The Workouts and Today screens share a monthly calendar for completed activities, planned sessions and races.
- Calendar days show completed and planned work; selecting a day displays its details.
- The Workouts screen allows creating and deleting planned sessions.
- Race phases can be optionally overlaid on the calendar.

## Data sources and sync

- Garmin data is imported through the backend and labelled **Garmin**.
- Manually entered wellness data is labelled **Manual**.
- Estimates built from training or wellness data are labelled **Derived**.
- Withings measurements are synced from the Settings screen and displayed on Health.
- Garmin automatic sync runs once a day. The Settings screen also reports key expiry and manual sync status.
- Checklist items and completion state are stored locally in the browser.

## API configuration

All backend requests use `VITE_API_URL`. The app sends the access token from browser storage with each API
request and signs out automatically when the backend returns an unauthorized response.

## Theme

`src/theme.ts` holds the background photo (credit shown at the bottom of each screen), the initials badge and the
source labels. The accent is `#6B93FF`. To change the photo, replace `PHOTO.url` with a direct image URL or a file
in `public/`.

## Deployment

`npm run build` generates `dist/`, a static site suitable for Netlify, Cloudflare Pages or Vercel. Set
`VITE_API_URL` at build time, add the deployed site URL to `CORS_ORIGINS` on the backend, and use HTTPS.
