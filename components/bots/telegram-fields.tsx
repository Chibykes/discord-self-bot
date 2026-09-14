"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function telegramMissing(method: string, token: string, chatId: string) {
  return method === "telegram" && (!token.trim() || !chatId.trim());
}

export function telegramPayload(method: string, token: string, chatId: string) {
  if (method !== "telegram") return {};
  return {
    telegramBotToken: token.trim(),
    telegramChatId: chatId.trim(),
  };
}

export function TelegramFields({
  method,
  token,
  onTokenChange,
  chatId,
  onChatIdChange,
  idPrefix = "",
}: {
  method: string;
  token: string;
  onTokenChange: (value: string) => void;
  chatId: string;
  onChatIdChange: (value: string) => void;
  idPrefix?: string;
}) {
  if (method !== "telegram") return null;

  return (
    <>
      <div className="space-y-2">
        <Label
          htmlFor={`${idPrefix}telegramToken`}
          className="text-xs tracking-wider uppercase"
        >
          Telegram bot token
        </Label>
        <Input
          id={`${idPrefix}telegramToken`}
          type="password"
          required
          value={token}
          onChange={(e) => onTokenChange(e.target.value)}
          className="font-mono"
          autoComplete="off"
        />
      </div>
      <div className="space-y-2">
        <Label
          htmlFor={`${idPrefix}telegramChat`}
          className="text-xs tracking-wider uppercase"
        >
          Telegram chat ID
        </Label>
        <Input
          id={`${idPrefix}telegramChat`}
          required
          value={chatId}
          onChange={(e) => onChatIdChange(e.target.value)}
          className="font-mono"
        />
      </div>
    </>
  );
}
