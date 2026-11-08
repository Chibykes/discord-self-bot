import { toast } from "sonner";

const ACTION_LABEL: Record<string, string> = {
  start: "Start",
  stop: "Stop",
  pause: "Pause",
  restart: "Restart",
  enable: "Enable",
  disable: "Disable",
};

export function botActionQueuedMessage(id: number, action: string) {
  const label = ACTION_LABEL[action] ?? action;
  return `Bot #${id}: ${label.toLowerCase()} queued — finishes in background. Status updates when Discord settles.`;
}

export function toastBotAction(
  id: number,
  action: string,
  queued: boolean | undefined,
  fallbackStatus?: string,
) {
  if (action === "enable") {
    toast.success(`Bot #${id} enabled`);
    return;
  }
  if (queued) {
    toast.success(botActionQueuedMessage(id, action));
    return;
  }
  toast.success(
    fallbackStatus
      ? `Bot #${id} marked ${fallbackStatus}`
      : `Bot #${id} updated`,
  );
}

/** Refetch lists/detail while background Discord work may flip status. */
export function scheduleBotStatusRefresh(invalidate: () => void) {
  invalidate();
  const delays = [2_000, 5_000, 12_000, 30_000];
  for (const ms of delays) {
    window.setTimeout(() => invalidate(), ms);
  }
}
