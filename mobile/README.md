# Heart Over Money: the iPhone and iPad app

The customer side of the website as an app with its own code (Expo, React Native). It shows the
same pages, with the same look, accounts and data. The admin panel stays on the website.

On top of the website it has notifications, a camera for event photos, and cards and tickets that
open without a signal.

## Start it

1. Start the website from the repo's root, letting it send people back to the app:
   `SITE_URL=http://localhost:3110 APP_SCHEMES="exp,heartovermoney" npx next dev -p 3110`
2. In this folder: `npm ci`, then `npx expo start --port 8190`, and press `i` for the simulator.
   It opens in Expo Go.

`.env.development` holds the website's address (`EXPO_PUBLIC_SITE_URL`). To use another one, put it
in `.env.local`.

## Check it

`npm run typecheck` and `npm run lint` here. The website's `npm test` and `npm run test:http` cover
what the app asks of the server. The screens themselves have no automated tests: look at them on
an iPhone and an iPad, upright and sideways.

## How it is organized

- `src/app`: one short file per screen, at the same path as on the website.
- `src/features`: the screens, by feature. One never imports another.
- `src/frame`: the menu and the bottom bar.
- `src/ui`, `src/lib`: what the features share. `src/theme.ts`: colors, type and sizes.
- `~/` is this app's `src`. `@/` is the website's: its types and its plain logic only.

The linter enforces these rules.

The app reads screens and sends actions through `/api/app` (see `docs/adr/0002-app-api.md`).
Paying for something, the documents and the admin panel open on the website, in a sheet over the
app, already signed in.

## Builds

Expo makes them in the cloud, from the committed code (`npx eas-cli@latest login` first). They are
set up in `eas.json`; the first two talk to the test site.

- `npx eas-cli@latest build -p ios --profile simulator`: for the simulator; needs no Apple account.
- `--profile phone`: for registered iPhones and iPads.
  It signs with the certificate and profile named in `credentials.json`, which stays on the Mac that
  builds and is never committed. A new test phone needs a new profile from Apple, then a new build.
- `--profile production`: for the App Store.

## Before a build for the App Store

- On the live server, the five `APPLE_…` values for Sign in with Apple (see `.env.example`).
- This version of the website running on the live site, which the `production` build talks to.
- A real iPhone, to try notifications, the camera, and signing in with Apple and Google.
