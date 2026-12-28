// What the server does every hour, started with it (src/instrumentation.ts).
import "server-only";
import { endAppleLinks } from "@/lib/apple-links";
import { forgetAddresses } from "@/lib/delete-account";
import { squareConfig } from "@/lib/payments/config";
import { sweepMemberships } from "@/lib/payments/memberships";
import { sweepOrders } from "@/lib/payments/orders";
import { sendEventReminders } from "@/lib/push";

const HOUR = 3_600_000;

async function run() {
  const jobs = [...(squareConfig() ? [sweepOrders, sweepMemberships] : []), sendEventReminders, forgetAddresses, endAppleLinks];
  for (const job of jobs) await job().catch((err) => console.error(`[hourly] ${job.name}:`, err));
}

export function startHourly() {
  // A minute after starting, so a restart picks up what the last one left without slowing it.
  setTimeout(run, 60_000).unref();
  setInterval(run, HOUR).unref();
}
