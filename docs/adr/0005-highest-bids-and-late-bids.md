# Highest bids set ahead, and extra time after a late bid

## Context
A guest had to watch a lot and bid again each time someone passed them, and a bid in the last
seconds left nobody time to answer. Both keep the price, and the charity's share, lower than it
could be.

## Choice
- A bidder may name a highest bid. The site bids for them only as far as it takes to stay ahead.
  The rule is one pure function (`resolveBid` in `src/lib/auctions.ts`), and `src/lib/bidding.ts`
  applies it with the lot locked.
- The ceiling is `max_cents` on the bid row, and only its owner is ever shown it. Every price the
  site bids is an ordinary bid row, so the history, closing a lot and the reports read as before.
- Between equal highest bids the first one leads, and only its row is written, so there are no ties.
- Removing a bid also withdraws that bidder's highest bid on the lot.
- A bid in the last 2 minutes moves the end to 2 minutes from then. It is a fixed rule, not a setting.
