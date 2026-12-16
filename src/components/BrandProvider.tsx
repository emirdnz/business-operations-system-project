"use client";

import { createContext, useContext } from "react";

const BrandContext = createContext<string>("");

export function BrandProvider({ companyName, children }: { companyName: string; children: React.ReactNode }) {
  return <BrandContext.Provider value={companyName}>{children}</BrandContext.Provider>;
}

export function useCompanyName(): string {
  return useContext(BrandContext);
}
