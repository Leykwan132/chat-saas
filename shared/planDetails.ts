import {
  type PlanKey,
  type ComparisonPlanKey,
  type EnterprisePlanEntry,
  BASIC_LIMITED_MODELS_LABEL,
  ADVANCED_MODELS_LABEL,
  MODEL_DISPLAY_NAMES,
  PLAN_CATALOG,
} from "./planDefinitions";
export function getPlanModelDisplayNames(planId: PlanKey): string[] {
  const seen = new Set<string>();
  const names: string[] = [];

  for (const modelId of PLAN_CATALOG[planId].models) {
    const name = MODEL_DISPLAY_NAMES[modelId] ?? modelId;
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }

  return names;
}

export function isBasicLimitedModelsLabel(label: string): boolean {
  return label === BASIC_LIMITED_MODELS_LABEL;
}

export function isAdvancedModelsLabel(label: string): boolean {
  return label === ADVANCED_MODELS_LABEL;
}

export function isPlanModelAccessLabel(label: string): boolean {
  return isBasicLimitedModelsLabel(label) || isAdvancedModelsLabel(label);
}

export function getDefaultAnalyticsSection(_plan: PlanKey): "usage" {
  void _plan;
  return "usage";
}

export const PLAN_ORDER: PlanKey[] = ["free", "starter", "growth", "business"];
export const ADVANCED_ANALYTICS_MIN_PLAN: PlanKey = "growth";

export function isPlanAtLeast(planKey: PlanKey, minimumPlan: PlanKey): boolean {
  const planIndex = PLAN_ORDER.indexOf(planKey);
  const minimumIndex = PLAN_ORDER.indexOf(minimumPlan);
  return planIndex >= 0 && minimumIndex >= 0 && planIndex >= minimumIndex;
}

export function isAdvancedAnalyticsPlan(planKey: PlanKey): boolean {
  return isPlanAtLeast(planKey, ADVANCED_ANALYTICS_MIN_PLAN);
}

export const COMPARISON_PLAN_ORDER: ComparisonPlanKey[] = [
  "starter",
  "growth",
  "business",
  "enterprise",
];

export const PLAN_KEY_FEATURE_HEADERS: Record<ComparisonPlanKey, string> = {
  free: "Included in Free:",
  starter: "All features in Free, plus:",
  growth: "All features in Starter, plus:",
  business: "All features in Growth, plus:",
  enterprise: "All features in Business, plus:",
};

export const ENTERPRISE_KEY_FEATURES = [
  "Custom agents & credits",
  "Custom knowledge base",
  "Priority support",
];

export function getPlanKeyFeatures(planId: ComparisonPlanKey): string[] {
  if (planId === "enterprise") {
    return ENTERPRISE_KEY_FEATURES;
  }

  return PLAN_CATALOG[planId].displayFeatures.filter(
    (feature) => !feature.startsWith("Everything in "),
  );
}

export const ENTERPRISE_PLAN: EnterprisePlanEntry = {
  id: "enterprise",
  name: "Enterprise",
  priceMonthlyLabel: "Custom",
  monthlyCreditsLabel: "Custom",
  maxMembersLabel: "Unlimited",
  maxAgentsLabel: "Custom",
  maxChannelsLabel: "All",
  knowledgeBaseLabel: "Custom",
  actionLabel: "Contact sales",
  accentLabel: "Enterprise",
  features: {
    broadcasting: true,
    lead_tagging: true,
    conversation_summaries: true,
    follow_ups: true,
    ai_agent_customization: true,
    agent_usage: true,
    team_analytics: true,
    topic_analytics: true,
  },
  aiModelAccessLabel: "Custom model access",
};

export const ENTERPRISE_PRICING_BANNER = {
  message: "Need more? Contact our sales.",
  actionLabel: "Contact sales",
};

export type BillingInterval = "monthly" | "annual";

export const ANNUAL_DISCOUNT_PERCENT = 20;

export const STRIPE_EXTRA_CREDITS_METADATA_TYPE = "extra_credits";
export const STRIPE_CREDITS_AMOUNT_METADATA_KEY = "creditsAmount";

export {
  EXTRA_CREDITS_PACK_NOTE,
  EXTRA_CREDITS_PACKS,
  EXTRA_CREDITS_PACKS_BY_ID,
  formatExtraCreditsPackPrice,
  getExtraCreditsPack,
  type ExtraCreditsPack,
  type ExtraCreditsPackId,
} from "./extraCreditsCatalog";
