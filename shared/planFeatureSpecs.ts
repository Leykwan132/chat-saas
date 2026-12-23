import { ALL_CHANNELS_LABEL, PLAN_CATALOG } from "./planDefinitions";
import { ENTERPRISE_PLAN } from "./planDetails";
import {
  formatAgentLimit,
  formatChannelLimit,
  getAiModelAccessLabel,
  formatKnowledgeBaseLimit,
  formatKnowledgeBasePerAgentLimit,
  AI_LEAD_TEMPERATURE_LABEL,
  CHAT_SUMMARY_LABEL,
  BASIC_ANALYTICS_LABEL,
  AI_WORKFLOWS_LABEL,
  MEDIA_UNDERSTANDING_LABEL,
  TEAM_ANALYTICS_LABEL,
  TOPIC_ANALYTICS_LABEL,
  CREDITS_COMPARISON_LABEL,
  CHANNELS_COMPARISON_LABEL,
  FOLLOW_UPS_LABEL,
  BROADCASTING_LABEL,
} from "./planLabels";
import { type PlanFeatureRowSpec, teamMemberCardRow } from "./planFeatureTypes";
export const PLAN_FEATURE_ROW_SPECS: PlanFeatureRowSpec[] = [
  {
    group: "channel_support",
    comparisonLabel: CHANNELS_COMPARISON_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: formatChannelLimit(PLAN_CATALOG[planId].maxChannels),
      included: true,
    }),
    getEnterpriseCardRow: () => ({
      text: ALL_CHANNELS_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) => {
      const { maxChannels } = PLAN_CATALOG[planId];
      return maxChannels === "unlimited" ? "All" : "Limited";
    },
  },
  {
    group: "channel_support",
    comparisonLabel: BROADCASTING_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: BROADCASTING_LABEL,
      included: PLAN_CATALOG[planId].features.broadcasting,
    }),
    getEnterpriseCardRow: () => ({
      text: BROADCASTING_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) => PLAN_CATALOG[planId].features.broadcasting,
  },
  {
    group: "channel_support",
    comparisonLabel: FOLLOW_UPS_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: FOLLOW_UPS_LABEL,
      included: PLAN_CATALOG[planId].features.follow_ups,
    }),
    getEnterpriseCardRow: () => ({
      text: FOLLOW_UPS_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) => PLAN_CATALOG[planId].features.follow_ups,
  },
  {
    group: "ai_agent",
    comparisonLabel: "AI agents",
    getSelfServeCardRow: (planId) => ({
      text: formatAgentLimit(PLAN_CATALOG[planId].maxAgents),
      included: true,
    }),
    getEnterpriseCardRow: () => ({
      text: `${ENTERPRISE_PLAN.maxAgentsLabel} AI agents`,
      included: true,
    }),
    getComparisonValue: (planId) => {
      const { maxAgents } = PLAN_CATALOG[planId];
      return maxAgents === "unlimited"
        ? "Unlimited"
        : maxAgents.toLocaleString();
    },
  },
  {
    group: "ai_agent",
    comparisonLabel: CREDITS_COMPARISON_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: `${PLAN_CATALOG[planId].monthlyCredits.toLocaleString()} credits / mo`,
      included: true,
    }),
    getEnterpriseCardRow: () => ({
      text: `${ENTERPRISE_PLAN.monthlyCreditsLabel} credits / mo`,
      included: true,
    }),
    getComparisonValue: (planId) =>
      PLAN_CATALOG[planId].monthlyCredits.toLocaleString(),
  },
  {
    group: "ai_agent",
    comparisonLabel: "Knowledge base",
    getSelfServeCardRow: (planId) => ({
      text: formatKnowledgeBasePerAgentLimit(
        PLAN_CATALOG[planId].knowledgeBaseBytesPerAgent,
      ),
      included: true,
    }),
    getEnterpriseCardRow: () => ({
      text: `${ENTERPRISE_PLAN.knowledgeBaseLabel} per agent`,
      included: true,
    }),
    getComparisonValue: (planId) =>
      formatKnowledgeBaseLimit(PLAN_CATALOG[planId].knowledgeBaseBytesPerAgent),
  },
  {
    group: "ai_agent",
    comparisonLabel: "AI models",
    getSelfServeCardRow: (planId) => ({
      text: getAiModelAccessLabel(planId),
      included: true,
    }),
    getEnterpriseCardRow: () => ({
      text: ENTERPRISE_PLAN.aiModelAccessLabel,
      included: true,
    }),
    getComparisonValue: (planId) => getAiModelAccessLabel(planId),
  },
  {
    group: "ai_agent",
    comparisonLabel: AI_WORKFLOWS_LABEL,
    getSelfServeCardRow: () => ({
      text: AI_WORKFLOWS_LABEL,
      included: true,
    }),
    getEnterpriseCardRow: () => ({
      text: AI_WORKFLOWS_LABEL,
      included: true,
    }),
    getComparisonValue: () => true,
  },
  {
    group: "ai_features",
    comparisonLabel: MEDIA_UNDERSTANDING_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: MEDIA_UNDERSTANDING_LABEL,
      included: PLAN_CATALOG[planId].features.ai_handle_audio_image,
    }),
    getEnterpriseCardRow: () => ({
      text: MEDIA_UNDERSTANDING_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) =>
      PLAN_CATALOG[planId].features.ai_handle_audio_image,
  },
  {
    group: "ai_features",
    comparisonLabel: CHAT_SUMMARY_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: CHAT_SUMMARY_LABEL,
      included: PLAN_CATALOG[planId].features.conversation_summaries,
    }),
    getEnterpriseCardRow: () => ({
      text: CHAT_SUMMARY_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) =>
      PLAN_CATALOG[planId].features.conversation_summaries,
  },
  {
    group: "analytics",
    comparisonLabel: BASIC_ANALYTICS_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: BASIC_ANALYTICS_LABEL,
      included: PLAN_CATALOG[planId].features.agent_usage,
    }),
    getEnterpriseCardRow: () => ({
      text: BASIC_ANALYTICS_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) => PLAN_CATALOG[planId].features.agent_usage,
  },
  {
    group: "analytics",
    comparisonLabel: TEAM_ANALYTICS_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: TEAM_ANALYTICS_LABEL,
      included: PLAN_CATALOG[planId].features.team_analytics,
    }),
    getEnterpriseCardRow: () => ({
      text: TEAM_ANALYTICS_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) =>
      PLAN_CATALOG[planId].features.team_analytics,
  },
  {
    group: "analytics",
    comparisonLabel: AI_LEAD_TEMPERATURE_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: AI_LEAD_TEMPERATURE_LABEL,
      included: PLAN_CATALOG[planId].features.lead_tagging,
    }),
    getEnterpriseCardRow: () => ({
      text: AI_LEAD_TEMPERATURE_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) => PLAN_CATALOG[planId].features.lead_tagging,
  },
  {
    group: "analytics",
    comparisonLabel: TOPIC_ANALYTICS_LABEL,
    getSelfServeCardRow: (planId) => ({
      text: TOPIC_ANALYTICS_LABEL,
      included: PLAN_CATALOG[planId].features.topic_analytics,
    }),
    getEnterpriseCardRow: () => ({
      text: TOPIC_ANALYTICS_LABEL,
      included: true,
    }),
    getComparisonValue: (planId) =>
      PLAN_CATALOG[planId].features.topic_analytics,
  },
  {
    group: "team_support",
    comparisonLabel: "Team members",
    getSelfServeCardRow: teamMemberCardRow,
    getEnterpriseCardRow: () => ({
      text: `${ENTERPRISE_PLAN.maxMembersLabel} team members`,
      included: true,
    }),
    getComparisonValue: (planId) =>
      planId === "free"
        ? false
        : PLAN_CATALOG[planId].maxMembers.toLocaleString(),
  },
];
