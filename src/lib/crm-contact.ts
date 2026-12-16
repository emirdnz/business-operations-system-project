export type CrmContactLike = {
  name: string;
  phone?: string | null;
  landline?: string | null;
  email?: string | null;
  isDefault?: boolean;
};

export type ResolvedPrimaryContact = {
  name: string | null;
  phone: string | null;
  email: string | null;
};

export function resolvePrimaryContact(
  contacts: CrmContactLike[],
  fallback?: {
    contactName?: string | null;
    phone?: string | null;
    email?: string | null;
  },
): ResolvedPrimaryContact {
  const sorted = [...contacts].sort(
    (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)),
  );
  const primary = sorted[0];

  if (primary) {
    return {
      name: primary.name?.trim() || null,
      phone: primary.phone?.trim() || primary.landline?.trim() || null,
      email: primary.email?.trim() || null,
    };
  }

  return {
    name: fallback?.contactName?.trim() || null,
    phone: fallback?.phone?.trim() || null,
    email: fallback?.email?.trim() || null,
  };
}

export function formatCrmField(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed || "Belirtilmedi";
}

export function crmFieldIsEmpty(value: string | null | undefined): boolean {
  return !value?.trim();
}
