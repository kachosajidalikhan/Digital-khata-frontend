# Khata Manager

Digital khata (shop ledger) for small shops. Urdu (RTL) and English. Works fully offline; data is stored on the device in IndexedDB.

## Run

```bash
npm install
npm run dev       # development
npm run build     # production build (dist/), installable as an app (PWA)
npm test          # ledger / backup / data-upgrade tests
npm run format    # prettier
```

## How data works

- All data lives in IndexedDB (photos included). If saving fails, a red banner is shown.
- Every record has a `uid`; customers have a `cid` (CNIC is an optional field). These ids are what the backend sync will use.
- Money is rounded to 2 decimals everywhere (`src/utils/money.js`). A negative balance = advance payment.
- Backup (Reports page) = JSON with version + checksum. Restore validates the file before replacing data.
- Old data (CNIC-keyed, localStorage) is upgraded automatically on first open.

## Settings

`.env` (see `.env.example`): `VITE_LOCAL_MODE=false` + `VITE_API_URL=<backend>` turns on login and sync. Default is local only.

## Sync (src/services/sync)

- Every record is compared with a hash of what the server last confirmed; different = not uploaded yet (nothing can be forgotten).
- Push (50 per request) then pull by server `seq`. Runs at start, 2 s after a change, when the network returns, when the tab is shown, and every minute.
- A record edited on this device and not yet uploaded is never overwritten by a pull.
- Server refusals (e.g. duplicate CNIC) show in the badge list; fixing the record sends it again.
