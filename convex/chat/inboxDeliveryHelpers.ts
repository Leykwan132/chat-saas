"use node";

import { v } from "convex/values";
import type { ActionCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import { metaIndicatorPool } from "../inboxPools";
import type { Doc } from "../_generated/dataModel";
import { type MetaIndicatorResult } from "./channelSend";
import { INBOX_REACTION_EMOJIS } from "../../shared/messageReactions";

export type MetaIndicatorActionResult =
  | { ok: true; skipped?: string }
  | { ok: false; error: string };

export const channelMediaItemValidator = v.object({
  url: v.string(),
  mediaType: v.string(),
  filename: v.optional(v.string()),
});

export type ReplyPersistResult = {
  agentMessageId: string;
  markedRead: boolean;
  latestInboundExternalId?: string;
};

export const reactionEmojiValidator = v.union(
  ...INBOX_REACTION_EMOJIS.map((emoji) => v.literal(emoji)),
);

export function isChannelConversation(
  conversation: Doc<"conversations">,
): boolean {
  return (
    conversation.service === "whatsapp" ||
    conversation.service === "instagram" ||
    conversation.service === "messenger"
  );
}

export function metaIndicatorActionResult(
  result: MetaIndicatorResult,
): MetaIndicatorActionResult {
  if (result.ok) return { ok: true };
  return { ok: false, error: result.error };
}

export function skippedMetaIndicator(
  reason: string,
): MetaIndicatorActionResult {
  return { ok: true, skipped: reason };
}

export function formatUserDisplayName(
  user: Doc<"users"> | null,
  fallback: string,
): string {
  if (user === null) return fallback;
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return name || user.email || fallback;
}

export async function enqueueMetaMarkSeenIfRead(
  ctx: ActionCtx,
  conversationId: Doc<"conversations">["_id"],
  result: Pick<
    ReplyPersistResult,
    "markedRead" | "latestInboundExternalId"
  > | null,
) {
  if (!result?.markedRead) return;
  await metaIndicatorPool.enqueueAction(
    ctx,
    internal.chat.inboxActions.internalSendMetaMarkSeen,
    {
      conversationId,
      messageExternalId: result.latestInboundExternalId,
    },
  );
}
