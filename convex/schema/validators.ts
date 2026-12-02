import { v } from "convex/values";
import { CUSTOMER_SENTIMENTS } from "../../shared/customerSentiment";

export const customerSentimentValidator = v.union(
  ...CUSTOMER_SENTIMENTS.map((sentiment) => v.literal(sentiment)),
);

export const serviceValidator = v.union(
  v.literal("whatsapp"),
  v.literal("instagram"),
  v.literal("messenger"),
  v.literal("web"),
  v.literal("avatar"),
);

export const conversationServiceValidator = v.union(
  v.literal("playground"),
  v.literal("whatsapp"),
  v.literal("instagram"),
  v.literal("messenger"),
  v.literal("web"),
  v.literal("avatar"),
);

export const analyticsMetricValidator = v.union(
  v.literal("conversationCount"),
  v.literal("activeConversationCount"),
  v.literal("convertedCount"),
  v.literal("droppedCount"),
  v.literal("conversionDurationMs"),
  v.literal("firstReplyDurationMs"),
  v.literal("firstReplyCount"),
  v.literal("firstHumanReplyDurationMs"),
  v.literal("firstHumanReplyCount"),
  v.literal("assignedConversationCount"),
  v.literal("messageSentCount"),
  v.literal("avgMessagesPerConversationDenominator"),
  v.literal("channelConversationCount"),
  v.literal("channelConvertedCount"),
  v.literal("topicMentionCount"),
);

export const customerServiceValidator = v.union(
  v.literal("whatsapp"),
  v.literal("instagram"),
  v.literal("messenger"),
  v.literal("web"),
  v.literal("avatar"),
  v.literal("manual"),
);

export const whatsappSyncTypeValidator = v.union(
  v.literal("smb_app_state_sync"),
  v.literal("history"),
);

export const whatsappSyncRequestStatusValidator = v.union(
  v.literal("pending"),
  v.literal("requested"),
  v.literal("completed"),
  v.literal("failed"),
  v.literal("not_shared"),
);

export const whatsappStagingSyncStatusValidator = v.union(
  v.literal("pending"),
  v.literal("syncing"),
  v.literal("completed"),
  v.literal("failed"),
);

export const whatsappHistorySyncStatusValidator = v.union(
  v.literal("requested"),
  v.literal("syncing"),
  v.literal("completed"),
  v.literal("not_shared"),
  v.literal("failed"),
);

export const whatsappContactSyncStatusValidator = v.union(
  v.literal("requested"),
  v.literal("syncing"),
  v.literal("completed"),
  v.literal("failed"),
);

export const whatsappConnectionAttemptStatusValidator = v.union(
  v.literal("started"),
  v.literal("signup_finished"),
  v.literal("token_ready"),
  v.literal("connected"),
  v.literal("syncing"),
  v.literal("completed"),
  v.literal("cancelled"),
  v.literal("error"),
);

export const appointmentFieldTypeValidator = v.union(
  v.literal("text"),
  v.literal("number"),
  v.literal("select"),
  v.literal("boolean"),
  v.literal("date"),
  v.literal("time"),
  v.literal("phone"),
);

export const appointmentTimeSlotPolicyValidator = v.union(
  v.literal("offer_slots"),
  v.literal("customer_suggests"),
);

export const appointmentSalesStyleValidator = v.union(
  v.literal("proactive"),
  v.literal("neutral"),
  v.literal("gentle"),
);

export const appointmentAssignmentStrategyValidator = v.union(
  v.literal("conversation_owner"),
  v.literal("balanced"),
  v.literal("round_robin"),
  v.literal("specific_user"),
);

export const whatsappTemplateParameterFormatValidator = v.union(
  v.literal("named"),
);

export const whatsappTemplateHeaderFormatValidator = v.union(
  v.literal("DOCUMENT"),
  v.literal("IMAGE"),
  v.literal("VIDEO"),
);

export const whatsappTemplateMediaMimeTypeValidator = v.union(
  v.literal("application/pdf"),
  v.literal("image/jpeg"),
  v.literal("image/jpg"),
  v.literal("image/png"),
  v.literal("video/mp4"),
);

export const whatsappTemplateMediaStatusValidator = v.union(
  v.literal("preparing"),
  v.literal("ready"),
  v.literal("failed"),
);

export const appointmentCollectedValueValidator = v.union(
  v.string(),
  v.number(),
  v.boolean(),
  v.null(),
);

export const appointmentServiceFieldValidator = v.object({
  key: v.string(),
  label: v.string(),
  type: appointmentFieldTypeValidator,
  options: v.optional(v.array(v.string())),
});

export const appointmentBookingSlotValidator = v.object({
  startAt: v.number(),
  endAt: v.number(),
  assignedUserId: v.id("users"),
  assignedWorkosUserId: v.string(),
  assignedDisplayName: v.optional(v.string()),
});

export const whiteLabelPlanKeyValidator = v.union(
  v.literal("free"),
  v.literal("starter"),
  v.literal("growth"),
  v.literal("business"),
);

export const whiteLabelPartnerStatusValidator = v.union(
  v.literal("active"),
  v.literal("suspended"),
);

export const whiteLabelPartnerAccessStatusValidator = v.union(
  v.literal("active"),
  v.literal("revoked"),
);

export const whiteLabelOrganizationStatusValidator = v.union(
  v.literal("active"),
  v.literal("suspended"),
);

export const whiteLabelDomainStatusValidator = v.union(
  v.literal("pending"),
  v.literal("active"),
  v.literal("suspended"),
  v.literal("failed"),
);

export const whiteLabelCustomHostnameSetupStateValidator = v.union(
  v.literal("draft"),
  v.literal("ownership_pending"),
  v.literal("ownership_checking"),
  v.literal("dcv_pending"),
  v.literal("certificate_checking"),
  v.literal("cutover_pending"),
  v.literal("connection_checking"),
  v.literal("connected"),
  v.literal("failed"),
);

export const whiteLabelCreditLedgerEventValidator = v.union(
  v.literal("monthly_allowance"),
  v.literal("manual_grant"),
  v.literal("usage_deduction"),
  v.literal("plan_change"),
);
