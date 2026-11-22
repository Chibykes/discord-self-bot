export type ExtraToolKind = "friend_welcome";

/** Attached tool kinds returned on bot list/detail payloads. */
export type BotExtraToolRef = {
  kind: ExtraToolKind;
  enabled: boolean;
};

export type ExtraToolAttachment = {
  id: string;
  extraToolId: string;
  botId: number;
  message: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  bot: {
    id: number;
    owner: string;
    discordUsername: string | null;
    discordDisplayName: string | null;
    status: string;
  };
};

export type ExtraTool = {
  id: string;
  userId: string;
  kind: ExtraToolKind;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerIsSystem?: boolean;
  attachments: ExtraToolAttachment[];
};

export type ListExtraToolsParams = {
  kind?: ExtraToolKind;
  userId?: string;
};

export type CreateExtraToolRequest = {
  kind: ExtraToolKind;
  userId?: string;
  enabled?: boolean;
};

export type UpdateExtraToolRequest = {
  enabled: boolean;
};

export type CreateAttachmentRequest = {
  botId: number;
  message: string;
  enabled?: boolean;
};

export type UpdateAttachmentRequest = {
  message?: string;
  enabled?: boolean;
};
