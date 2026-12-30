# Heart Over Money

The staging website for Heart Over Money: limited-edition art from the mission, the live
Art + Charity events, and the collector's card onboarding. Mobile first; it widens to a
centered column on tablets and desktops.

Next.js 16 (App Router, React 19), Tailwind CSS 4, Postgres 16 through Drizzle ORM.

## Running it locally

You need Node 20 or later and Docker.

```bash
npm install
cp .env.example .env.local      # then set SESSION_SECRET: openssl rand -base64 32
npm run db:up                   # Postgres 16 in Docker, on port 5434
npm run db:migrate              # create the tables
npm run db:seed                 # demo data (wipes the tables first)
npm run dev                     # http://localhost:3100
```

`npm run db:seed` can be run again at any time to reset the demo data. The demo accounts
(an admin, a VIP and a member) and their password are listed at the top of
`scripts/seed.ts`.

## The iPhone and iPad app

`mobile/` holds the app (Expo), with every customer screen of the mobile website in its own code;
the admin panel stays on the website. It has its own README. It reads and changes everything through
`/api/app` (`src/lib/app-api/`), which calls the same queries and Server Actions as the pages do;
`docs/adr/0002-app-api.md` says why. Set `APP_SCHEMES` and the `APPLE_…` values
(`.env.example`) for its sign-in with Google and Apple.

## Card payments

Cards are charged through Square: art, Buy Now, tickets, food, auction wins and the monthly
memberships. Every purchase is paid on one page (`/orders/[id]/pay`), and refunds are made from
the order in the admin. `docs/adr/0001-square-payments.md` says how it works and why.

Set the `SQUARE_` settings in `.env.local` (`.env.example` lists them). While `SQUARE_ENV` is
`sandbox`, only Square's test cards work and no money moves: 4111 1111 1111 1111 with any future
date, code 111 and any postal code is accepted, and code 911 is declined. Without the settings,
the pay page says card payments aren't on yet.

Memberships are plans kept in the Square account. Run `npm run square:plans` once per account to
make them, and copy the four ids it prints into the settings.

## Email

A guest checking out gets a 6-digit code by email and types it before the order's account is
opened (`src/lib/email-code.ts`), so a server without mail can't take guest orders from real people.
A bidder who is outbid gets an email and, with the app, a phone notification (`src/lib/outbid.ts`).
Password resets, those codes, auction news and Contact messages send email through any SMTP provider: set `SMTP_URL` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
and `MAIL_FROM` (and `CONTACT_EMAIL` for where Contact messages go). Without those server settings
nothing is sent; the email is written to the server log instead, so on a machine without
mail the reset link is in the log.

## Link previews

A link pasted into a message or an email shows the page's title, description and a picture: the
item's own (art, lot, city, film, event) from `/share/…`, and `public/share-card.jpg` elsewhere
(`src/lib/share.ts`). Pages built ahead of time take the site's address from `SITE_URL` at build
time, so set it when building for a server (`docker-compose.prod.yml` passes it in).

## What's in it

| Area | Pages |
| --- | --- |
| Products | Home (`/`, open to everyone), artwork (`/art/[slug]`), artists with Follow (`/artists/[slug]`), collections (`/cities`, `/cities/[slug]`), cart and checkout, order confirmation |
| Auctions | All lots by phase (`/auctions`), and a lot (`/auctions/[id]`): VIP early Buy Now before the event, then live bidding, with a highest bid set ahead if wanted; a bid in the last 2 minutes adds time. A lot is an art piece or a sponsor's donated item, and shows from its listing time. `/auction/[id]` redirects there |
| The next event | `/events`, the link on the cards handed out: sign in, pick the collector card you'll get at the door, the Joker's game (timed on the server), a line about yourself (with a VIP upgrade for non-VIPs), then the door or the mail, and a QR code for the door |
| Events | Overview (with the contract's terms and documents), Details (Tonight's Scoreboard), photo wall (share, download), posting a photo, food and drink from each vendor, Tickets (`/events/[slug]/tickets`) |
| Tickets | General admission, whose price goes up as the event nears (by default $20 at 90 days out, $30 at 60, $60 at 30), and VIP early entry ($100). Each ticket has a QR code for the door. A partner's giveaway (`/giveaways/[slug]`, e.g. Super Taco's 200 cards) gives the first people to claim a free VIP early entry, then offers the tickets |
| Posts | The current event's Overview (`/posts` redirects there): its posts are photos attached to the event, with hashtags. People can thumbs-down a photo (five take it off the wall); admins can remove one, and restore removed photos at `/admin/photos` |
| Collecting | Vault, certificates of authenticity (`/certificates/[code]`): a public check that a piece is genuine, with its ownership record; the owner's name shows only to the owner |
| Stories | Films (`/films`, `/films/[slug]`), The mission, About, Contact |
| Account | Sign in and up, Forgot details (`/reset-password`), Profile, My cards (`/profile/cards`), Settings (shipping address, email updates, password), Membership, Search with filters |
| Admin | `/admin`, for accounts with the admin role (see below) |
| Posts: Chat | `/chat`, the Connections Messenger: the attendee list (guests who allow it in Settings); messaging itself is next |

Navigation (agreed with the client, October 2026): the site has two sections. **Products**
(home `/`, art, artists, collections, auctions, cart) shows Home · Search · ♥ · Profile · Cart;
**Posts** (events and Chat) shows Home · Search · $ · Profile · Chat. Posts' homepage is the
current event's Overview (design page 10): a "post" is a photo attached to an event, shown as a
thumbnail down its left side (with + on top to post one, when signed in) and full screen on the
event's photo wall (page 9), with the poster's hashtags. `/posts` redirects to it. The center icon is
the way to the other section (♥ to Posts, $ back to Products); Home goes to the current
section's homepage; Search searches the current section (`/search?in=posts` on Posts). Pages
shared by both (Profile, Settings, the Vault, the stories) keep the section the visitor came
from (`hom_section` cookie). Nothing opens above the bar. Settings are behind the gear on
Profile. Chat opens the Connections Messenger for guests registered for the next event; a
visitor who isn't signed in is offered sign in, and one who isn't registered goes through the
card process first, which ends at the Messenger. ☰ on the Products home and the Posts feed
opens the site menu (Collections, Auctions, Membership, the next event, Posts, Films, The
mission, About, Contact).

One event runs at a time; `/events` always means the next one. Any membership (from $10 a
month) makes someone a VIP. Only VIPs can buy fine art (prints and founders' art); a guest who
taps Buy is sent to sign in, and a member to Membership, and both come back to the piece.
Merch, shoes and food are open to everyone. Auction lots: Buy Now before the event is a VIP
early deal; at the live auction anyone signed in can bid, except on art lots (`lots.is_art`),
which stay VIP-only. The 700 Club is $77 a month, with 700 seats. Super Optimistic VIP ($100 a month,
formerly Mission Sponsor) is in the 700 Club, with 100 seats.

Artists, auction sellers (the artist, or the sponsor who donated the lot) and food vendors can be
linked to their own accounts in the admin panel; a linked account sees its sales on Profile. The
charity gets its share of the art sales and of the auction sales, each set per event.

Certificate IDs follow the business plan: `TITLE_NUMBER/EDITION_CITY-ST_MM.DD.YYYY-ARTIST`.

## The admin panel

`/admin` runs the site without touching the database. Every change is kept in the activity
log (`/admin/activity`) with who made it, and changes that matter (a membership set by hand,
a piece retired, a refund, a removed bid) need a reason.

| Section | What it does |
| --- | --- |
| Dashboard | What needs doing (orders to hand over or ship, messages, photos the community removed), the next event, the latest orders and changes |
| Orders | Filter by what's open; hand over or ship (with tracking); refund (the order leaves the scoreboard, its numbered pieces are retired) |
| Art | Pieces (price, edition size, release date, pictures), artists, collections (each city's story, song and cover) |
| Editions | Every numbered piece and its owner; record a sale made in person; move a piece to a new owner; mark it void or damaged |
| Events | Details, terms, sponsors, documents, cost goal, the charity's shares of art and auction sales, ticket prices; tickets issued and partner giveaways; food vendors, their menus and what each sold |
| Cards | Card types (add one, give it its design); each event's deck; add a run of codes or import printed ones; mark mailed; cancel a registration |
| Auctions | Schedule lots (art or a sponsor's donation, when each is listed, the seller's account); see bids; remove a bid; close a lot to the top bidder |
| Members | Roles and memberships, 700 Club seats; set a membership by hand; email a password reset link |
| Content | The home page's current drop, the Mission and About introductions, films |
| Reports | Photos and messages people reported: take one down, or leave it |
| Photos, Messages, Check-in | Restore removed photos; Contact messages; the door check-in for tickets and collector cards |

A drop with a release date in the future can be bought only by VIPs until then (their early
access). Pictures added in the admin panel are saved with posted photos in `UPLOAD_DIR`.

## Where things are

- `src/app/`: pages, one folder per route. Server Actions are in `src/app/actions/`.
- `src/components/`: shared pieces (navigation, cards, forms, buttons).
- `src/lib/`: data queries (`queries.ts`), the session and current user (`session.ts`,
  `dal.ts`), and formatting, membership tiers and certificate IDs.
- `src/db/schema.ts`: the tables. After changing it, run `npm run db:generate`, then
  `npm run db:migrate`.
- `scripts/seed.ts`: the demo data, and the placeholder pictures in `public/placeholders/`.
- Photos people post are saved in `storage/uploads/` (not in git), or wherever `UPLOAD_DIR`
  points, and served by `/media/[name]`. A removed photo goes only to admins, and deleting a
  record deletes its picture files (`docs/adr/0004-removed-and-deleted-pictures.md`).

## Staging

https://heartovermoney.skylanex.com runs from a checkout in `/var/www/heartovermoney` on the
phansora.com server: the app and its own Postgres in Docker (`docker-compose.prod.yml`),
behind nginx (`/etc/nginx/conf.d/heartovermoney.skylanex.com.conf`, proxying to port 3100).
Docker restarts both after a reboot. Settings are in `.env` beside the compose file on the
server, including `SEED_PASSWORD`, the demo accounts' password there, and the `SQUARE_` settings.

To release the latest `master`:

```bash
ssh root@phansora.com 'cd /var/www/heartovermoney && git pull && docker compose -f docker-compose.prod.yml up -d --build && docker image prune -f'
```

Uploaded pictures are saved without their hidden data (where a photo was taken, and the rest).
To clean pictures stored before that, keeping their addresses (safe to run again):

```bash
ssh root@phansora.com 'cd /var/www/heartovermoney && docker compose -f docker-compose.prod.yml run --rm app npx tsx --conditions=react-server scripts/clean-uploads.ts'
```

Migrations run when the app starts. To reset the demo data on staging (this wipes it):

```bash
ssh root@phansora.com 'cd /var/www/heartovermoney && docker compose -f docker-compose.prod.yml run --rm app npx tsx scripts/seed.ts'
```

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run test:http    # the app's requests, against a site that is already running
npm run build
```

The tests cover payments, reports, blocks, the check on what people post and account deletion. They use their own database (`heartovermoney_test`, in the same
Postgres) and a stand-in for Square, so they need no keys.

The build fails if a page reads the database, cookies or the request outside a `<Suspense>`
boundary (Next.js Cache Components), so run it before pushing.

## Open questions

Jesse's notes of 2026-11-24 were built on 2026-12-09 with these choices, to confirm with him:

- City Builder is renamed Mission Sponsor at its $100 price; the old $250 Mission Sponsor tier is
  folded into it (two tiers can't share a name). Its members moved to it.
- Supporter, the $10 minimum, replaces the $25 one, so every member from $10 can bid on art.
- The 100 Super Optimistic seats are Mission Sponsor's, counted within the 700 Club's 700.
- The charity's shares are of the art sales and of the auction sales (not of the profit).
- After a giveaway's free entries run out, "the longer you wait, the price goes up" is the
  general ticket's price steps; VIP early entry stays one price.
- Food vendors have no stars or ratings yet, and their fees aren't tracked.

The client has answered most of the first questions. Still open:

- Founding Collector: the call notes say anyone who gives any amount; the business plan
  (page 55) says anyone who owns Year 1 artwork.
- Resale: every numbered piece keeps an ownership record (`provenance`) from its first sale,
  so its history can follow it, but how transfers between collectors work isn't decided.
- Bidding: the overview says everyone bids at the live auction and the client says art is
  VIP-only; the site does both (art lots VIP-only), pending his confirmation.
- The card faces and the film posters are stand-ins until the real designs and films arrive.
- Card payments run in Square's sandbox until Jesse's own Square account is ready. Going live needs
  its settings and its own membership plans.
