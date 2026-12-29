import assert from "node:assert/strict";
import { test } from "node:test";
import { closedLabel, lotPhase } from "../src/lib/auctions";

test("a lot whose bidding has ended is closed, even before it is marked sold", () => {
  const lot = { status: "open", buyNowCents: null, auctionStartsAt: new Date("2026-01-01T18:00:00Z"), auctionEndsAt: new Date("2026-01-01T19:00:00Z") };
  assert.equal(lotPhase(lot, new Date("2026-01-01T19:00:01Z")), "closed");
  assert.equal(closedLabel(lot), "Closed");
  assert.equal(closedLabel({ status: "sold" }), "Sold");
});
