import { createDraftStore } from "@/lib/form-drafts";

export type FormDraft = {
  id: string;
  savedAt: string;
  createdAt?: string;
  title: string;
  values: Record<string, unknown>;
};

export type FormDraftBody = Omit<FormDraft, "id" | "savedAt" | "createdAt">;

const isUsable = (d: FormDraft) => !!d.values && typeof d.values === "object";

function kind(
  key: string,
  param: string,
  emptyTitle: string,
  discard: { title: string; message: string; confirmLabel: string },
  openPath?: string,
) {
  return {
    store: createDraftStore<FormDraft>({ key: `erp:${key}-taslaklari:v1`, event: `erp:${key}-taslak`, isUsable }),
    param,
    openPath,
    emptyTitle,
    discard,
  };
}

export const FORM_DRAFTS = {
  siparis: kind("siparis", "siparisTaslak", "Cari seçilmedi", {
    title: "Yarım sipariş silinsin mi?",
    message: "Bu yarım sipariş kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
    confirmLabel: "Yarım siparişi sil",
  }),
  fatura: kind(
    "fatura",
    "faturaTaslak",
    "Cari seçilmedi",
    {
      title: "Yarım fatura silinsin mi?",
      message: "Bu yarım fatura kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
      confirmLabel: "Yarım faturayı sil",
    },
    "/modul/fatura/yeni",
  ),
  satinAlma: kind("satin-alma", "talepTaslak", "Malzeme yazılmadı", {
    title: "Yarım talep silinsin mi?",
    message: "Bu yarım talep kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
    confirmLabel: "Yarım talebi sil",
  }),
  stok: kind("stok", "malzemeTaslak", "Malzeme adı yazılmadı", {
    title: "Yarım malzeme silinsin mi?",
    message: "Bu yarım malzeme kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
    confirmLabel: "Yarım malzemeyi sil",
  }),
  isEmri: kind("is-emri", "isEmriTaslak", "Sipariş seçilmedi", {
    title: "Yarım iş emri silinsin mi?",
    message: "Bu yarım iş emri kaydındaki bütün bilgiler silinir ve listeden kalkar. Bu işlem geri alınamaz.",
    confirmLabel: "Yarım iş emrini sil",
  }),
} as const;

export type FormDraftKind = keyof typeof FORM_DRAFTS;

export function draftBody(title: string, values: Record<string, unknown>, empty: Record<string, unknown>): FormDraftBody | null {
  return JSON.stringify(values) === JSON.stringify(empty) ? null : { title, values };
}
