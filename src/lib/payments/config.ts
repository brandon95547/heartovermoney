// Square's settings, from the environment. SQUARE_ENV decides which Square is used: the sandbox
// unless it says production, so real cards are charged only where that was chosen. Server-only.
import "server-only";
import type { TierId } from "@/lib/membership";

export type SquareConfig = { sandbox: boolean; api: string; appId: string; token: string; locationId: string; script: string };

// What the card form in the browser needs. The access token is never part of it.
export type CardFormConfig = Pick<SquareConfig, "sandbox" | "appId" | "locationId" | "script">;

export function squareConfig(): SquareConfig | null {
  const { SQUARE_ENV, SQUARE_APP_ID, SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID } = process.env;
  if (!SQUARE_APP_ID || !SQUARE_ACCESS_TOKEN || !SQUARE_LOCATION_ID) return null;
  const sandbox = SQUARE_ENV !== "production";
  return {
    sandbox, appId: SQUARE_APP_ID, token: SQUARE_ACCESS_TOKEN, locationId: SQUARE_LOCATION_ID,
    api: sandbox ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com",
    script: sandbox ? "https://sandbox.web.squarecdn.com/v1/square.js" : "https://web.squarecdn.com/v1/square.js",
  };
}

export function cardFormConfig(): CardFormConfig | null {
  const c = squareConfig();
  return c && { sandbox: c.sandbox, appId: c.appId, locationId: c.locationId, script: c.script };
}

// Each membership's plan in Square (`npm run square:plans` makes them and prints these).
const planOf = (tier: TierId) => process.env[`SQUARE_PLAN_${tier.toUpperCase()}`] || null;

export function planFor(tier: TierId): string {
  const plan = planOf(tier);
  if (!plan) throw new Error(`SQUARE_PLAN_${tier.toUpperCase()} is not set`);
  return plan;
}

export const tierOfPlan = <T extends { id: TierId }>(tiers: readonly T[], plan: string) => tiers.find((t) => planOf(t.id) === plan)?.id ?? null;

export const membershipsReady = (tiers: readonly { id: TierId }[]) => !!squareConfig() && tiers.every((t) => planOf(t.id));
