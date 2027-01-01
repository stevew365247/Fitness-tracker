# Atlas — personal fitness & lifestyle tracker

A private, offline-first progressive web app. One user, one phone, no accounts,
no servers, no analytics. All data lives in IndexedDB on the device.

## Running it

```bash
npm install
npm run dev        # development
npm run build      # production build into dist/
npm run preview    # serve the production build
```

## Testing

```bash
npm test           # unit tests (Vitest) — dates, units, statistics
npm run test:e2e   # end-to-end flows in a Pixel-sized Chromium
npm run shots      # design screenshots
```

## Architecture

| Layer | Where | Notes |
|---|---|---|
| Design tokens | `src/index.css` | Colours, type, radii, motion |
| Data model | `src/db/schema.ts` | Weight always stored in **kg**; days are local `YYYY-MM-DD` |
| Persistence | `src/db/db.ts` | IndexedDB via `idb`, with `navigator.storage.persist()` |
| Pure logic | `src/lib/` | Dates, units, statistics, achievements — all unit-tested |
| State | `src/state/store.tsx` | Loads once, writes through to IndexedDB |
| UI | `src/components/`, `src/screens/`, `src/sheets/` | |

Personal records and streaks are **derived**, never stored, so editing history
can never leave a stale record behind.
