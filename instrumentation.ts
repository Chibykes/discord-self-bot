export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { BotRuntime } = await import("@/server/services/bot-runtime");
  await BotRuntime.resume();

  const { RenewalService } = await import("@/server/services/renewal");
  RenewalService.start();
}
