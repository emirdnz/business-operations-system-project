import { cache } from "react";
import type { CompanySettings } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function companySettingsId(isDemo: boolean): string {
  return isDemo ? "demo" : "default";
}

export const getCompanySettings = cache(
  async (isDemo = false): Promise<CompanySettings | null> => {
    const id = companySettingsId(isDemo);
    return prisma.companySettings.findUnique({ where: { id } });
  },
);
