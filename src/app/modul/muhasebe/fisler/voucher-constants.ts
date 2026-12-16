export const VOUCHER_TYPES = [
  { value: "MAHSUP", label: "Mahsup", prefix: "MHS" },
  { value: "TAHSILAT", label: "Tahsilat", prefix: "TH" },
  { value: "TEDIYE", label: "Tediye", prefix: "TD" },
  { value: "ACILIS", label: "Açılış", prefix: "AC" },
  { value: "VIRMAN", label: "Virman", prefix: "VR" },
] as const;

export type VoucherType = (typeof VOUCHER_TYPES)[number]["value"];

export const SYSTEM_VOUCHER_TYPES = [
  { value: "DEVIR", label: "Devir", prefix: "DEV" },
  { value: "TAHAKKUK", label: "Tahakkuk", prefix: "TAH" },
] as const;

const ALL_TYPES = [...VOUCHER_TYPES, ...SYSTEM_VOUCHER_TYPES];

export function voucherPrefix(type: string): string {
  return ALL_TYPES.find((t) => t.value === type)?.prefix ?? "MHS";
}

export function voucherLabel(type: string): string {
  return ALL_TYPES.find((t) => t.value === type)?.label ?? type;
}

export type VoucherLineInput = {
  accountCode: string;
  accountName?: string;
  debit: number;
  credit: number;
  description?: string;
};
