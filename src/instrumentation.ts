// Runs once when the server starts (Next.js calls it).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startHourly } = await import("@/lib/hourly");
  startHourly();
}
