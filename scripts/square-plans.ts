// Makes the membership plans in the Square account of the current settings, and prints the
// settings that name them. Run it once per Square account: `npm run square:plans`. Running it
// again gives the same plans back, unless a price changed.
import { TIERS } from "../src/lib/membership";
import { squareConfig } from "../src/lib/payments/config";

const objects = TIERS.flatMap((t) => [
  { type: "SUBSCRIPTION_PLAN", id: `#${t.id}`, subscription_plan_data: { name: `Heart Over Money: ${t.name}` } },
  {
    type: "SUBSCRIPTION_PLAN_VARIATION", id: `#${t.id}_monthly`,
    subscription_plan_variation_data: {
      name: `${t.name}, monthly`, subscription_plan_id: `#${t.id}`,
      phases: [{ cadence: "MONTHLY", ordinal: 0, pricing: { type: "STATIC", price_money: { amount: t.cents, currency: "USD" } } }],
    },
  },
]);

async function main() {
  const config = squareConfig();
  if (!config) throw new Error("Fill in the SQUARE_ settings first");
  const res = await fetch(`${config.api}/v2/catalog/batch-upsert`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Square-Version": "2026-11-18", "Content-Type": "application/json" },
    body: JSON.stringify({ idempotency_key: `hom-plans-${TIERS.map((t) => t.cents).join("-")}`, batches: [{ objects }] }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data.errors));
  const made = new Map<string, string>(data.id_mappings.map((m: { client_object_id: string; object_id: string }) => [m.client_object_id, m.object_id]));
  console.log(`# Membership plans (${config.sandbox ? "sandbox" : "live"})`);
  for (const t of TIERS) console.log(`SQUARE_PLAN_${t.id.toUpperCase()}=${made.get(`#${t.id}_monthly`)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
