export interface CompanyTypeOption {
  value: string;
  label: string;
  short: string;
}

export interface CompanyTypeGroup {
  label: string;
  options: CompanyTypeOption[];
}

export const COMPANY_TYPE_GROUPS: CompanyTypeGroup[] = [
  {
    label: "Türkiye",
    options: [
      { value: "SAHIS", label: "Şahıs şirketi", short: "Şahıs" },
      { value: "LIMITED", label: "Limited (Ltd. Şti.)", short: "Ltd. Şti." },
      { value: "ANONIM", label: "Anonim (A.Ş.)", short: "A.Ş." },
      { value: "KOLLEKTIF", label: "Kollektif", short: "Kollektif" },
      { value: "KOMANDIT", label: "Komandit", short: "Komandit" },
      { value: "KOOPERATIF", label: "Kooperatif", short: "Koop." },
    ],
  },
  {
    label: "Yurt dışı",
    options: [
      { value: "LLC", label: "LLC", short: "LLC" },
      { value: "INC", label: "Inc.", short: "Inc." },
      { value: "CORP", label: "Corp.", short: "Corp." },
      { value: "LTD", label: "Ltd.", short: "Ltd." },
      { value: "GMBH", label: "GmbH", short: "GmbH" },
    ],
  },
];

export const COMPANY_TYPE_OTHER: CompanyTypeOption = { value: "DIGER", label: "Diğer", short: "Diğer" };

const ALL_OPTIONS: CompanyTypeOption[] = [
  ...COMPANY_TYPE_GROUPS.flatMap((g) => g.options),
  COMPANY_TYPE_OTHER,
];

export const COMPANY_TYPE_VALUES = ALL_OPTIONS.map((o) => o.value) as [string, ...string[]];

export function companyTypeOption(value: string | null | undefined): CompanyTypeOption | null {
  if (!value) return null;
  return ALL_OPTIONS.find((o) => o.value === value) ?? null;
}

export function companyTypeLabel(value: string | null | undefined): string | null {
  return companyTypeOption(value)?.label ?? null;
}

export function companyTypeShort(value: string | null | undefined): string | null {
  return companyTypeOption(value)?.short ?? null;
}
