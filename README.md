# Atlas

A private fitness and lifestyle tracker. One user, one phone, no account.

Everything you record is stored in IndexedDB on the device and never leaves it.
There is no server, no sign-in, no analytics and no third-party request of any
kind — the fonts are bundled rather than fetched, so the app works with the
phone in aeroplane mode.

## Running it

```bash
npm install
npm run dev        # development server
npm run build      # production build into dist/
npm run preview    # serve the production build on :4173
```

## Tests

```bash
npm test           # unit tests (pure logic)
npm run test:e2e   # browser tests — needs `npm run preview` running
npm run shots      # screenshots into the scratchpad, for eyeballing
npm run icons      # regenerate the app icons
```

The browser tests drive a real Chromium at 393×852 with a touch screen, in
`en-GB` and `Europe/London`, and fail on any console error.

## Installing it on Android

1. Open the deployed URL in Chrome.
2. Menu → **Add to Home screen**.

Installing matters: it asks Android for persistent storage, which stops the
system clearing your history to reclaim space. Settings → Storage tells you
which of the two states you are in. Back up regularly either way.

## Deploying

Pushing to `main` builds and publishes to GitHub Pages via
`.github/workflows/deploy.yml`. The workflow runs the unit tests first and will
not publish a failing build.

Two one-off settings are needed before the first deploy:

- The repository must be **public** (GitHub Pages is only free on public repos).
  Your data is unaffected — it lives on your phone, not in the repository.
- **Settings → Pages → Source → GitHub Actions**.

## Architecture

| Area | Where | Notes |
|---|---|---|
| Storage | `src/db/` | IndexedDB, nine stores, persistence requested on boot |
| State | `src/state/store.tsx` | Loads once into memory; every action writes through to disk |
| Pure logic | `src/lib/` | Dates, units, statistics, achievements, backup — all unit-tested |
| Design system | `src/index.css` | Tailwind v4 `@theme` tokens; no config file |
| Components | `src/components/` | `ui/`, `charts/`, `nav/` |
| Screens | `src/screens/`, `src/sheets/` | One file per destination |

### Decisions worth knowing

- **Weights are always stored in kilograms.** The unit setting only changes the
  display, so switching back and forth cannot corrupt a reading.
- **Records and streaks are derived, never stored.** They are recomputed from
  the underlying sets and logs, so editing history can never leave a stale
  personal best behind.
- **Day arithmetic is anchored at local noon**, so the GMT/BST change cannot
  shift a date by one.
- **Charts are single-series champagne only.** Champagne against the app's green
  measures ΔE 5.8 under simulated colour-vision deficiency — well under the
  safe threshold — so comparisons use small multiples rather than a second hue.
- **The weight curve uses monotone cubic interpolation**, which mathematically
  cannot overshoot, so the line never implies a weight you did not record.
- **Weeks start on Monday.**
