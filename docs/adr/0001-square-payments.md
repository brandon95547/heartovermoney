# 1. Card payments with Square

Date: 2026-12-28. Status: accepted.

## Context

The site recorded every purchase as paid without charging anyone. The client uses Square. What is
sold is scarce (numbered pieces, single auction lots, one ticket each), so nobody may be charged
for something that has just gone, and nothing may be handed over without being paid for.

## Decision

- **One pay page.** Art, Buy Now, tickets, food and auction wins each make a pending order, and
  `/orders/[id]/pay` takes the card. Memberships have their own page, since they charge monthly.
- **Hold, hand over, charge.** The card is held first. The goods are then handed over and the order
  marked paid in one database transaction, and only then is the held money taken. If the goods have
  gone, the hold is let go. A charge that gets no answer is finished by the hourly check.
- **Card details never reach us.** Square's own form in the page turns the card into a one-time
  token. We keep the card's brand and last four digits.
- **Memberships are Square subscriptions.** A tier is given only once its first month is paid. An
  unpaid renewal keeps the tier for a week.
- **Asking Square instead of webhooks.** Subscriptions are read when the member opens their
  membership and by an hourly check inside the app. This needs no public address or signing secret,
  works the same on a laptop, and a missed message can't leave a membership wrong. The cost is that
  a change can take up to an hour to show.
- **One client module** (`src/lib/payments/square.ts`) makes every call, with a timeout, a bounded
  retry and an idempotency key, so a repeat never charges twice.

## Consequences

- The app must be running for the hourly check to run.
- Each Square account needs its own membership plans (`npm run square:plans`).
- Refunding a membership month returns the money but doesn't end the membership.
