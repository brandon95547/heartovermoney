// The hourly payments check, started with the server (src/instrumentation.ts).
import "server-only";
import { sweepMemberships } from "@/lib/payments/memberships";
import { sweepOrders } from "@/lib/payments/orders";

const HOUR = 3_600_000;

async function sweep() {
  for (const run of [sweepOrders, sweepMemberships]) {
    await run().catch((err) => console.error("[payments] hourly check:", err));
  }
}

export function startSweeping() {
  // A minute after starting, so a restart picks up what the last one left without slowing it.
  setTimeout(sweep, 60_000).unref();
  setInterval(sweep, HOUR).unref();
}
