export type ActionKind = "join_notification" | "friend_welcome";

/** Attached action kinds returned on bot list/detail payloads. */
export type BotActionRef = {
  kind: ActionKind;
  enabled: boolean;
};

export type BotAction = {
  id: string;
  botId: number;
  kind: ActionKind;
  enabled: boolean;
  config: Record<string, unknown>;
  updatedAt: string;
};

export type UpsertBotActionRequest = {
  enabled?: boolean;
  config?: Record<string, unknown>;
};
