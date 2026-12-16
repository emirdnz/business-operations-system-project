import type { NetWeightCalcState } from "@/lib/net-weight";

export type Row = {
  lineNo?: number;
  description: string;
  productCode?: string;
  partyProductCode?: string;
  materialId?: string;
  quantity: number;
  materialType: string;
  processingTime: number;
  partLength: number;
  cuttingAllowanceMm: number;
  materialChart: number;
  materialKgPrice: number;
  scrapKgPrice: number;
  netMachinedWeightGr: number;
  platingCost: number;
  technicalDrawing: string | null;
  unitPrice: number;
  netWeightCalc?: NetWeightCalcState;
};
