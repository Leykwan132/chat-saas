import { lastReplyAuthorValidator } from "./inboxLastReply";
import { doc } from "convex-helpers/validators";
import { v } from "convex/values";
import schema from "./schema";

export const inboxHandlingSummaryValidator = doc(
  schema,
  "inboxConversationSummaries",
).extend({
  lastReplyAuthor: lastReplyAuthorValidator,
  aiResumeAt: v.union(v.number(), v.null()),
  aiResumeStartedAt: v.union(v.number(), v.null()),
  aiControlAvailable: v.boolean(),
  aiRepliesEnabled: v.boolean(),
  excludeFromAiReplies: v.boolean(),
  handling: v.union(
    v.literal("ai"),
    v.literal("human"),
    v.literal("attention"),
  ),
});
