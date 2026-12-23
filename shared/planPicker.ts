import {
  type PlanKey,
  type ComparisonPlanKey,
  type PlanCatalogEntry,
  PLAN_CATALOG,
} from "./planDefinitions";
import {
  PLAN_ORDER,
  PLAN_KEY_FEATURE_HEADERS,
  getPlanKeyFeatures,
  ENTERPRISE_PLAN,
  ANNUAL_DISCOUNT_PERCENT,
} from "./planDetails";
import { type PlanCardFeatureRow } from "./planFeatureTypes";
import {
  getAlignedPlanFeatureRows,
  type PlanFeatureGroup,
  getGroupedPlanFeatureRows,
} from "./planComparison";
export function getComparisonPlanName(planId: ComparisonPlanKey): string {
  return planId === "enterprise"
    ? ENTERPRISE_PLAN.name
    : PLAN_CATALOG[planId].name;
}

export function getAnnualMonthlyEquivalent(
  priceMonthlyRm: number,
  priceAnnualRm?: number,
): number {
  if (priceAnnualRm !== undefined) {
    return Math.round(priceAnnualRm / 12);
  }
  return Math.round(priceMonthlyRm * (1 - ANNUAL_DISCOUNT_PERCENT / 100));
}

export function formatPlanPriceRm(priceMonthlyRm: number): string {
  return `RM ${priceMonthlyRm.toLocaleString()}`;
}

export function formatPlanPriceAmount(priceMonthlyRm: number): string {
  return priceMonthlyRm.toLocaleString();
}

export function formatPlanPriceLabel(entry: PlanCatalogEntry): string {
  return entry.period === "forever"
    ? "RM 0/mo"
    : `RM ${entry.priceMonthlyRm.toLocaleString()}/mo`;
}

export function comparePlans(
  currentPlanId: PlanKey,
  targetPlanId: PlanKey,
): "same" | "upgrade" | "downgrade" {
  const currentIndex = PLAN_ORDER.indexOf(currentPlanId);
  const targetIndex = PLAN_ORDER.indexOf(targetPlanId);
  if (currentIndex === targetIndex) return "same";
  return targetIndex > currentIndex ? "upgrade" : "downgrade";
}

/** Account plan picker: Upgrade / Downgrade / Current plan, or catalog label when no current plan. */
export function getPlanChangeActionLabel(
  currentPlanId: PlanKey | null | undefined,
  targetPlanId: PlanKey,
  fallbackLabel: string,
): string {
  if (!currentPlanId) return fallbackLabel;
  if (currentPlanId === targetPlanId) return "Current plan";
  const direction = comparePlans(currentPlanId, targetPlanId);
  if (direction === "upgrade") return "Upgrade";
  return "Downgrade";
}

export type PlanPickerCardBase = {
  name: string;
  monthlyPriceRm: number;
  annualPriceRm: number;
  yearlyPriceRm?: number;
  period: PlanCatalogEntry["period"] | "mo";
  credits: string;
  featureSectionHeader: string;
  keyFeatures: string[];
  featureRows: PlanCardFeatureRow[];
  featureGroups: PlanFeatureGroup[];
  actionLabel: string;
  popular: boolean;
};

export type SelfServePlanPickerCard = PlanPickerCardBase & {
  id: PlanKey;
  isEnterprise?: false;
};

export type EnterprisePlanPickerCard = PlanPickerCardBase & {
  id: "enterprise";
  isEnterprise: true;
  customPriceLabel: string;
};

export type PlanPickerCard = SelfServePlanPickerCard | EnterprisePlanPickerCard;

/** @deprecated Use PlanPickerCard */
export type OnboardingPlanCard = PlanPickerCard;

export function buildSelfServePlanCard(id: PlanKey): SelfServePlanPickerCard {
  const plan = PLAN_CATALOG[id];
  const isFree = id === "free";
  const monthlyRm = isFree ? 0 : plan.priceMonthlyRm;
  const annualRm = isFree
    ? 0
    : getAnnualMonthlyEquivalent(plan.priceMonthlyRm, plan.priceAnnualRm);

  return {
    id,
    name: plan.name,
    monthlyPriceRm: monthlyRm,
    annualPriceRm: annualRm,
    yearlyPriceRm: plan.priceAnnualRm,
    period: isFree ? plan.period : "mo",
    credits: plan.monthlyCredits.toLocaleString(),
    featureSectionHeader: PLAN_KEY_FEATURE_HEADERS[id],
    keyFeatures: getPlanKeyFeatures(id),
    featureRows: getAlignedPlanFeatureRows(id),
    featureGroups: getGroupedPlanFeatureRows(id),
    actionLabel: plan.actionLabel,
    popular: plan.popular ?? false,
  };
}

export function buildEnterprisePlanCard(): EnterprisePlanPickerCard {
  return {
    id: "enterprise",
    name: ENTERPRISE_PLAN.name,
    monthlyPriceRm: 0,
    annualPriceRm: 0,
    period: "mo",
    credits: ENTERPRISE_PLAN.monthlyCreditsLabel,
    featureSectionHeader: PLAN_KEY_FEATURE_HEADERS.enterprise,
    keyFeatures: getPlanKeyFeatures("enterprise"),
    featureRows: getAlignedPlanFeatureRows("enterprise"),
    featureGroups: getGroupedPlanFeatureRows("enterprise"),
    actionLabel: ENTERPRISE_PLAN.actionLabel,
    popular: false,
    isEnterprise: true,
    customPriceLabel: ENTERPRISE_PLAN.priceMonthlyLabel,
  };
}

export function getPlanPickerCards(options?: {
  includeEnterprise?: boolean;
}): PlanPickerCard[] {
  const cards: PlanPickerCard[] = PLAN_ORDER.filter((id) => id !== "free").map(
    (id) => buildSelfServePlanCard(id),
  );
  if (options?.includeEnterprise) {
    cards.push(buildEnterprisePlanCard());
  }
  return cards;
}

export function getOnboardingPlanCards(): PlanPickerCard[] {
  return getPlanPickerCards();
}
