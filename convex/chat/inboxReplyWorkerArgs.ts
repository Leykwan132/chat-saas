import { v, type Infer } from "convex/values";

export const inboxReplyWorkerArgs = v.object({
  conversationId: v.id("conversations"),
  promptContent: v.optional(v.string()),
  promptMessageId: v.optional(v.string()),
  inboundExternalId: v.optional(v.string()),
  sourceMessageUpdatedAt: v.optional(v.number()),
  avatarSourceEventId: v.optional(v.string()),
  replyRunId: v.optional(v.id("inboundReplyRuns")),
});

export type InboxReplyWorkerArgs = Infer<typeof inboxReplyWorkerArgs>;
