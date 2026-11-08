export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  // Set RUN_DISCORD_RUNTIME=0 on secondary web replicas to avoid dual Discord sessions.
  const runtimeEnabled = process.env.RUN_DISCORD_RUNTIME !== "0";
  if (runtimeEnabled) {
    const { BotService } = await import("@/server/services/bots");
    const { BotRuntime } = await import("@/server/services/bot-runtime");
    await BotService.clearOrphanedQueues();
    await BotRuntime.resume();
  }

  const renewalEnabled = process.env.RUN_RENEWAL_JOB !== "0";
  if (renewalEnabled) {
    const { RenewalService } = await import("@/server/services/renewal");
    RenewalService.start();
  }
}
