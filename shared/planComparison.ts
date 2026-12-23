import { type ComparisonPlanKey } from "./planDefinitions";
import { COMPARISON_PLAN_ORDER } from "./planDetails";
import {
  formatAgentLimit,
  formatChannelLimit,
  CREDITS_COMPARISON_LABEL,
  CHANNELS_COMPARISON_LABEL,
} from "./planLabels";
import {
  type PlanCardFeatureRow,
  PLAN_FEATURE_GROUP_LABELS,
  PLAN_FEATURE_GROUP_ORDER,
  type PlanFeatureRowSpec,
} from "./planFeatureTypes";
import { PLAN_FEATURE_ROW_SPECS } from "./planFeatureSpecs";
export function getAlignedPlanFeatureRows(
  planId: ComparisonPlanKey,
): PlanCardFeatureRow[] {
  if (planId === "enterprise") {
    return PLAN_FEATURE_ROW_SPECS.map((spec) => spec.getEnterpriseCardRow());
  }

  return PLAN_FEATURE_ROW_SPECS.map((spec) => spec.getSelfServeCardRow(planId));
}

export type PlanFeatureGroup = {
  title: string | null;
  rows: PlanCardFeatureRow[];
};

export function getGroupedPlanFeatureRows(
  planId: ComparisonPlanKey,
): PlanFeatureGroup[] {
  return PLAN_FEATURE_GROUP_ORDER.map((groupKey) => ({
    title: PLAN_FEATURE_GROUP_LABELS[groupKey],
    rows: PLAN_FEATURE_ROW_SPECS.filter((spec) => spec.group === groupKey).map(
      (spec) =>
        planId === "enterprise"
          ? spec.getEnterpriseCardRow()
          : spec.getSelfServeCardRow(planId),
    ),
  }));
}

export const ENTERPRISE_COLUMN_LIMIT_LABELS = new Set([
  CHANNELS_COMPARISON_LABEL,
  "AI agents",
  CREDITS_COMPARISON_LABEL,
  "Knowledge base",
  "AI models",
  "Team members",
]);

export function getEnterpriseColumnLimitRowText(
  comparisonLabel: string,
): string {
  switch (comparisonLabel) {
    case CHANNELS_COMPARISON_LABEL:
      return formatChannelLimit("unlimited");
    case "AI agents":
      return formatAgentLimit("unlimited");
    case CREDITS_COMPARISON_LABEL:
      return "Unlimited credits / mo";
    case "Knowledge base":
      return "Unlimited per agent";
    case "AI models":
      return "Unlimited AI models";
    case "Team members":
      return "Unlimited";
    default:
      return "Unlimited";
  }
}

/** Enterprise plan-picker column: limits show what is unlimited; product features keep their labels. */
export function getEnterpriseColumnFeatureGroups(): PlanFeatureGroup[] {
  return PLAN_FEATURE_GROUP_ORDER.map((groupKey) => ({
    title: PLAN_FEATURE_GROUP_LABELS[groupKey],
    rows: PLAN_FEATURE_ROW_SPECS.filter((spec) => spec.group === groupKey).map(
      (spec) =>
        ENTERPRISE_COLUMN_LIMIT_LABELS.has(spec.comparisonLabel)
          ? {
              text: getEnterpriseColumnLimitRowText(spec.comparisonLabel),
              included: true,
            }
          : spec.getEnterpriseCardRow(),
    ),
  }));
}

/** @deprecated Use getAlignedPlanFeatureRows */
export function getPlanCardFeatures(planId: ComparisonPlanKey): string[] {
  return getAlignedPlanFeatureRows(planId)
    .filter((row) => row.included)
    .map((row) => row.text);
}

export type PlanComparisonRow = {
  label: string;
  values: Record<ComparisonPlanKey, string | boolean>;
};

export type PlanComparisonGroup = {
  title: string | null;
  rows: PlanComparisonRow[];
};

export function getEnterpriseComparisonValue(
  spec: PlanFeatureRowSpec,
): string | boolean {
  if (ENTERPRISE_COLUMN_LIMIT_LABELS.has(spec.comparisonLabel)) {
    return getEnterpriseColumnLimitRowText(spec.comparisonLabel);
  }

  const enterpriseRow = spec.getEnterpriseCardRow();
  if (!enterpriseRow.included) {
    return false;
  }

  const sampleValue = spec.getComparisonValue("business");
  if (typeof sampleValue === "boolean") {
    return true;
  }

  return enterpriseRow.text;
}

export function buildPlanComparisonRow(
  spec: PlanFeatureRowSpec,
): PlanComparisonRow {
  return {
    label: spec.comparisonLabel,
    values: Object.fromEntries(
      COMPARISON_PLAN_ORDER.map((planId) => [
        planId,
        planId === "enterprise"
          ? getEnterpriseComparisonValue(spec)
          : spec.getComparisonValue(planId),
      ]),
    ) as Record<ComparisonPlanKey, string | boolean>,
  };
}

export function getPlanComparisonRows(): PlanComparisonRow[] {
  return PLAN_FEATURE_ROW_SPECS.map((spec) => buildPlanComparisonRow(spec));
}

export function getGroupedPlanComparisonRows(): PlanComparisonGroup[] {
  return PLAN_FEATURE_GROUP_ORDER.map((groupKey) => ({
    title: PLAN_FEATURE_GROUP_LABELS[groupKey],
    rows: PLAN_FEATURE_ROW_SPECS.filter((spec) => spec.group === groupKey).map(
      (spec) => buildPlanComparisonRow(spec),
    ),
  }));
}
