import { createDraftStore } from "@/lib/form-drafts";
import { bankAccountRowIsEmpty, emptyBankAccount, normalizeBankRow, type CariBankAccountRow } from "@/lib/cari-bank-accounts";

export type CrmKind = "musteri" | "tedarikci";

export type CrmDraftContact = {
  name: string;
  title: string;
  phone: string;
  landline: string;
  extension: string;
  email: string;
};

export type CrmDraft = {
  id: string;
  savedAt: string;
  createdAt?: string;
  companyName: string;
  values: Record<string, unknown>;
  contacts: CrmDraftContact[];
  bankAccounts?: Partial<CariBankAccountRow>[];
  activeTab: number;
};

export type CrmDraftBody = Omit<CrmDraft, "id" | "savedAt" | "createdAt">;

const isUsable = (d: CrmDraft) => !!d.values && typeof d.values === "object" && Array.isArray(d.contacts);

const norm = (v: unknown) => (v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v)) ? null : v);

export function isCrmFormPristine(
  values: Record<string, unknown>,
  defaults: Record<string, unknown>,
  contacts: CrmDraftContact[],
  bankAccounts: CariBankAccountRow[],
) {
  const contactsEmpty = contacts.every((c) => Object.values(c).every((v) => String(v ?? "").trim() === ""));
  const banksEmpty = bankAccounts.every(bankAccountRowIsEmpty);
  return contactsEmpty && banksEmpty && Object.keys(defaults).every((k) => norm(values[k]) === norm(defaults[k]));
}

export function draftBankAccounts(d: CrmDraft): CariBankAccountRow[] {
  if (Array.isArray(d.bankAccounts) && d.bankAccounts.length > 0) return d.bankAccounts.map(normalizeBankRow);
  const bankName = String(d.values.bankName ?? "");
  const iban = String(d.values.iban ?? "");
  return bankName || iban ? [normalizeBankRow({ bankName, iban })] : [emptyBankAccount()];
}

export const CRM_DRAFTS = {
  musteri: {
    store: createDraftStore<CrmDraft>({ key: "erp:musteri-taslaklari:v1", event: "erp:musteri-taslak", isUsable }),
    param: "musteriTaslak",
    discard: {
      title: "Yarım müşteri silinsin mi?",
      message: "Bu yarım müşteri kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
      confirmLabel: "Yarım müşteriyi sil",
    },
  },
  tedarikci: {
    store: createDraftStore<CrmDraft>({ key: "erp:tedarikci-taslaklari:v1", event: "erp:tedarikci-taslak", isUsable }),
    param: "tedarikciTaslak",
    discard: {
      title: "Yarım tedarikçi silinsin mi?",
      message: "Bu yarım tedarikçi kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
      confirmLabel: "Yarım tedarikçiyi sil",
    },
  },
} as const;
