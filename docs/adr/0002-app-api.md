# 2. The iPhone and iPad app talks to the website's own code

Date: 2026-12-28. Status: accepted.

## Context

The app shows every customer screen of the mobile website, built in its own code (Expo, `mobile/`). It needs the same data and must follow the same rules: who may buy art, what a bid may be, what a photo may say. The website reads its data in Server Components and changes it with Server Actions, which only a browser page can use.

## Decision

- Two routes, both in this website: `GET /api/app/screens/<name>` reads one screen, and `POST /api/app/actions/<name>` does one thing.
- Neither holds rules of its own. A screen calls the same functions in `src/lib` as the page of the same path. An action runs the website's own Server Action; where it ends in a redirect or sets a cookie, the reply carries that back (`goto`, `token`, `cart`).
- What can be reached is listed by name in `src/lib/app-api`. Staff's actions and paying by card aren't on it.
- The app sends its session as a Bearer token kept in the phone's keychain, and a guest's cart in a header. Both routes need the header `x-hom-app`, which another website can't send, so a visitor's cookie can't be used from there.
- The app's screens have the website's paths, so a redirect, a notification or a link opens the same thing in both.
- Paying and joining open the website's own page in the in-app browser, already signed in through a one-time code that lives a minute. Card details never pass through the app.
- The app imports the types of these screens and actions, and the pure modules both sides need (money, dates, auction phases), from `src/`. It never bundles server code.

## Consequences

- A rule changed on the website is changed in the app without a new version of the app.
- An installed app can be older than the website. A screen's or action's fields may be added to, but not renamed or removed, while versions that read them are in use.
- A new customer action or page needs a line in the lists before the app can use it.
