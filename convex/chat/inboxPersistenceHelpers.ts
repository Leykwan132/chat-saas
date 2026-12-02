import { v } from "convex/values";
import { type MutationCtx } from "../_generated/server";
import { internalMutation } from "../triggers";
import type { Id } from "../_generated/dataModel";
import {
  ingestChannelMessage,
  ingestChannelMessageArgs,
  inferMediaMimeType,
} from "./threads";
import type { ChannelMediaItem } from "./channelSend";

export const channelMediaItemValidator = v.object({
  url: v.string(),
  mediaType: v.string(),
  filename: v.optional(v.string()),
});

export function contentTypeForMediaItem(item: ChannelMediaItem) {
  const mediaType = item.mediaType ?? inferMediaMimeType(item.url);
  if (mediaType.startsWith("image/")) return "image" as const;
  if (mediaType.startsWith("video/")) return "video" as const;
  if (
    mediaType === "application/pdf" ||
    mediaType.includes("wordprocessingml") ||
    mediaType.includes("spreadsheetml") ||
    mediaType.includes("presentationml") ||
    mediaType === "application/msword" ||
    mediaType === "application/vnd.ms-excel" ||
    mediaType === "application/vnd.ms-powerpoint"
  ) {
    return "document" as const;
  }
  return "file" as const;
}

export const internalIngestChannelMessage = internalMutation({
  args: ingestChannelMessageArgs,
  handler: async (ctx, args) => {
    return await ingestChannelMessage(ctx, args);
  },
});

export const internalIngestHistoricalChannelMessage = internalMutation({
  args: ingestChannelMessageArgs,
  handler: async (ctx, args) => {
    return await ingestChannelMessage(ctx, args);
  },
});

export async function latestIncomingExternalId(
  ctx: MutationCtx,
  conversationId: Id<"conversations">,
): Promise<string | undefined> {
  const recent = await ctx.db
    .query("messages")
    .withIndex("by_conversationId_and_createdAt", (q) =>
      q.eq("conversationId", conversationId),
    )
    .order("desc")
    .take(50);
  return recent.find((m) => m.direction === "incoming" && m.externalId)
    ?.externalId;
}

export function replyPersistResult(
  agentMessageId: string,
  markedRead: boolean,
  latestInboundExternalId?: string,
) {
  return latestInboundExternalId
    ? { agentMessageId, markedRead, latestInboundExternalId }
    : { agentMessageId, markedRead };
}
