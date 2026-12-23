import { query } from "../_generated/server";
import type { PlanKey } from "../planCatalog";

export type ModelAccessLabel = "basic" | "advanced" | "popular" | "latest";
export type ModelProvider = "openrouter" | "ilmu";

export type ModelPricingEntry = {
  label: string;
  creditCost: number;
  enabled: boolean;
  provider: ModelProvider;
  chef: string;
  chefSlug: string;
  requiredPlan: PlanKey;
  labels: ModelAccessLabel[];
  imageUrl?: string;
  inputCostMyrPerMillion?: number;
  outputCostMyrPerMillion?: number;
  isPopular?: boolean;
};

export const MODEL_PRICING: Record<string, ModelPricingEntry> = {
  "ilmu-mini-v3.3": {
    label: "Ilmu Mini V3.3",
    creditCost: 1,
    enabled: true,
    provider: "ilmu",
    chef: "YTL AI Labs",
    chefSlug: "ilmu",
    requiredPlan: "free",
    labels: ["basic", "latest"],
    imageUrl: "https://storage.kilobot.app/ytl_ai_labs-removebg-preview.png",
    inputCostMyrPerMillion: 0.2,
    outputCostMyrPerMillion: 1.2,
  },
  "xiaomi/mimo-v2.6-pro": {
    label: "Xiaomi MiMo V2.6 Pro",
    creditCost: 1,
    enabled: true,
    provider: "openrouter",
    chef: "Xiaomi",
    chefSlug: "xiaomi",
    requiredPlan: "starter",
    labels: ["advanced", "latest"],
  },
  "meta/muse-ember-1.1": {
    label: "Meta Muse Ember 1.1",
    creditCost: 1,
    enabled: true,
    provider: "openrouter",
    chef: "Meta",
    chefSlug: "meta",
    requiredPlan: "free",
    labels: ["advanced", "latest"],
  },
  "deepseek/deepseek-v4.1-flash-1214": {
    label: "DeepSeek V4.1 Flash 1214",
    creditCost: 1,
    enabled: true,
    provider: "openrouter",
    chef: "DeepSeek",
    chefSlug: "deepseek",
    requiredPlan: "starter",
    labels: ["advanced", "popular"],
    isPopular: true,
  },
  "openai/gpt-oss-120b": {
    label: "OpenAI GPT-OSS 120B",
    creditCost: 0.5,
    enabled: true,
    provider: "openrouter",
    chef: "OpenAI",
    chefSlug: "openai",
    requiredPlan: "starter",
    labels: ["advanced", "latest"],
  },
  "openai/gpt-6-luna": {
    label: "OpenAI GPT-6 Luna",
    creditCost: 2,
    enabled: true,
    provider: "openrouter",
    chef: "OpenAI",
    chefSlug: "openai",
    requiredPlan: "starter",
    labels: ["advanced", "latest"],
  },
};

export const DEFAULT_OPENROUTER_MODEL = "deepseek/deepseek-v4.1-flash-1214";

export function getModelPricing(modelId: string): ModelPricingEntry | null {
  const entry = MODEL_PRICING[modelId];
  if (entry === undefined || !entry.enabled) {
    return null;
  }
  return entry;
}

export function isEnabledModel(modelId: string): boolean {
  return getModelPricing(modelId) !== null;
}

export function getModelProvider(modelId: string): ModelProvider {
  const model = getModelPricing(modelId);
  if (model === null) {
    throw new Error("Selected model is not available");
  }
  return model.provider;
}

export function listEnabledModels() {
  return Object.entries(MODEL_PRICING)
    .filter(([, entry]) => entry.enabled)
    .map(([modelId, entry]) => ({
      value: modelId,
      label: entry.label,
      creditCost: entry.creditCost,
      provider: entry.provider,
      chef: entry.chef,
      chefSlug: entry.chefSlug,
      requiredPlan: entry.requiredPlan,
      labels: entry.labels,
      ...(entry.imageUrl === undefined ? {} : { imageUrl: entry.imageUrl }),
      ...(entry.inputCostMyrPerMillion === undefined
        ? {}
        : { inputCostMyrPerMillion: entry.inputCostMyrPerMillion }),
      ...(entry.outputCostMyrPerMillion === undefined
        ? {}
        : { outputCostMyrPerMillion: entry.outputCostMyrPerMillion }),
      isPopular: entry.isPopular ?? false,
    }));
}

import { getBillingPlanFromStripe } from "../billingScope";
import { checkModelAccess } from "../plans";

export const listEnabled = query({
  args: {},
  handler: async (ctx) => {
    const models = listEnabledModels();
    let activePlan: string | undefined = undefined;

    try {
      const stripeInfo = await getBillingPlanFromStripe(ctx);
      activePlan = stripeInfo.plan;
    } catch {
      // Ignore auth/db errors for anonymous access or fallback
    }

    return models.map((model) => ({
      ...model,
      accessible:
        activePlan === undefined
          ? true
          : checkModelAccess(activePlan, model.value),
    }));
  },
});
