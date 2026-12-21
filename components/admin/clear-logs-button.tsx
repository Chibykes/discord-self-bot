"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useClearLogs } from "@/services/admin/mutations";

export function ClearLogsButton({
  botId,
  disabled,
}: {
  botId?: number;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const clearLogs = useClearLogs();
  const scope = botId !== undefined ? `bot #${botId}` : "all bots and users";

  function confirm() {
    clearLogs.mutate(botId, {
      onSuccess: ({ deleted }) => {
        setOpen(false);
        toast.success(`Cleared ${deleted} log ${deleted === 1 ? "line" : "lines"}`);
      },
      onError: (error) =>
        toast.error(error instanceof ApiError ? error.message : "Could not clear logs"),
    });
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="text-[10px] tracking-wider uppercase hover:text-[#f87171]"
      >
        Clear logs
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-none border-border bg-[var(--surface)]">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">CLEAR LOGS</DialogTitle>
            <DialogDescription>
              Permanently delete every activity log line for {scope}. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="rounded-none">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={confirm}
              disabled={clearLogs.isPending}
            >
              {clearLogs.isPending ? "Clearing" : "Clear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
