"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function telegramMissing(
  method: string,
  token: string,
  chatId: string,
  options?: { allowEmptyToken?: boolean },
) {
  if (method !== "telegram") return false;
  if (!chatId.trim()) return true;
  if (!token.trim() && !options?.allowEmptyToken) return true;
  return false;
}

export function telegramPayload(method: string, token: string, chatId: string) {
  if (method !== "telegram") return {};
  return {
    ...(token.trim() ? { telegramBotToken: token.trim() } : {}),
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
  tokenRequired = true,
  tokenHint,
}: {
  method: string;
  token: string;
  onTokenChange: (value: string) => void;
  chatId: string;
  onChatIdChange: (value: string) => void;
  idPrefix?: string;
  tokenRequired?: boolean;
  tokenHint?: string | null;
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
          required={tokenRequired}
          value={token}
          onChange={(e) => onTokenChange(e.target.value)}
          className="font-mono"
          autoComplete="off"
          placeholder={
            tokenHint
              ? `Leave blank to keep ${tokenHint}`
              : tokenRequired
                ? undefined
                : "Leave blank to keep current"
          }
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
