export type DealContactInput = {
  customerContactId?: string | null;
  freeTextName?: string | null;
  isPrimary: boolean;
};

export type DealContactRecord = {
  isPrimary: boolean;
  freeTextName: string | null;
  customerContact: { name: string; title: string | null } | null;
};

export function parseDealContactsJson(raw: FormDataEntryValue | null): unknown[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toDealContactCreateData(
  inputs: DealContactInput[],
): { customerContactId: string | null; freeTextName: string | null; isPrimary: boolean }[] {
  return inputs.map((c) => ({
    customerContactId: c.customerContactId || null,
    freeTextName: c.freeTextName || null,
    isPrimary: !!c.isPrimary,
  }));
}

export function dealContactDisplayName(c: DealContactRecord): string {
  if (c.customerContact) {
    return c.customerContact.title
      ? `${c.customerContact.name} (${c.customerContact.title})`
      : c.customerContact.name;
  }
  return c.freeTextName ?? "";
}

export type DealContactView = { name: string; title: string | null; isPrimary: boolean };

export function listDealContacts(contacts: DealContactRecord[]): DealContactView[] {
  return contacts
    .map((c) => ({
      name: c.customerContact?.name ?? c.freeTextName ?? "",
      title: c.customerContact?.title ?? null,
      isPrimary: c.isPrimary,
    }))
    .filter((c) => c.name.length > 0)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
}

export function summarizeDealContacts(
  contacts: DealContactRecord[],
): { primary: string | null; additional: string[] } {
  const primaryContact = contacts.find((c) => c.isPrimary);
  const additional = contacts
    .filter((c) => !c.isPrimary)
    .map(dealContactDisplayName)
    .filter((name) => name.length > 0);
  const primaryName = primaryContact ? dealContactDisplayName(primaryContact) : "";
  return {
    primary: primaryName.length > 0 ? primaryName : null,
    additional,
  };
}
