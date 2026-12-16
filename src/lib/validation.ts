import { z } from "zod";
import { FIELD_LIMITS, CONTACTS_JSON_LIMIT, MAX_BANK_ACCOUNTS, BANK_ACCOUNTS_JSON_LIMIT } from "./field-limits";
import { COMPANY_TYPE_VALUES } from "./company-type";
import { BANK_CURRENCY_CODES } from "./cari-bank-accounts";
import { bankNameUpper, bankCodeUpper } from "./bank-text";
import { CURRENCY_CODES } from "./constants";
import { validatePhone, normalizePhone } from "./phone";

export function formatZodError(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(" · ");
}

export function parseForm<T extends z.ZodType>(
  schema: T,
  data: unknown,
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const r = schema.safeParse(data);
  if (!r.success) return { ok: false, error: formatZodError(r.error) };
  return { ok: true, data: r.data };
}

export const optStr = (max: number = FIELD_LIMITS.SHORT) =>
  z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined))
    .refine((s) => !s || s.length <= max, `En fazla ${max} karakter olmalı.`);

function tarihNesnesi(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (d.toISOString().slice(0, 10) !== s) return null;
  return d;
}

const TARIH_GECERSIZ = "Geçerli bir tarih giriniz.";
const TARIH_ARALIK = "Tarih 1900–2100 aralığında olmalıdır.";

function tarihDenetle(s: string, ctx: z.RefinementCtx) {
  const d = tarihNesnesi(s);
  if (!d) {
    ctx.addIssue({ code: "custom", message: TARIH_GECERSIZ });
    return;
  }
  const yil = d.getUTCFullYear();
  if (yil < 1900 || yil > 2100) {
    ctx.addIssue({ code: "custom", message: TARIH_ARALIK });
  }
}

export const dateOpt = () =>
  z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined))
    .superRefine((s, ctx) => {
      if (s) tarihDenetle(s, ctx);
    });

export const dateReq = (msg = "Tarih zorunludur.") =>
  z
    .string()
    .min(1, msg)
    .transform((s) => s.trim())
    .superRefine(tarihDenetle);

export const reqStr = (msg: string, min = 1, max: number = FIELD_LIMITS.SHORT) =>
  z
    .string()
    .min(min, msg)
    .max(max, `En fazla ${max} karakter olmalı.`)
    .transform((s) => s.trim());

export const posNum = (max: number, msg?: string) =>
  z.coerce.number().positive(msg).max(max, "Değer çok büyük.");

export const nonNegNum = (max: number) =>
  z.coerce.number().min(0).max(max, "Değer çok büyük.");

const emailOpt = z
  .string()
  .nullish()
  .transform((s) => s?.trim() || undefined)
  .refine(
    (s) => !s || (s.length <= FIELD_LIMITS.EMAIL && z.string().email().safeParse(s).success),
    "Geçerli e-posta girin (örn. ornek@gmail.com).",
  );

const cariPhoneOpt = z
  .string()
  .nullish()
  .transform((s) => s?.trim() || undefined)
  .superRefine((s, ctx) => {
    const err = validatePhone(s);
    if (err) ctx.addIssue({ code: "custom", message: err });
  })
  .transform((s) => normalizePhone(s));

const contactsJsonOpt = optStr(CONTACTS_JSON_LIMIT)
  .superRefine((s, ctx) => {
    if (!s) return;
    let arr: unknown;
    try { arr = JSON.parse(s); } catch { return; }
    if (!Array.isArray(arr)) return;
    arr.forEach((c, i) => {
      for (const [key, label] of [["phone", "Cep"], ["landline", "Sabit"]] as const) {
        const err = validatePhone(c?.[key]);
        if (err) ctx.addIssue({ code: "custom", message: `Yetkili ${i + 1} ${label} telefonu: ${err}` });
      }
    });
  })
  .transform((s) => {
    if (!s) return s;
    try {
      const arr = JSON.parse(s);
      if (!Array.isArray(arr)) return s;
      return JSON.stringify(
        arr.map((c) => (c && typeof c === "object"
          ? { ...c, phone: normalizePhone(c.phone) ?? "", landline: normalizePhone(c.landline) ?? "" }
          : c)),
      );
    } catch { return s; }
  });

const ibanOpt = z
  .string()
  .optional()
  .transform((s) => {
    if (!s) return undefined;
    const clean = s.replace(/\s+/g, "").toUpperCase();
    if (!clean) return undefined;
    return /^\d/.test(clean) ? "TR" + clean : clean;
  })
  .refine(
    (s) =>
      !s ||
      (s.startsWith("TR")
        ? /^TR\d{24}$/.test(s)
        : /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)),
    "Geçerli bir IBAN girin.",
  );

const taxNumberOpt = z
  .string()
  .optional()
  .transform((s) => s?.replace(/\D/g, "") || undefined)
  .refine(
    (s) => !s || s.length === 10 || s.length === 11,
    "Vergi No 10 hane (VKN) veya 11 hane (TCKN) olmalıdır.",
  );

export const emailSchema = z.string().max(FIELD_LIMITS.EMAIL).email("Geçerli bir e-posta girin.");
export const passwordSchema = z.string().min(6, "Şifre en az 6 karakter olmalı.").max(200, "Şifre çok uzun.");

export const userRoleEnum = z.enum([
  "ADMIN",
  "YONETIM",
  "MUHASEBE",
  "URETIM_SEFI",
  "OPERATOR",
  "DEPO",
  "SATIS",
  "PORTAL",
  "IZLEYICI",
]);

export const orderStatusEnum = z.enum([
  "ALINDI",
  "URETIMDE",
  "KALITE",
  "FATURA_BEKLIYOR",
  "SEVK_BEKLIYOR",
  "KISMI_TESLIM",
  "TAMAMLANDI",
  "TESLIM",
  "IPTAL",
]);

export const quoteStatusEnum = z.enum([
  "TASLAK",
  "GONDERILDI",
  "REVIZE",
  "KABUL",
  "RED",
]);

export const workOrderStatusEnum = z.enum([
  "BEKLIYOR",
  "URETIMDE",
  "TAMAMLANDI",
  "IPTAL",
]);

export const loginSchema = z.object({
  firstName: z
    .string()
    .min(1, "Ad zorunludur.")
    .max(FIELD_LIMITS.SHORT, "Ad çok uzun.")
    .transform((s) => s.trim()),
  lastName: z
    .string()
    .min(1, "Soyad zorunludur.")
    .max(FIELD_LIMITS.SHORT, "Soyad çok uzun.")
    .transform((s) => s.trim()),
  password: z.string().min(1, "Şifre zorunludur.").max(200, "Şifre çok uzun."),
});

export const createUserSchema = z.object({
  email: emailSchema,
  fullName: reqStr("Ad soyad en az 2 karakter.", 2, FIELD_LIMITS.NAME),
  role: userRoleEnum,
  password: passwordSchema,
});

function paymentTermRefine<
  T extends {
    paymentTermType: string;
    paymentTermDayOfMonth?: number | null;
    paymentTermMonths?: number | null;
    paymentTermWeek?: number | null;
    paymentTermWeekday?: number | null;
  },
>(
  data: T,
  ctx: z.RefinementCtx,
) {
  if (data.paymentTermType === "AY_HAFTA") {
    const need: [string, string][] = [];
    if (data.paymentTermMonths == null) need.push(["paymentTermMonths", "Kaç ay sonra olduğunu seçin."]);
    if (data.paymentTermWeek == null) need.push(["paymentTermWeek", "Haftayı seçin."]);
    if (data.paymentTermWeekday == null) need.push(["paymentTermWeekday", "Günü seçin."]);
    for (const [path, message] of need) ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: [path] });
  }
  if (data.paymentTermType === "AY_SONU") {
    const day = data.paymentTermDayOfMonth;
    if (day == null || Number.isNaN(day) || !Number.isInteger(day) || day < 1 || day > 31) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Ay sonu anlaşması için 1–31 arası bir gün girilmelidir.",
        path: ["paymentTermDayOfMonth"],
      });
    }
  }
}

function normalizeSector(s: string | undefined): string | undefined {
  if (!s) return s;
  const collapsed = s.replace(/\s+/g, " ").trim();
  if (!collapsed) return undefined;
  return collapsed
    .split(" ")
    .map((w) => w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1).toLocaleLowerCase("tr-TR"))
    .join(" ");
}

const nullToUndefined = (row: unknown) =>
  row && typeof row === "object"
    ? Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? undefined]))
    : row;

const bankAccountRowSchema = z.preprocess(nullToUndefined, z.object({
  bankName: optStr(FIELD_LIMITS.BANK_NAME).transform(bankNameUpper),
  branchName: optStr(FIELD_LIMITS.BANK_NAME).transform(bankNameUpper),
  branchCode: optStr(10)
    .refine((v) => !v || /^[A-Za-z0-9-]+$/.test(v), "Şube kodu yalnız harf, rakam ve tire içerebilir.")
    .transform(bankCodeUpper),
  currency: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || "TRY")
    .refine((v) => BANK_CURRENCY_CODES.includes(v), "Geçersiz para birimi."),
  iban: ibanOpt,
  swiftCode: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, "").toUpperCase() : undefined))
    .refine((v) => !v || /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v), "SWIFT kodu 8 ya da 11 karakter olmalı (örn. TCZBTR2A)."),
}));

export type CariBankAccountData = {
  bankName: string | null;
  branchName: string | null;
  branchCode: string | null;
  currency: string;
  iban: string | null;
  swiftCode: string | null;
};

export function parseBankAccountsJson(
  json: string | undefined,
): { ok: true; data: CariBankAccountData[] } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(json || "[]");
  } catch {
    return { ok: false, error: "Banka hesapları okunamadı." };
  }
  if (!Array.isArray(raw)) return { ok: false, error: "Banka hesapları okunamadı." };
  const parsed = z.array(bankAccountRowSchema).safeParse(raw);
  if (!parsed.success) {
    const error = parsed.error.issues
      .map((i) => (typeof i.path[0] === "number" ? `${i.path[0] + 1}. hesap: ${i.message}` : i.message))
      .join(" · ");
    return { ok: false, error };
  }
  const rows = parsed.data
    .filter((r) => r.bankName || r.iban || r.branchName || r.branchCode || r.swiftCode)
    .map((r) => ({
      bankName: r.bankName ?? null,
      branchName: r.branchName ?? null,
      branchCode: r.branchCode ?? null,
      currency: r.currency,
      iban: r.iban ?? null,
      swiftCode: r.swiftCode ?? null,
    }));
  if (rows.length > MAX_BANK_ACCOUNTS) {
    return { ok: false, error: `En fazla ${MAX_BANK_ACCOUNTS} banka hesabı eklenebilir.` };
  }
  return { ok: true, data: rows };
}

const companyTypeOpt = optStr(FIELD_LIMITS.SHORT).refine(
  (v) => !v || COMPANY_TYPE_VALUES.includes(v),
  "Geçersiz şirket türü.",
);

const customerFields = {
  companyName: reqStr("Firma adı en az 2 karakter.", 2, FIELD_LIMITS.NAME),
  companyType: companyTypeOpt,
  code: optStr(FIELD_LIMITS.CODE),
  sector: optStr(FIELD_LIMITS.SHORT).transform(normalizeSector),
  contactName: optStr(FIELD_LIMITS.NAME),
  phone: cariPhoneOpt,
  email: emailOpt,
  taxNumber: taxNumberOpt,
  taxOffice: optStr(FIELD_LIMITS.TAX_OFFICE),
  address: optStr(FIELD_LIMITS.ADDRESS),
  billingAddress: optStr(FIELD_LIMITS.ADDRESS),
  shippingAddress: optStr(FIELD_LIMITS.ADDRESS),
  status: z.enum(["AKTIF", "PASIF", "KAYBEDILMIS", "POTANSIYEL"]).default("POTANSIYEL"),
  segment: optStr(FIELD_LIMITS.SHORT),
  paymentTermDays: z.coerce.number().int().min(0).max(365).default(30),
  paymentTermType: z.enum(["STANDART", "AY_SONU", "PESIN", "AY_HAFTA"]).default("STANDART"),
  paymentTermDayOfMonth: z.coerce.number().int().min(1).max(31).optional().nullable(),
  paymentTermMonths: z.coerce.number().int().min(0).max(12).optional().nullable(),
  paymentTermWeek: z.coerce.number().int().min(1).max(5).optional().nullable(),
  paymentTermWeekday: z.coerce.number().int().min(1).max(7).optional().nullable(),
  bankAccountsJson: optStr(BANK_ACCOUNTS_JSON_LIMIT),
  isExport: z.boolean().default(false),
  notes: optStr(FIELD_LIMITS.NOTES),
  contactsJson: contactsJsonOpt,
};

export const createCustomerSchema = z.object(customerFields).superRefine(paymentTermRefine);

export const createSupplierSchema = z
  .object({
  companyName: reqStr("Firma adı en az 2 karakter.", 2, FIELD_LIMITS.NAME),
  companyType: companyTypeOpt,
  code: optStr(FIELD_LIMITS.CODE),
  contactName: optStr(FIELD_LIMITS.NAME),
  phone: cariPhoneOpt,
  email: emailOpt,
  taxNumber: taxNumberOpt,
  taxOffice: optStr(FIELD_LIMITS.TAX_OFFICE),
  address: optStr(FIELD_LIMITS.ADDRESS),
  billingAddress: optStr(FIELD_LIMITS.ADDRESS),
  shippingAddress: optStr(FIELD_LIMITS.ADDRESS),
  segment: optStr(FIELD_LIMITS.SHORT),
  status: z.enum(["AKTIF", "PASIF", "POTANSIYEL"]).default("AKTIF"),
  paymentTermDays: z.coerce.number().int().min(0).max(365).default(30),
  paymentTermType: z.enum(["STANDART", "AY_SONU", "PESIN", "AY_HAFTA"]).default("STANDART"),
  paymentTermDayOfMonth: z.coerce.number().int().min(1).max(31).optional().nullable(),
  paymentTermMonths: z.coerce.number().int().min(0).max(12).optional().nullable(),
  paymentTermWeek: z.coerce.number().int().min(1).max(5).optional().nullable(),
  paymentTermWeekday: z.coerce.number().int().min(1).max(7).optional().nullable(),
  bankAccountsJson: optStr(BANK_ACCOUNTS_JSON_LIMIT),
  notes: optStr(FIELD_LIMITS.NOTES),
  contactsJson: contactsJsonOpt,
}).superRefine(paymentTermRefine);

export const updateCustomerSchema = z
  .object({ ...customerFields, id: reqStr("Kimlik gerekli.") })
  .superRefine(paymentTermRefine);

export const updateSupplierSchema = z
  .object({
    companyName: reqStr("Firma adı en az 2 karakter.", 2, FIELD_LIMITS.NAME),
    companyType: companyTypeOpt,
    code: optStr(FIELD_LIMITS.CODE),
    contactName: optStr(FIELD_LIMITS.NAME),
    phone: cariPhoneOpt,
    email: emailOpt,
    taxNumber: taxNumberOpt,
    taxOffice: optStr(FIELD_LIMITS.TAX_OFFICE),
    address: optStr(FIELD_LIMITS.ADDRESS),
    billingAddress: optStr(FIELD_LIMITS.ADDRESS),
    shippingAddress: optStr(FIELD_LIMITS.ADDRESS),
    segment: optStr(FIELD_LIMITS.SHORT),
    paymentTermDays: z.coerce.number().int().min(0).max(365).default(30),
    paymentTermType: z.enum(["STANDART", "AY_SONU", "PESIN", "AY_HAFTA"]).default("STANDART"),
    paymentTermDayOfMonth: z.coerce.number().int().min(1).max(31).optional().nullable(),
    paymentTermMonths: z.coerce.number().int().min(0).max(12).optional().nullable(),
    paymentTermWeek: z.coerce.number().int().min(1).max(5).optional().nullable(),
    paymentTermWeekday: z.coerce.number().int().min(1).max(7).optional().nullable(),
    bankAccountsJson: optStr(BANK_ACCOUNTS_JSON_LIMIT),
    notes: optStr(FIELD_LIMITS.NOTES),
    contactsJson: contactsJsonOpt,
    id: reqStr("Kimlik gerekli."),
  })
  .superRefine(paymentTermRefine);

export const quoteItemTrustedSchema = z.object({
  lineNo: z.coerce.number().optional(),
  description: reqStr("Kalem açıklaması zorunludur.", 1, FIELD_LIMITS.DESCRIPTION),
  productCode: z.string().max(FIELD_LIMITS.CODE).optional().nullable(),
  partyProductCode: z.string().max(FIELD_LIMITS.CODE).optional().nullable(),
  materialId: reqStr("Stok kartı seçilmelidir."),
  quantity: posNum(FIELD_LIMITS.QTY, "Adet 0'dan büyük olmalı."),
  toleranceQty: z.coerce.number().int().min(0).max(FIELD_LIMITS.QTY).default(0),
  materialType: z.enum(["PASLANMAZ", "OTOMAT", "PIRINC", "ALUMINYUM", "DERLIN"], {
    message: "Malzeme tipi seçilmelidir.",
  }),
  processingTime: nonNegNum(10_000),
  partLength: nonNegNum(10_000),
  cuttingAllowanceMm: z.coerce.number().nonnegative().max(100).optional(),
  materialChart: nonNegNum(10_000),
  materialKgPrice: nonNegNum(1_000_000),
  scrapKgPrice: nonNegNum(1_000_000),
  netMachinedWeightGr: nonNegNum(1_000_000).default(0),
  platingCost: z.coerce.number().nonnegative().max(1_000_000).default(0),
  technicalDrawing: z.string().optional().nullable(),
  netWeightCalc: z
    .unknown()
    .optional()
    .nullable()
    .refine((v) => v == null || (typeof v === "object" && JSON.stringify(v).length <= 50_000), {
      message: "Net ağırlık hesaplayıcısı girişleri okunamadı.",
    }),
  unitPrice: nonNegNum(FIELD_LIMITS.MONEY),
});

export const quoteItemSchema = quoteItemTrustedSchema;

export const dealContactInputSchema = z
  .object({
    customerContactId: optStr(FIELD_LIMITS.SHORT),
    freeTextName: optStr(FIELD_LIMITS.NAME),
    isPrimary: z.boolean().default(false),
  })
  .refine((d) => !!d.customerContactId || !!d.freeTextName, {
    message: "İlgili kişi için CRM kaydı seçilmeli veya isim yazılmalıdır.",
  });

export const dealContactsSchema = z
  .array(dealContactInputSchema)
  .max(20, "En fazla 20 ilgili kişi eklenebilir.")
  .refine(
    (list) => list.filter((c) => c.isPrimary).length <= 1,
    { message: "En fazla bir yetkili kişi (birincil) seçilebilir." },
  );

export const createQuoteSchema = z
  .object({
    partyType: z.enum(["MUSTERI", "TEDARIKCI"]).default("MUSTERI"),
    customerId: optStr(FIELD_LIMITS.SHORT),
    supplierId: optStr(FIELD_LIMITS.SHORT),
    dealContacts: dealContactsSchema.default([]),
    currency: z.enum(CURRENCY_CODES),
    exchangeRate: z.coerce.number().positive().max(100_000).optional(),
    taxRate: z.coerce.number().int().max(FIELD_LIMITS.PERCENT).default(20),
    paymentTermDays: z.coerce.number().int().min(0).max(3650).default(0),
    validUntil: optStr(20),
    leadTimeDays: z.coerce.number().int().min(0).max(3650).default(0),
    source: z.enum(["PORTAL", "EPOSTA", "WHATSAPP", "TELEFON", "MANUEL"]).default("MANUEL"),
    sourceProofText: optStr(FIELD_LIMITS.NOTES),
    officialDocumentExpected: z.boolean().default(false),
    priority: z.enum(["NORMAL", "ACIL"]).default("NORMAL"),
    status: quoteStatusEnum.default("TASLAK"),
    notes: optStr(FIELD_LIMITS.NOTES),
    freightCostTry: nonNegNum(FIELD_LIMITS.MONEY).default(0),
    insuranceCostTry: nonNegNum(FIELD_LIMITS.MONEY).default(0),
    customsCostTry: nonNegNum(FIELD_LIMITS.MONEY).default(0),
    items: z.array(quoteItemTrustedSchema).min(1, "En az bir kalem girilmeli.").max(200, "En fazla 200 kalem eklenebilir."),
  })
  .superRefine((d, ctx) => {
    if (d.partyType === "MUSTERI" && !d.customerId) {
      ctx.addIssue({ code: "custom", message: "Cari (müşteri) seçilmelidir.", path: ["customerId"] });
    }
    if (d.partyType === "TEDARIKCI" && !d.supplierId) {
      ctx.addIssue({ code: "custom", message: "Cari (tedarikçi) seçilmelidir.", path: ["supplierId"] });
    }
  });

export const updateQuoteStatusSchema = z.object({
  id: reqStr("Teklif kimliği gerekli."),
  status: quoteStatusEnum,
  lostReason: optStr(FIELD_LIMITS.DESCRIPTION),
});

export const orderItemSchema = z.object({
  id: z.string().optional(),
  lineNo: z.coerce.number().optional(),
  productCode: optStr(FIELD_LIMITS.CODE),
  partyProductCode: optStr(FIELD_LIMITS.CODE),
  materialType: optStr(FIELD_LIMITS.SHORT),
  materialId: reqStr("Stok kartı seçilmelidir."),
  description: reqStr("Ürün/iş açıklaması zorunludur.", 1, FIELD_LIMITS.DESCRIPTION),
  quantity: posNum(FIELD_LIMITS.QTY, "Adet 0'dan büyük olmalı."),
  unitPrice: nonNegNum(FIELD_LIMITS.MONEY),
  partLength: z.coerce.number().nonnegative().max(10_000).optional(),
  cuttingAllowanceMm: z.coerce.number().nonnegative().max(100).optional(),
  processingTime: z.coerce.number().nonnegative().max(10_000).optional(),
  materialChart: z.coerce.number().nonnegative().max(10_000).optional(),
});

export const createOrderSchema = z
  .object({
    partyType: z.enum(["MUSTERI", "TEDARIKCI"]).default("MUSTERI"),
    customerId: optStr(FIELD_LIMITS.SHORT),
    supplierId: optStr(FIELD_LIMITS.SHORT),
    dealContacts: dealContactsSchema.default([]),
    items: z.array(orderItemSchema).min(1, "En az bir kalem girilmeli.").max(200, "En fazla 200 kalem eklenebilir."),
    status: orderStatusEnum.default("ALINDI"),
    source: z.enum(["PORTAL", "EPOSTA", "WHATSAPP", "TELEFON", "MANUEL"]).default("MANUEL"),
    priority: z.enum(["NORMAL", "ACIL"]).default("NORMAL"),
    currency: z.enum(CURRENCY_CODES).default("TRY"),
    dueDate: dateOpt(),
    leadTimeDays: z.coerce.number().int().min(0).max(3650).default(0),
    notes: optStr(FIELD_LIMITS.NOTES),
    freightCostTry: nonNegNum(FIELD_LIMITS.MONEY).optional(),
    insuranceCostTry: nonNegNum(FIELD_LIMITS.MONEY).optional(),
    customsCostTry: nonNegNum(FIELD_LIMITS.MONEY).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.partyType === "MUSTERI" && !d.customerId) {
      ctx.addIssue({ code: "custom", message: "Müşteri seçilmelidir.", path: ["customerId"] });
    }
    if (d.partyType === "TEDARIKCI" && !d.supplierId) {
      ctx.addIssue({ code: "custom", message: "Tedarikçi seçilmelidir.", path: ["supplierId"] });
    }
  });

export const updateOrderSchema = createOrderSchema.extend({
  id: reqStr("Sipariş kimliği gerekli."),
});

export const updateOrderStatusSchema = z.object({
  id: reqStr("Sipariş kimliği gerekli."),
  status: orderStatusEnum,
});

export const createMaterialSchema = z.object({
  name: reqStr("Malzeme adı zorunludur.", 1, FIELD_LIMITS.NAME),
  code: optStr(FIELD_LIMITS.CODE),
  partyProductCode: optStr(FIELD_LIMITS.CODE),
  category: z.enum(["HAMMADDE", "SARF", "KESICI_TAKIM", "URUN", "YARI_MAMUL"]).default("HAMMADDE"),
  unit: z.string().min(1).max(20).default("kg"),
  currentStock: nonNegNum(FIELD_LIMITS.QTY).default(0),
  criticalLevel: nonNegNum(FIELD_LIMITS.QTY).default(0),
  notes: optStr(FIELD_LIMITS.NOTES),
  rawMaterial: optStr(FIELD_LIMITS.SHORT),
  barLengthMm: z.coerce.number().positive().max(20_000).optional(),
  netWeightGr: z.coerce.number().positive("Net ağırlık 0'dan büyük olmalı.").max(100_000).optional(),
});

export const createMovementSchema = z.object({
  materialId: reqStr("Malzeme seçilmelidir."),
  type: z.enum(["GIRIS", "CIKIS"]),
  quantity: posNum(FIELD_LIMITS.QTY, "Miktar 0'dan büyük olmalı."),
  lotNo: optStr(FIELD_LIMITS.CODE),
  unitPrice: nonNegNum(FIELD_LIMITS.MONEY).optional(),
  note: optStr(FIELD_LIMITS.NOTES),
  supplierId: optStr(FIELD_LIMITS.SHORT),
  orderId: optStr(FIELD_LIMITS.SHORT),
  customerId: optStr(FIELD_LIMITS.SHORT),
  referenceType: optStr(FIELD_LIMITS.SHORT),
});

export const createScrapSaleSchema = z.object({
  weightKg: posNum(FIELD_LIMITS.QTY, "Ağırlık 0'dan büyük olmalı."),
  unitPrice: nonNegNum(FIELD_LIMITS.MONEY),
  buyer: optStr(FIELD_LIMITS.NAME),
  customerId: optStr(FIELD_LIMITS.SHORT),
  isOfficial: z.boolean().default(false),
  note: optStr(FIELD_LIMITS.NOTES),
});

export const createFinancialMovementSchema = z.object({
  direction: z.enum(["GELIR", "GIDER"]),
  method: z.enum(["NAKIT", "CEK", "SENET", "BANKA", "KART", "VADELI"]).default("VADELI"),
  category: optStr(FIELD_LIMITS.SHORT),
  amount: posNum(FIELD_LIMITS.MONEY, "Tutar 0'dan büyük olmalı."),
  currency: z.enum(CURRENCY_CODES).default("TRY"),
  description: optStr(FIELD_LIMITS.DESCRIPTION),
  date: dateOpt(),
  dueDate: dateOpt(),
  settled: z.coerce.boolean().default(false),
  customerId: optStr(FIELD_LIMITS.SHORT),
});

export const createEmployeeSchema = z.object({
  fullName: reqStr("Ad soyad zorunludur.", 1, FIELD_LIMITS.NAME),
  title: optStr(FIELD_LIMITS.SHORT),
  phone: cariPhoneOpt,
  email: emailOpt,
  tcNo: z.string().optional().refine((s) => !s || /^[0-9]{11}$/.test(s), "TC Kimlik No 11 haneli rakam olmalıdır."),
  address: optStr(FIELD_LIMITS.ADDRESS),
  resumeUrl: optStr(FIELD_LIMITS.URL_PATH),
  startDate: dateOpt(),
  notes: optStr(FIELD_LIMITS.NOTES),
});

export const createQualityCheckSchema = z.object({
  orderId: reqStr("Sipariş seçilmelidir."),
  orderItemId: reqStr("Sipariş kalemi seçilmelidir."),
  result: z.enum(["GECTI", "RED", "REVIZE"]),
  inspector: reqStr("En az bir kontrolör seçilmelidir.", 1, FIELD_LIMITS.NAME),
  measurement: optStr(FIELD_LIMITS.DESCRIPTION),
  defectType: optStr(FIELD_LIMITS.SHORT),
  scrapCount: nonNegNum(FIELD_LIMITS.QTY).default(0),
  approvedQty: z.coerce.number().positive().max(FIELD_LIMITS.QTY).optional(),
  date: dateReq("Tarih seçilmelidir."),
  note: optStr(FIELD_LIMITS.NOTES),
});

export const createMaintenanceSchema = z.object({
  machineId: reqStr("Makine seçilmelidir."),
  type: z.enum(["PLANLI", "ARIZA"]),
  description: reqStr("Açıklama zorunludur.", 1, FIELD_LIMITS.DESCRIPTION),
  downtimeHours: nonNegNum(10_000).default(0),
  cost: nonNegNum(FIELD_LIMITS.MONEY).default(0),
  technician: optStr(FIELD_LIMITS.NAME),
  partsReplaced: optStr(FIELD_LIMITS.DESCRIPTION),
  date: dateOpt(),
});

export const createWorkOrderSchema = z.object({
  orderId: reqStr("Sipariş seçilmelidir."),
  notes: optStr(FIELD_LIMITS.NOTES),
  status: workOrderStatusEnum.default("BEKLIYOR"),
});

export const updateWorkOrderStatusSchema = z.object({
  id: reqStr("İş emri kimliği gerekli."),
  status: workOrderStatusEnum,
});

export const idSchema = z.string().min(1, "Geçersiz kayıt.");

