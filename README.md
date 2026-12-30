# Gym Tracker

Calories, macros and workouts in one app that installs to your phone's home screen. No account, no fees, no ads. Your data stays on your device.

## Run it on this computer

    npm start

Then open http://localhost:5173. Needs Node.js, nothing to install.

## After changing the code

    npm run build
    npm test

`npm run build` refreshes `sw.js`, which is how installed copies find out there is a new version.

## Put it on your phone

Phones only allow installing, offline use and camera scanning on an `https://` address, so host this folder on any static host (GitHub Pages, Cloudflare Pages, Netlify). There is no server part. Only the app's code is hosted, never your logs.

## Where things are

- `js/views/` one file per screen
- `js/calc.js` goals, portions, 1-rep max, records, trends (tested in `tests/`)
- `js/store.js` saving, loading and backups
- `js/health.js`, `js/views/steps.js` steps and the Apple Shortcuts link
- `js/backup.js`, `js/views/report.js` daily backup files and the weekly report
- `js/foods.js` built-in foods and the Open Food Facts lookup
- `js/exercises.js` exercise list and starter plans
- `vendor/`, `fonts/` bundled third-party files: Preact and htm (MIT, Apache-2.0), zxing-wasm (MIT), Archivo (OFL-1.1), full texts in `licenses/`

Product data comes from [Open Food Facts](https://openfoodfacts.org) under the Open Database License.
