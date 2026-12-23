import { type PlanKey, PLAN_CATALOG } from "./planDefinitions";
export type PlanCardFeatureRow = {
  text: string;
  included: boolean;
};

export type PlanFeatureGroupKey =
  | "channel_support"
  | "ai_agent"
  | "ai_features"
  | "analytics"
  | "team_support";

export const PLAN_FEATURE_GROUP_LABELS: Record<
  PlanFeatureGroupKey,
  string | null
> = {
  channel_support: "Channel support",
  ai_agent: "AI agent",
  ai_features: "AI",
  analytics: "Analytics",
  team_support: "Team support",
};

export const PLAN_FEATURE_GROUP_ORDER: PlanFeatureGroupKey[] = [
  "channel_support",
  "ai_agent",
  "ai_features",
  "analytics",
  "team_support",
];

export type PlanFeatureRowSpec = {
  group: PlanFeatureGroupKey;
  comparisonLabel: string;
  getSelfServeCardRow: (planId: PlanKey) => PlanCardFeatureRow;
  getEnterpriseCardRow: () => PlanCardFeatureRow;
  getComparisonValue: (planId: PlanKey) => string | boolean;
};

export function teamMemberCardRow(planId: PlanKey): PlanCardFeatureRow {
  if (planId === "free") {
    return { text: "Team members", included: false };
  }

  const plan = PLAN_CATALOG[planId];
  return {
    text: `${plan.maxMembers.toLocaleString()} team members`,
    included: true,
  };
}

/** Channel support → AI agent → flagship AI features → analytics → team. */
