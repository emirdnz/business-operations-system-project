import "server-only";

import { prisma } from "@/lib/prisma";
import {
  DEFAULT_COST_PARAMS,
  toCostParams,
  type CostCalculationParams,
} from "@/lib/cost-settings-shared";

export type { CostCalculationParams } from "@/lib/cost-settings-shared";
export {
  DEFAULT_COST_PARAMS,
  DEFAULT_TAX_RATE_OPTIONS,
  COST_ENGINE_FORMULAS,
  toCostParams,
  vadeMarkupMultiplier,
  suggestedMinUnitPrice,
} from "@/lib/cost-settings-shared";

export async function getCostCalculationSettings(): Promise<CostCalculationParams> {
  if (!prisma.costCalculationSettings) {
    return DEFAULT_COST_PARAMS;
  }
  const row = await prisma.costCalculationSettings.findUnique({ where: { id: "default" } });
  if (!row) return DEFAULT_COST_PARAMS;
  return toCostParams(row);
}
