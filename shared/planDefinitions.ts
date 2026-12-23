export type PlanKey = "free" | "starter" | "growth" | "business";
export type ComparisonPlanKey = PlanKey | "enterprise";

export type PlanFeatureFlags = {
  broadcasting: boolean;
  lead_tagging: boolean;
  conversation_summaries: boolean;
  follow_ups: boolean;
  thread_summary: boolean;
  sync_lead_labeling: boolean;
  auto_reply: boolean;
  ai_handle_audio_image: boolean;
  custom_agents: boolean;
  agent_usage: boolean;
  team_analytics: boolean;
  topic_analytics: boolean;
  website_research: boolean;
};

export type PlanCatalogEntry = {
  name: string;
  priceMonthlyRm: number;
  priceAnnualRm?: number;
  period: "forever" | "mo";
  monthlyCredits: number;
  maxMembers: number;
  maxAgents: number | "unlimited";
  maxChannels: number | "unlimited";
  knowledgeBaseBytesPerAgent: number;
  /** Shown in onboarding cards and other plan pickers — edit here to update UI copy. */
  displayFeatures: string[];
  actionLabel: string;
  popular?: boolean;
  models: string[];
  platforms: string[];
  features: PlanFeatureFlags;
};

export type EnterprisePlanEntry = {
  id: "enterprise";
  name: string;
  priceMonthlyLabel: string;
  monthlyCreditsLabel: string;
  maxMembersLabel: string;
  maxAgentsLabel: string;
  maxChannelsLabel: string;
  knowledgeBaseLabel: string;
  actionLabel: string;
  accentLabel: string;
  features: Record<
    | "broadcasting"
    | "lead_tagging"
    | "conversation_summaries"
    | "follow_ups"
    | "ai_agent_customization"
    | "agent_usage"
    | "team_analytics"
    | "topic_analytics",
    boolean
  >;
  aiModelAccessLabel: string;
};

export const KB = 1024;
export const MB = 1024 * KB;

export const BASIC_LIMITED_MODELS_LABEL = "Basic models";
export const ADVANCED_MODELS_LABEL = "Advanced models";
export const LIMITED_CHANNELS_LABEL = "Limited channels";
export const ALL_CHANNELS_LABEL = "All channels";

export const ADVANCED_PLAN_MODELS = [
  "ilmu-mini-v3.3",
  "deepseek/deepseek-v4.1-flash-1214",
  "openai/gpt-oss-120b",
  "openai/gpt-6-luna",
  "xiaomi/mimo-v2.6-pro",
  "meta/muse-ember-1.1",
] as const;

export const MODEL_DISPLAY_NAMES: Record<string, string> = {
  "ilmu-mini-v3.3": "Ilmu Mini V3.3",
  "deepseek/deepseek-v4.1-flash-1214": "DeepSeek V4.1 Flash 1214",
  "openai/gpt-oss-120b": "OpenAI GPT-OSS 120B",
  "openai/gpt-6-luna": "OpenAI GPT-6 Luna",
  "xiaomi/mimo-v2.6-pro": "Xiaomi MiMo V2.6 Pro",
  "meta/muse-ember-1.1": "Meta Muse Ember 1.1",
};

export const PLAN_CATALOG: Record<PlanKey, PlanCatalogEntry> = {
  free: {
    name: "Free",
    priceMonthlyRm: 0,
    period: "forever",
    monthlyCredits: 300,
    maxMembers: 1,
    maxAgents: 1,
    maxChannels: 1,
    knowledgeBaseBytesPerAgent: 400 * KB,
    displayFeatures: [
      "1 AI Agent",
      "300 credits / mo",
      LIMITED_CHANNELS_LABEL,
      "400KB per agent",
      BASIC_LIMITED_MODELS_LABEL,
      "Follow-ups",
      "Broadcast",
      "AI Workflows",
      "Basic Analytics",
    ],
    actionLabel: "Start for Free",
    models: ["ilmu-mini-v3.3", "meta/muse-ember-1.1"],
    platforms: ["whatsapp", "instagram", "messenger", "web"],
    features: {
      broadcasting: true,
      lead_tagging: false,
      conversation_summaries: false,
      follow_ups: true,
      thread_summary: false,
      sync_lead_labeling: false,
      auto_reply: true,
      ai_handle_audio_image: false,
      custom_agents: false,
      agent_usage: true,
      team_analytics: false,
      topic_analytics: false,
      website_research: false,
    },
  },
  starter: {
    name: "Starter",
    priceMonthlyRm: 79,
    priceAnnualRm: 760,
    period: "mo",
    monthlyCredits: 2000,
    maxMembers: 5,
    maxAgents: 2,
    maxChannels: "unlimited",
    knowledgeBaseBytesPerAgent: 5 * MB,
    displayFeatures: [
      "Everything in Free, plus:",
      "2 AI Agents",
      "2,000 credits / mo",
      ALL_CHANNELS_LABEL,
      "5MB per agent",
      ADVANCED_MODELS_LABEL,
      "Team analytics",
      "5 team members",
    ],
    actionLabel: "Get Starter",
    models: [...ADVANCED_PLAN_MODELS],
    platforms: ["whatsapp", "instagram", "messenger", "web"],
    features: {
      broadcasting: true,
      lead_tagging: true,
      conversation_summaries: true,
      follow_ups: true,
      thread_summary: true,
      sync_lead_labeling: true,
      auto_reply: true,
      ai_handle_audio_image: false,
      custom_agents: true,
      agent_usage: true,
      team_analytics: true,
      topic_analytics: false,
      website_research: true,
    },
  },
  growth: {
    name: "Growth",
    priceMonthlyRm: 299,
    priceAnnualRm: 2870,
    period: "mo",
    monthlyCredits: 8000,
    maxMembers: 10,
    maxAgents: 5,
    maxChannels: "unlimited",
    knowledgeBaseBytesPerAgent: 20 * MB,
    displayFeatures: [
      "Everything in Starter, plus:",
      "5 AI Agents",
      "8,000 credits / mo",
      "20MB per agent",
      "Visual & Voice Intelligence",
      "AI Lead Temperature",
      "Advanced Analytics",
      "10 team members",
    ],
    actionLabel: "Get Growth",
    popular: true,
    models: [...ADVANCED_PLAN_MODELS],
    platforms: ["whatsapp", "instagram", "messenger", "web"],
    features: {
      broadcasting: true,
      lead_tagging: true,
      conversation_summaries: true,
      follow_ups: true,
      thread_summary: true,
      sync_lead_labeling: true,
      auto_reply: true,
      ai_handle_audio_image: true,
      custom_agents: true,
      agent_usage: true,
      team_analytics: true,
      topic_analytics: true,
      website_research: true,
    },
  },
  business: {
    name: "Business",
    priceMonthlyRm: 499,
    priceAnnualRm: 5390,
    period: "mo",
    monthlyCredits: 20000,
    maxMembers: 25,
    maxAgents: 10,
    maxChannels: "unlimited",
    knowledgeBaseBytesPerAgent: 40 * MB,
    displayFeatures: [
      "Everything in Growth, plus:",
      "10 AI Agents",
      "20,000 credits / mo",
      "40MB per agent",
      "25 team members",
    ],
    actionLabel: "Get Business",
    models: [...ADVANCED_PLAN_MODELS],
    platforms: ["whatsapp", "instagram", "messenger", "web"],
    features: {
      broadcasting: true,
      lead_tagging: true,
      conversation_summaries: true,
      follow_ups: true,
      thread_summary: true,
      sync_lead_labeling: true,
      auto_reply: true,
      ai_handle_audio_image: true,
      custom_agents: true,
      agent_usage: true,
      team_analytics: true,
      topic_analytics: true,
      website_research: true,
    },
  },
};
