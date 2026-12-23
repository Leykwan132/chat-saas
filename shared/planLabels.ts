import {
  type PlanKey,
  KB,
  MB,
  BASIC_LIMITED_MODELS_LABEL,
  ADVANCED_MODELS_LABEL,
  LIMITED_CHANNELS_LABEL,
  ALL_CHANNELS_LABEL,
} from "./planDefinitions";
export function formatAgentLimit(count: number | "unlimited"): string {
  if (count === "unlimited") return "Unlimited AI agents";
  return count === 1 ? "1 AI Agent" : `${count.toLocaleString()} AI Agents`;
}

export function formatChannelLimit(count: number | "unlimited"): string {
  return count === "unlimited" ? ALL_CHANNELS_LABEL : LIMITED_CHANNELS_LABEL;
}

export function getAiModelAccessLabel(planKey: PlanKey): string {
  return planKey === "free"
    ? BASIC_LIMITED_MODELS_LABEL
    : ADVANCED_MODELS_LABEL;
}

export function formatKnowledgeBaseLimit(bytes: number): string {
  if (bytes < MB) {
    return `${Math.round(bytes / KB).toLocaleString()}KB`;
  }
  return `${Math.round(bytes / MB).toLocaleString()}MB`;
}

export function formatKnowledgeBasePerAgentLimit(bytes: number): string {
  return `${formatKnowledgeBaseLimit(bytes)} per agent`;
}

export function isKnowledgeBaseLimitLabel(label: string): boolean {
  return /^[\d,]+(?:KB|MB)(?: per agent)?$/.test(label);
}

export const AI_LEAD_TEMPERATURE_LABEL = "AI Lead Temperature";
export const CHAT_SUMMARY_LABEL = "Chat summary";
export const BASIC_ANALYTICS_LABEL = "Basic Analytics";
export const AI_WORKFLOWS_LABEL = "AI Workflows";
export const MEDIA_UNDERSTANDING_LABEL = "Visual & Voice Intelligence";
export const MEDIA_UNDERSTANDING_HOVER_DESCRIPTION =
  "AI is able to understand the audio and photos sent by users.";
export const TEAM_ANALYTICS_LABEL = "Team analytics";
export const TOPIC_ANALYTICS_LABEL = "Advanced Analytics";
export const ADVANCED_ANALYTICS_INCLUDES = [
  "Common Topic Detection",
  "Customer Sentiment",
] as const;
export const CREDITS_COMPARISON_LABEL = "Credits / mo";
export const CHANNELS_COMPARISON_LABEL = "Channels";

export const SUPPORTED_CHANNEL_DISPLAY_NAMES = [
  "WhatsApp",
  "Instagram",
  "Messenger",
] as const;

export const AI_TAGGED_PLAN_FEATURE_LABELS = [
  AI_LEAD_TEMPERATURE_LABEL,
  CHAT_SUMMARY_LABEL,
  TOPIC_ANALYTICS_LABEL,
] as const;

export function isAiTaggedPlanFeature(label: string): boolean {
  return (AI_TAGGED_PLAN_FEATURE_LABELS as readonly string[]).includes(label);
}

export const AI_LEAD_TEMPERATURE_HOVER_TITLE = "AI Lead Temperature";
export const AI_LEAD_TEMPERATURE_DAILY_HOVER_DESCRIPTION =
  "AI classifies each lead as Hot, Warm, or Cold during initial sync and refreshes eligible active conversations daily when new messages arrive.";
export const AI_LEAD_TEMPERATURE_HOVER_DESCRIPTION =
  "Starter classifies leads once during initial sync. Growth and higher plans refresh eligible active conversations daily when new messages arrive.";

export const KNOWLEDGE_BASE_HOVER_TITLE = "Knowledge base";
export const KNOWLEDGE_BASE_HOVER_DESCRIPTION =
  "Storage for each AI agent's knowledge base — the documents, Q&A, files, and web content your agent uses to answer customer questions.";

export const CREDITS_HOVER_TITLE = "Credits";
export const CREDITS_HOVER_DESCRIPTION =
  "Your monthly credit quota refreshes each billing cycle. Usage depends on the model — different models deduct different credits per AI message.";

export const CHAT_SUMMARY_HOVER_TITLE = "Chat summary";
export const CHAT_SUMMARY_HOVER_DESCRIPTION =
  "One button generation for your chat summary.";

export const BASIC_ANALYTICS_HOVER_TITLE = "Basic Analytics";
export const BASIC_ANALYTICS_HOVER_DESCRIPTION =
  "It will record AI agent usage so you can track agent activity over time.";

export const CHANNELS_HOVER_TITLE = "Supported channels";
export const LIMITED_CHANNELS_HOVER_DESCRIPTION =
  "You can connect one platform only for each AI agent.";
export const ALL_CHANNELS_HOVER_DESCRIPTION =
  "You can connect all three platforms — WhatsApp, Instagram, and Messenger — for every AI agent.";
export const CHANNELS_HOVER_DESCRIPTION =
  "Free: one platform only per AI agent. Paid: all three platforms for every AI agent.";

export function getChannelsHoverDescription(label: string): string {
  if (label === LIMITED_CHANNELS_LABEL || label === "Limited") {
    return LIMITED_CHANNELS_HOVER_DESCRIPTION;
  }
  if (label === ALL_CHANNELS_LABEL || label === "All") {
    return ALL_CHANNELS_HOVER_DESCRIPTION;
  }
  return CHANNELS_HOVER_DESCRIPTION;
}

export const SUPPORTED_PLATFORM_HOVER_LABEL = "Supported Platform:";

export const ADVANCED_ANALYTICS_HOVER_TITLE = "Advanced Analytics";
export const ADVANCED_ANALYTICS_HOVER_DESCRIPTION =
  "AI-powered conversation insights to help you understand what customers talk about and how they feel.";

export const TEAM_MEMBERS_HOVER_TITLE = "Team members";
export const TEAM_MEMBERS_HOVER_DESCRIPTION =
  "Members who can log in to the shared inbox to view, assign, or reply to conversations.";

export function isAiLeadTemperatureLabel(label: string): boolean {
  return label === AI_LEAD_TEMPERATURE_LABEL;
}

export function getAiLeadTemperatureHoverDescription(planId?: PlanKey): string {
  if (planId === "growth") {
    return AI_LEAD_TEMPERATURE_DAILY_HOVER_DESCRIPTION;
  }
  return AI_LEAD_TEMPERATURE_HOVER_DESCRIPTION;
}

export function isChatSummaryLabel(label: string): boolean {
  return label === CHAT_SUMMARY_LABEL;
}

export function isTopicAnalyticsLabel(label: string): boolean {
  return label === TOPIC_ANALYTICS_LABEL;
}

export function isTeamMembersLabel(label: string): boolean {
  return (
    label === "Team members" ||
    /^(?:Unlimited|[\d,]+) team members$/.test(label)
  );
}

export function isBasicAnalyticsLabel(label: string): boolean {
  return label === BASIC_ANALYTICS_LABEL;
}

export function isTeamAnalyticsLabel(label: string): boolean {
  return label === TEAM_ANALYTICS_LABEL;
}

export function isPlanCreditsLabel(label: string): boolean {
  return (
    label === CREDITS_COMPARISON_LABEL || /^[\d,]+ credits \/ mo$/.test(label)
  );
}

export function isChannelsComparisonLabel(label: string): boolean {
  return label === CHANNELS_COMPARISON_LABEL;
}

export function isChannelLimitLabel(label: string): boolean {
  return (
    label === LIMITED_CHANNELS_LABEL ||
    label === ALL_CHANNELS_LABEL ||
    (/\bchannels?$/.test(label) && !label.includes("credits"))
  );
}

export function isPlanFeatureDescriptionHoverLabel(label: string): boolean {
  return (
    isPlanCreditsLabel(label) ||
    isChatSummaryLabel(label) ||
    isBasicAnalyticsLabel(label) ||
    label === MEDIA_UNDERSTANDING_LABEL
  );
}

export function getPlanFeatureDescriptionHover(label: string): {
  title: string;
  description: string;
} | null {
  if (isPlanCreditsLabel(label)) {
    return {
      title: CREDITS_HOVER_TITLE,
      description: CREDITS_HOVER_DESCRIPTION,
    };
  }
  if (isChatSummaryLabel(label)) {
    return {
      title: CHAT_SUMMARY_HOVER_TITLE,
      description: CHAT_SUMMARY_HOVER_DESCRIPTION,
    };
  }
  if (isBasicAnalyticsLabel(label)) {
    return {
      title: BASIC_ANALYTICS_HOVER_TITLE,
      description: BASIC_ANALYTICS_HOVER_DESCRIPTION,
    };
  }
  if (label === MEDIA_UNDERSTANDING_LABEL) {
    return {
      title: MEDIA_UNDERSTANDING_LABEL,
      description: MEDIA_UNDERSTANDING_HOVER_DESCRIPTION,
    };
  }
  return null;
}

export const FOLLOW_UPS_LABEL = "Follow-ups";
export const BROADCASTING_LABEL = "Broadcasting";

export const WHATSAPP_ONLY_CHANNEL_DISPLAY_NAMES = ["WhatsApp"] as const;

export const WHATSAPP_FEATURE_BILLING_HOVER_DESCRIPTION =
  "Message billing is handled by Meta — our platform does not charge on top.";

export const BROADCASTING_HOVER_TITLE = "Broadcasting";
export const BROADCASTING_HOVER_DESCRIPTION =
  WHATSAPP_FEATURE_BILLING_HOVER_DESCRIPTION;

export const FOLLOW_UPS_HOVER_TITLE = "Follow-ups";
export const FOLLOW_UPS_HOVER_DESCRIPTION =
  WHATSAPP_FEATURE_BILLING_HOVER_DESCRIPTION;

export function isBroadcastingLabel(label: string): boolean {
  return label === BROADCASTING_LABEL;
}

export function isFollowUpsLabel(label: string): boolean {
  return label === FOLLOW_UPS_LABEL;
}

export function isWhatsAppPlanFeatureLabel(label: string): boolean {
  return isBroadcastingLabel(label) || isFollowUpsLabel(label);
}

export function getWhatsAppPlanFeatureHover(label: string): {
  title: string;
  description: string;
} | null {
  if (isBroadcastingLabel(label)) {
    return {
      title: BROADCASTING_HOVER_TITLE,
      description: BROADCASTING_HOVER_DESCRIPTION,
    };
  }
  if (isFollowUpsLabel(label)) {
    return {
      title: FOLLOW_UPS_HOVER_TITLE,
      description: FOLLOW_UPS_HOVER_DESCRIPTION,
    };
  }
  return null;
}

/** Full feature bullets shown inside pricing cards — fixed row order for side-by-side comparison. */
