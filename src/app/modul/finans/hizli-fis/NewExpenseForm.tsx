"use client";

import { useState, useTransition, useEffect } from "react";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus, Receipt, Fuel, Wrench, Package, Truck, Coffee, FileText, Hammer, Pencil, Info
} from "lucide-react";
import { EXPENSE_PAYMENT_METHOD, EXPENSE_RECEIPT_TYPE, EXPENSE_REIMBURSEMENT_STATUS, CURRENCIES } from "@/lib/constants";
import { createQuickExpense, updateQuickExpense } from "./actions";
import { calcExpenseTax } from "@/lib/expense-tax";

/** Money: thousands separator, two decimals (30.000,00). */
const iki = (n: number) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const ClientSchema = z.object({
  categoryId: z.string().min(1, "Kategori seçiniz"),
  vendorName: z.string().min(1, "Satıcı adı zorunludur").max(150, "Satıcı adı çok uzun"),
  vendorTaxNo: z.string().max(11, "VKN en fazla 11 hane olabilir").optional().nullable(),
  subTotal: z.string().min(1, "Matrah giriniz"),
  taxRate: z.string(),
  currency: z.string(),
  paymentMethod: z.string(),
  receiptType: z.string(),
  isOfficialDocument: z.boolean(),
  date: z.string().min(1, "Tarih seçiniz"),
  description: z.string().min(1, "Açıklama giriniz").max(300, "Açıklama çok uzun"),
  paidByEmployeeId: z.string().optional().nullable(),
  isFromAdvance: z.boolean(),
  reimbursementStatus: z.string(),
});

type FormValues = z.infer<typeof ClientSchema>;

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  AKARYAKIT_ULASIM: Fuel,
  HIRDAVAT_ATOLYE_SARF: Hammer,
  YEMEK_MUTFAK: Coffee,
  KARGO_NAKLIYE: Truck,
  TAMIR_BAKIM: Wrench,
  OFIS_KIRTASIYE: FileText,
  DIS_HIZMET: Package,
};

const CATEGORY_COLORS: Record<string, string> = {
  AKARYAKIT_ULASIM: "from-orange-500 to-amber-600",
  HIRDAVAT_ATOLYE_SARF: "from-slate-500 to-zinc-600",
  YEMEK_MUTFAK: "from-emerald-500 to-teal-600",
  KARGO_NAKLIYE: "from-sky-500 to-blue-600",
  TAMIR_BAKIM: "from-violet-500 to-indigo-600",
  OFIS_KIRTASIYE: "from-rose-500 to-pink-600",
  DIS_HIZMET: "from-amber-500 to-yellow-600",
};

interface Category {
  id: string;
  code: string;
  name: string;
  taxDeductible: boolean;
}

interface Employee {
  id: string;
  fullName: string;
  code: string;
}

interface NewExpenseFormProps {
  categories: Category[];
  employees: Employee[];
  expenseToEdit?: any;
  triggerElement?: React.ReactNode;
}

const fieldCls =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-800 " +
  "placeholder:text-slate-400 outline-none transition-all duration-150 " +
  "focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/30 " +
  "dark:border-zinc-700 dark:bg-[#27272a] dark:text-zinc-100 " +
  "dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:focus:ring-zinc-500/20";

const labelCls = "block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400 mb-1.5";

const errorCls = "mt-1 text-xs text-rose-500 dark:text-rose-400";

export default function NewExpenseForm({ categories, employees, expenseToEdit, triggerElement }: NewExpenseFormProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [subTotalNum, setSubTotalNum] = useState(() => expenseToEdit ? Number(expenseToEdit.subTotal) : 0);
  const [taxRateNum, setTaxRateNum] = useState(() => expenseToEdit ? Number(expenseToEdit.taxRate) : 20);

  const today = new Date().toISOString().split("T")[0];

  const handleClose = () => {
    setOpen(false);
    reset();
    setSubTotalNum(0);
    setTaxRateNum(20);
    setServerError(null);
    setSuccess(false);
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(ClientSchema),
    defaultValues: expenseToEdit ? {
      categoryId: expenseToEdit.categoryId,
      vendorName: expenseToEdit.vendorName,
      vendorTaxNo: expenseToEdit.vendorTaxNo ?? "",
      subTotal: expenseToEdit.subTotal?.toString() ?? "",
      description: expenseToEdit.description,
      taxRate: expenseToEdit.taxRate?.toString() ?? "20",
      currency: expenseToEdit.currency ?? "TRY",
      paymentMethod: expenseToEdit.paymentMethod ?? "NAKIT",
      receiptType: expenseToEdit.receiptType ?? "FIS",
      isOfficialDocument: expenseToEdit.isOfficialDocument ?? false,
      isFromAdvance: expenseToEdit.isFromAdvance ?? false,
      reimbursementStatus: expenseToEdit.reimbursementStatus ?? "GEREKMEZ",
      date: expenseToEdit.date ? new Date(expenseToEdit.date).toISOString().split("T")[0] : today,
      paidByEmployeeId: expenseToEdit.paidByEmployeeId ?? "",
    } : {
      categoryId: "",
      vendorName: "",
      vendorTaxNo: "",
      subTotal: "",
      description: "",
      taxRate: "20",
      currency: "TRY",
      paymentMethod: "NAKIT",
      receiptType: "FIS",
      isOfficialDocument: false,
      isFromAdvance: false,
      reimbursementStatus: "GEREKMEZ",
      date: today,
    },
  });

  const watchedSubTotal = watch("subTotal");
  const watchedTaxRate = watch("taxRate");
  const watchedIsFromAdvance = watch("isFromAdvance");
  const watchedCategoryId = watch("categoryId");
  const watchedPaidByEmployeeId = watch("paidByEmployeeId");
  const watchedIsOfficial = watch("isOfficialDocument");

  const { taxAmount, totalAmount } = calcExpenseTax(subTotalNum, taxRateNum, watchedIsOfficial);

  useEffect(() => {
    const val = parseFloat((watchedSubTotal ?? "").replace(",", "."));
    setSubTotalNum(isNaN(val) ? 0 : val);
  }, [watchedSubTotal]);

  useEffect(() => {
    if (!watchedPaidByEmployeeId) {
      setValue("isFromAdvance", false);
    }
  }, [watchedPaidByEmployeeId, setValue]);

  useEffect(() => {
    const rate = parseInt(watchedTaxRate ?? "20", 10);
    setTaxRateNum(isNaN(rate) ? 0 : rate);
  }, [watchedTaxRate]);

  useEffect(() => {
    if (watchedIsFromAdvance) {
      setValue("reimbursementStatus", "BEKLIYOR");
    } else {
      setValue("reimbursementStatus", "GEREKMEZ");
    }
  }, [watchedIsFromAdvance, setValue]);

  function onSubmit(values: FormValues) {
    setServerError(null);
    setSuccess(false);

    const fd = new FormData();
    if (expenseToEdit?.id) {
      fd.append("id", expenseToEdit.id);
    }
    
    Object.entries(values).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        fd.append(k, typeof v === "boolean" ? (v ? "on" : "") : String(v));
      }
    });

    startTransition(async () => {
      const res = expenseToEdit ? await updateQuickExpense(fd) : await createQuickExpense(fd);
      if (res?.ok) {
        setSuccess(true);
        if (!expenseToEdit) {
          reset();
          setSubTotalNum(0);
        }
        setTimeout(() => {
          handleClose();
        }, 1500);
      } else {
        setServerError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  const selectedCat = categories.find((c) => c.id === watchedCategoryId);
  const selectedCatIcon = selectedCat ? (CATEGORY_ICONS[selectedCat.code] ?? Receipt) : null;
  const selectedCatColor = selectedCat ? (CATEGORY_COLORS[selectedCat.code] ?? "from-slate-500 to-zinc-600") : null;

  return (
    <>
      {triggerElement ? (
        <span onClick={() => setOpen(true)} className="cursor-pointer">{triggerElement}</span>
      ) : expenseToEdit ? (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 transition hover:bg-slate-200 dark:hover:bg-zinc-700"
          title="Düzenle"
        >
          <Pencil className="h-4 w-4" />
          Düzenle
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="erp-btn-primary"
          id="hizli-fis-ac-btn"
        >
          <Plus className="h-4 w-4" />
          Hızlı Fiş Gir
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          onClick={(e) => {
            if (e.target === e.currentTarget && !pending) handleClose();
          }}
          id="hizli-fis-modal-backdrop"
        >
          <div
            className="relative w-full max-w-2xl max-h-[95dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl
              bg-white dark:bg-[#1c1c20]
              border border-slate-200 dark:border-zinc-700/60
              shadow-2xl dark:shadow-[0_8px_40px_rgba(0,0,0,0.6)]
              transition-all duration-300"
            id="hizli-fis-modal"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-5
              border-b border-slate-100 dark:border-zinc-800
              bg-white/95 dark:bg-[#1c1c20]/95 backdrop-blur-md rounded-t-3xl sm:rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl
                  bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm">
                  <Receipt className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">
                    {expenseToEdit ? "Fiş Düzenle" : "Hızlı Fiş / Masraf Girişi"}
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    {expenseToEdit ? `${expenseToEdit.expenseNo} numaralı fişi düzenliyorsunuz` : "Cari açmadan gider kaydı"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:text-zinc-500 dark:hover:bg-zinc-800 transition"
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-6" id="hizli-fis-form">

              <section>
                <p className={labelCls}>Gider Kategorisi *</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {categories.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.code] ?? Receipt;
                    const color = CATEGORY_COLORS[cat.code] ?? "from-slate-500 to-zinc-600";
                    const isSelected = watchedCategoryId === cat.id;
                    return (
                      <label
                        key={cat.id}
                        className={`relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center transition-all duration-150 select-none
                          ${isSelected
                            ? "border-transparent ring-2 ring-offset-2 ring-offset-white dark:ring-offset-[#1c1c20] ring-zinc-400"
                            : "border-slate-100 dark:border-zinc-700/60 hover:border-slate-200 dark:hover:border-zinc-600"
                          }
                          bg-slate-50 dark:bg-[#27272a]`}
                        id={`cat-${cat.code}`}
                      >
                        <input
                          type="radio"
                          className="sr-only"
                          value={cat.id}
                          {...register("categoryId")}
                        />
                        <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white shadow-sm`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-[11px] font-semibold leading-tight text-slate-700 dark:text-zinc-200">{cat.name}</span>
                        {cat.taxDeductible && (
                          <span className="rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                            KDV İnd.
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
                {errors.categoryId && <p className={errorCls}>{errors.categoryId.message}</p>}
              </section>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="vendorName">Satıcı / Vendor Adı *</label>
                  <input
                    id="vendorName"
                    className={fieldCls}
                    placeholder="örn. Petrol Ofisi, Yerel Hırdavat"
                    maxLength={150}
                    {...register("vendorName")}
                  />
                  {errors.vendorName && <p className={errorCls}>{errors.vendorName.message}</p>}
                </div>
                <div>
                  <label className={labelCls} htmlFor="vendorTaxNo">VKN / TCKN</label>
                  <input
                    id="vendorTaxNo"
                    className={fieldCls}
                    placeholder="Fatura varsa vergi no"
                    maxLength={11}
                    {...register("vendorTaxNo")}
                  />
                  {errors.vendorTaxNo && <p className={errorCls}>{errors.vendorTaxNo.message}</p>}
                </div>
              </section>

              <section>
                <p className={labelCls}>Tutar & KDV</p>
                <div className="rounded-2xl border border-slate-100 dark:border-zinc-700/60 bg-slate-50 dark:bg-[#27272a] p-4">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <div>
                      <label className={labelCls} htmlFor="subTotal">KDV'siz Matrah (₺) *</label>
                      <FormattedNumberInput
                        id="subTotal"
                        maxVal={999999999.99}
                        className={fieldCls}
                        placeholder="0,00"
                        value={Number(watchedSubTotal) || 0}
                        onChange={(n: number) => setValue("subTotal", n ? String(n) : "", { shouldValidate: true })}
                      />
                      <input type="hidden" {...register("subTotal")} />
                      {errors.subTotal && <p className={errorCls}>{errors.subTotal.message}</p>}
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="taxRate">KDV Oranı (%)</label>
                      <select id="taxRate" className={fieldCls} {...register("taxRate")}>
                        <option value="0">% 0</option>
                        <option value="10">% 10</option>
                        <option value="20">% 20</option>
                      </select>
                      {errors.taxRate && <p className={errorCls}>{errors.taxRate.message}</p>}
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="currency">Para Birimi</label>
                      <select id="currency" className={fieldCls} {...register("currency")}>
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      {errors.currency && <p className={errorCls}>{errors.currency.message}</p>}
                    </div>
                  </div>

                  {subTotalNum > 0 && (
                    <div className="mt-3 flex flex-wrap gap-3 rounded-xl bg-white dark:bg-[#1c1c20] p-3 border border-slate-100 dark:border-zinc-700">
                      <div className="text-center">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Matrah</p>
                        <p className="text-sm font-bold text-slate-800 dark:text-zinc-100">{iki(subTotalNum)} ₺</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          KDV {watchedIsOfficial ? `(${taxRateNum}%)` : "(indirilemez)"}
                        </p>
                        <p className={`text-sm font-bold ${watchedIsOfficial ? "text-amber-600 dark:text-amber-400" : "text-slate-400 dark:text-zinc-500"}`}>
                          {iki(taxAmount)} ₺
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Toplam</p>
                        <p className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">{iki(totalAmount)} ₺</p>
                      </div>
                    </div>
                  )}
                  {subTotalNum > 0 && !watchedIsOfficial && (
                    <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                      <Info className="mt-px h-3.5 w-3.5 shrink-0" />
                      <span>
                        Resmi belge işaretlenmediği için KDV indirimi yapılamaz; tutarın tamamı gider yazılır.
                        Belgeniz varsa aşağıdaki kutuyu işaretleyin.
                      </span>
                    </p>
                  )}
                </div>
              </section>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelCls} htmlFor="paymentMethod">Ödeme Yöntemi</label>
                  <select id="paymentMethod" className={fieldCls} {...register("paymentMethod")}>
                    {EXPENSE_PAYMENT_METHOD.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                  {errors.paymentMethod && <p className={errorCls}>{errors.paymentMethod.message}</p>}
                </div>
                <div>
                  <label className={labelCls} htmlFor="receiptType">Belge Türü</label>
                  <select id="receiptType" className={fieldCls} {...register("receiptType")}>
                    {EXPENSE_RECEIPT_TYPE.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                  {errors.receiptType && <p className={errorCls}>{errors.receiptType.message}</p>}
                </div>
                <div>
                  <label className={labelCls} htmlFor="date">İşlem Tarihi *</label>
                  <input id="date" type="date" className={fieldCls} {...register("date")} />
                  {errors.date && <p className={errorCls}>{errors.date.message}</p>}
                </div>
              </section>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-100 dark:border-zinc-700 bg-slate-50 dark:bg-[#27272a] px-4 py-3.5 select-none">
                <input
                  type="checkbox"
                  id="isOfficialDocument"
                  className="h-4 w-4 rounded border-slate-300 dark:border-zinc-600 accent-emerald-600"
                  {...register("isOfficialDocument")}
                />
                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-zinc-200">Resmi Fatura / KDV İndirilebilir Belge</p>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">İşaretlenirse KDV beyannamesinde indirim yapılabilir</p>
                </div>
              </label>

              <div>
                <label className={labelCls} htmlFor="description">Açıklama *</label>
                <textarea
                  id="description"
                  rows={2}
                  className={`${fieldCls} resize-none`}
                  placeholder="Harcamanın kısa açıklaması..."
                  maxLength={300}
                  {...register("description")}
                />
                {errors.description && <p className={errorCls}>{errors.description.message}</p>}
              </div>

              {employees.length > 0 && (
                <section className="rounded-2xl border border-slate-100 dark:border-zinc-700/60 bg-slate-50 dark:bg-[#27272a] p-4 space-y-3">
                  <p className={labelCls}>Personel Bilgisi</p>
                  <div>
                    <label className={labelCls} htmlFor="paidByEmployeeId">Kim Ödedi?</label>
                    <select id="paidByEmployeeId" className={fieldCls} {...register("paidByEmployeeId")}>
                      <option value="">— Şirket kasası (personel yok) —</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>{e.fullName} ({e.code})</option>
                      ))}
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-3 select-none">
                    <input
                      type="checkbox"
                      id="isFromAdvance"
                      disabled={!watchedPaidByEmployeeId}
                      className="h-4 w-4 rounded border-slate-300 dark:border-zinc-600 accent-amber-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      {...register("isFromAdvance")}
                    />
                    <div className={!watchedPaidByEmployeeId ? "opacity-50" : ""}>
                      <p className="text-sm font-semibold text-slate-700 dark:text-zinc-200">Personel kendi cebinden ödedi</p>
                      <p className="text-xs text-slate-400 dark:text-zinc-500">Şirkete geri ödeme gerekir (avans olmadan)</p>
                    </div>
                  </label>

                  {watchedIsFromAdvance && (
                    <div>
                      <label className={labelCls} htmlFor="reimbursementStatus">Geri Ödeme Durumu</label>
                      <select id="reimbursementStatus" className={fieldCls} {...register("reimbursementStatus")}>
                        {EXPENSE_REIMBURSEMENT_STATUS.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>
                      {errors.reimbursementStatus && <p className={errorCls}>{errors.reimbursementStatus.message}</p>}
                    </div>
                  )}
                </section>
              )}

              {serverError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">
                  {serverError}
                </div>
              )}
              {success && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  ✓ Fiş kaydedildi — onay bekliyor
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 pb-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="erp-btn-secondary"
                  id="hizli-fis-iptal-btn"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="erp-btn-primary min-w-[140px] justify-center disabled:opacity-60"
                  id="hizli-fis-kaydet-btn"
                >
                  {pending ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Kaydediliyor…
                    </span>
                  ) : (
                    "Onaya Gönder"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
