// Runs once when the server starts (Next.js calls it).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { squareConfig } = await import("@/lib/payments/config");
  if (!squareConfig()) return;
  const { startSweeping } = await import("@/lib/payments/sweep");
  startSweeping();
}
