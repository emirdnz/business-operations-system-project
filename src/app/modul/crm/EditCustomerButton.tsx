"use client";

import { useState, useTransition, useEffect } from "react";
import { Pencil, Plus, Trash2, Building2, Users, Landmark, StickyNote } from "lucide-react";
import { CUSTOMER_STATUS, CUSTOMER_SEGMENT } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import Modal from "@/components/Modal";
import PhoneInput from "@/components/PhoneInput";
import { validatePhone } from "@/lib/phone";
import { updateCustomer } from "./actions";
import HazirNotlar from "@/components/HazirNotlar";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateCustomerSchema, parseBankAccountsJson } from "@/lib/validation";
import { z } from "zod";
import { useGuardedClose } from "@/hooks/useGuardedClose";
import { ERP_FIELD } from "@/lib/ui-classes";
import { MAX_CONTACTS } from "@/lib/field-limits";
import PaymentTermCallout from "@/components/crm/PaymentTermCallout";
import CompanyTypeOptions from "@/components/crm/CompanyTypeOptions";
import PaymentTermDayInput from "@/components/crm/PaymentTermDayInput";
import PaymentTermMonthWeekDayInputs from "@/components/crm/PaymentTermMonthWeekDayInputs";
import BankAccountsEditor from "@/components/crm/BankAccountsEditor";
import { bankAccountsToRows, type CariBankAccountDb, type CariBankAccountRow } from "@/lib/cari-bank-accounts";
import { applyAutoFormat } from "@/lib/auto-format";

type CustomerData = {
  id: string;
  companyName: string;
  companyType?: string | null;
  sector: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  taxOffice: string | null;
  taxNumber: string | null;
  address: string | null;
  billingAddress: string | null;
  shippingAddress: string | null;
  status: string;
  segment: string | null;
  paymentTermDays: number;
  paymentTermType?: "STANDART" | "AY_SONU" | "PESIN" | "AY_HAFTA" | null;
  paymentTermDayOfMonth?: number | null;
  paymentTermMonths?: number | null;
  paymentTermWeek?: number | null;
  paymentTermWeekday?: number | null;
  bankAccounts?: CariBankAccountDb[];
  isExport?: boolean | null;
  notes: string | null;
  contacts?: { id: string; name: string; title: string | null; phone: string | null; email: string | null }[];
};

type FormValues = z.output<typeof updateCustomerSchema>;

function formatTurkishUpperCase(val: string): string {
  return val.replace(/i/g, "İ").replace(/ı/g, "I").toUpperCase();
}

const FIELD_TAB_MAP: Record<string, number> = {
  companyName: 0,
  companyType: 0, phone: 0, email: 0,
  sector: 0,
  status: 0,
  segment: 0,
  taxOffice: 0,
  taxNumber: 0,
  billingAddress: 0,
  shippingAddress: 0,
  paymentTermType: 2,
  paymentTermDays: 2,
  paymentTermDayOfMonth: 2, paymentTermMonths: 2, paymentTermWeek: 2, paymentTermWeekday: 2,
  isExport: 2,
  notes: 3,
};

const FORM_TABS = [
  { label: "Genel Bilgiler", icon: Building2 },
  { label: "Yetkili Kişiler", icon: Users },
  { label: "Banka & Finans", icon: Landmark },
  { label: "Notlar & Ek", icon: StickyNote },
] as const;

export default function EditCustomerButton({ customer }: { customer: CustomerData }) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [contacts, setContacts] = useState<{name: string; title: string; phone: string; landline: string; extension: string; email: string}[]>([]);
  const [contactsDirty, setContactsDirty] = useState(false);
  const [bankAccounts, setBankAccountsState] = useState<CariBankAccountRow[]>([]);
  const [bankAccountsDirty, setBankAccountsDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const guardedClose = useGuardedClose();

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(updateCustomerSchema) as Resolver<FormValues>,
    mode: "onChange",
    defaultValues: {
      id: customer.id,
      companyName: customer.companyName,
      companyType: customer.companyType ?? undefined,
      sector: customer.sector ?? undefined,
      contactName: customer.contactName ?? undefined,
      phone: customer.phone ?? undefined,
      email: customer.email ?? undefined,
      taxOffice: customer.taxOffice ?? undefined,
      taxNumber: customer.taxNumber ?? undefined,
      address: customer.address ?? undefined,
      billingAddress: customer.billingAddress ?? undefined,
      shippingAddress: customer.shippingAddress ?? undefined,
      status: customer.status as "AKTIF" | "PASIF" | "POTANSIYEL",
      segment: customer.segment ?? undefined,
      paymentTermDays: customer.paymentTermDays,
      paymentTermType: customer.paymentTermType || "STANDART",
      paymentTermDayOfMonth: customer.paymentTermDayOfMonth ?? undefined,
      paymentTermMonths: customer.paymentTermMonths ?? undefined,
      paymentTermWeek: customer.paymentTermWeek ?? undefined,
      paymentTermWeekday: customer.paymentTermWeekday ?? undefined,
      isExport: customer.isExport ?? false,
      notes: customer.notes ?? undefined,
    },
  });

  const setBankAccounts = (next: CariBankAccountRow[]) => {
    setBankAccountsState(next);
    setBankAccountsDirty(true);
  };

  useEffect(() => {
    setContactsDirty(false);
    setBankAccountsDirty(false);
    setBankAccountsState(bankAccountsToRows(customer.bankAccounts));
    if (customer.contacts && customer.contacts.length > 0) {
      setContacts(customer.contacts.map((c: any) => ({
        name: c.name,
        title: c.title || "",
        phone: c.phone || "",
        landline: c.landline || "",
        extension: c.extension || "",
        email: c.email || ""
      })));
    } else {
      setContacts([{ name: "", title: "", phone: "", landline: "", extension: "", email: "" }]);
    }

    reset({
      id: customer.id,
      companyName: customer.companyName,
      companyType: customer.companyType ?? undefined,
      sector: customer.sector ?? undefined,
      contactName: customer.contactName ?? undefined,
      phone: customer.phone ?? undefined,
      email: customer.email ?? undefined,
      taxOffice: customer.taxOffice ?? undefined,
      taxNumber: customer.taxNumber ?? undefined,
      address: customer.address ?? undefined,
      billingAddress: customer.billingAddress ?? undefined,
      shippingAddress: customer.shippingAddress ?? undefined,
      status: customer.status as "AKTIF" | "PASIF" | "POTANSIYEL",
      segment: customer.segment ?? undefined,
      paymentTermDays: customer.paymentTermDays,
      paymentTermType: customer.paymentTermType || "STANDART",
      paymentTermDayOfMonth: customer.paymentTermDayOfMonth ?? undefined,
      paymentTermMonths: customer.paymentTermMonths ?? undefined,
      paymentTermWeek: customer.paymentTermWeek ?? undefined,
      paymentTermWeekday: customer.paymentTermWeekday ?? undefined,
      isExport: customer.isExport ?? false,
      notes: customer.notes ?? undefined,
    });
  }, [customer, reset]);

  const onInvalid = (errs: Record<string, unknown>) => {
    const tabs = Object.keys(errs)
      .map((k) => FIELD_TAB_MAP[k])
      .filter((t) => t !== undefined) as number[];
    if (tabs.length > 0) {
      setActiveTab(Math.min(...tabs));
      showToast("Formda eksik/hatalı alanlar var — ilgili sekmeye yönlendirildiniz.", "error");
    }
  };

  const watchBillingAddress = watch("billingAddress", "") || "";
  const watchShippingAddress = watch("shippingAddress", "") || "";
  const watchNotes = watch("notes", "") || "";
  const paymentTermType = watch("paymentTermType");
  const paymentTermDayOfMonth = watch("paymentTermDayOfMonth");
  const paymentTermMonths = watch("paymentTermMonths");
  const paymentTermWeek = watch("paymentTermWeek");
  const paymentTermWeekday = watch("paymentTermWeekday");

  const formDirty = isDirty || contactsDirty || bankAccountsDirty;

  const closeModal = async () => {
    await guardedClose({
      isDirty: formDirty,
      onConfirmClose: () => {
        setOpen(false);
        setActiveTab(0);
      },
      tone: "primary",
    });
  };

  const openModal = () => {
    setBankAccountsState(bankAccountsToRows(customer.bankAccounts));
    setBankAccountsDirty(false);
    if (customer.contacts && customer.contacts.length > 0) {
      setContacts(customer.contacts.map((c: any) => ({
        name: c.name,
        title: c.title || "",
        phone: c.phone || "",
        landline: c.landline || "",
        extension: c.extension || "",
        email: c.email || ""
      })));
    } else {
      setContacts([{ name: "", title: "", phone: "", landline: "", extension: "", email: "" }]);
    }

    reset({
      id: customer.id,
      companyName: customer.companyName,
      companyType: customer.companyType ?? undefined,
      sector: customer.sector ?? undefined,
      contactName: customer.contactName ?? undefined,
      phone: customer.phone ?? undefined,
      email: customer.email ?? undefined,
      taxOffice: customer.taxOffice ?? undefined,
      taxNumber: customer.taxNumber ?? undefined,
      address: customer.address ?? undefined,
      billingAddress: customer.billingAddress ?? undefined,
      shippingAddress: customer.shippingAddress ?? undefined,
      status: customer.status as "AKTIF" | "PASIF" | "POTANSIYEL",
      segment: customer.segment ?? undefined,
      paymentTermDays: customer.paymentTermDays,
      paymentTermType: customer.paymentTermType || "STANDART",
      paymentTermDayOfMonth: customer.paymentTermDayOfMonth ?? undefined,
      paymentTermMonths: customer.paymentTermMonths ?? undefined,
      paymentTermWeek: customer.paymentTermWeek ?? undefined,
      paymentTermWeekday: customer.paymentTermWeekday ?? undefined,
      isExport: customer.isExport ?? false,
      notes: customer.notes ?? undefined,
    });
    setActiveTab(0);
    setOpen(true);
  };

  const onSubmit = (data: FormValues) => {
    const finalData = { ...data };
    if (finalData.companyName) {
      finalData.companyName = formatTurkishUpperCase(finalData.companyName);
    }

    const validContacts = contacts.filter(c => c.name.trim() !== "" || c.title.trim() !== "" || c.phone.trim() !== "" || c.landline.trim() !== "" || c.email.trim() !== "");

    if (validContacts.length > 0) {
      const invalidName = validContacts.find(c => c.name.trim() === "");
      if (invalidName) {
        setActiveTab(1);
        showToast("Lütfen eklediğiniz yetkililerin ad ve soyadını giriniz.", "error");
        return;
      }

      const invalidEmail = validContacts.find(c => c.email.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email));
      if (invalidEmail) {
        setActiveTab(1);
        showToast("Lütfen geçerli bir e-posta adresi giriniz.", "error");
        return;
      }

      const badPhone = validContacts.map((c, i) => { const cep = validatePhone(c.phone); return cep ? { i, label: "Cep Telefonu", err: cep } : { i, label: "Sabit Tel.", err: validatePhone(c.landline) }; }).find(x => x.err);
      if (badPhone) {
        setActiveTab(1);
        showToast(`Yetkili ${badPhone.i + 1} · ${badPhone.label}: ${badPhone.err}`, "error");
        return;
      }
    }

    const bank = parseBankAccountsJson(JSON.stringify(bankAccounts));
    if (!bank.ok) {
      setActiveTab(2);
      showToast(bank.error, "error");
      return;
    }

    startTransition(async () => {
      const fd = new FormData();
      Object.entries(finalData).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") {
          fd.append(k, String(v));
        }
      });
      fd.append("bankAccountsJson", JSON.stringify(bank.data));
      fd.append("contactsJson", JSON.stringify(validContacts.map(c => ({
        ...c,
        phone: c.phone && c.phone.trim() !== "" ? c.phone : null,
        landline: c.landline && c.landline.trim() !== "" ? c.landline : null,
        extension: c.extension && c.extension.trim() !== "" ? c.extension : null,
      }))));
      const res = await updateCustomer(fd);
      if (res?.ok) {
        setOpen(false);
        setActiveTab(0);
        showToast("Müşteri güncellendi", "success");
      } else {
        showToast(res?.error ?? "Hata", "error");
      }
    });
  };

  const inputCls = `${ERP_FIELD} dark:focus:border-zinc-500`;
  const errorCls = "mt-1 text-[11px] font-medium text-red-500";

  const companyReg = register("companyName");
  const taxReg = register("taxNumber");

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        title="Düzenle"
        className="rounded-md p-1.5 text-gray-400 hover:text-blue-400 transition-colors"
      >
        <Pencil className="h-4 w-4" />
      </button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        onAfterClose={() => setActiveTab(0)}
        isDirty={formDirty}
        title="Müşteri Düzenle"
        maxWidth="w-[95vw] max-w-[1600px]"
        dirtyTone="primary"
      >
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="flex flex-col gap-6 text-left" noValidate autoComplete="off">
          <input type="hidden" {...register("id")} />

          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-neutral-900/60">
            {FORM_TABS.map((t, i) => {
              const Icon = t.icon;
              const active = activeTab === i;
              return (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => setActiveTab(i)}
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all ${
                    active
                      ? "bg-white text-slate-900 shadow-sm dark:bg-neutral-700 dark:text-white"
                      : "text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.label}</span>
                  <span className="sm:hidden">{i + 1}</span>
                </button>
              );
            })}
          </div>

          <section className={activeTab === 0 ? "grid grid-cols-1 gap-5 sm:grid-cols-2" : "hidden"}>
            <label className="sm:col-span-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Firma Adı *
              <input
                {...companyReg}
                maxLength={100}
                onChange={e => {
                  applyAutoFormat(e, "UPPERCASE");
                  companyReg.onChange(e);
                }}
                className={`mt-1.5 uppercase ${inputCls} ${errors.companyName ? "border-red-400 focus:border-red-500" : ""}`}
              />
              {errors.companyName && <p className={errorCls}>{errors.companyName.message}</p>}
            </label>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Sektör
              <input {...register("sector", { onChange: e => applyAutoFormat(e, "TITLECASE") })} placeholder="Örn. Savunma Sanayi" maxLength={50} className={`mt-1.5 ${inputCls}`} />
              {errors.sector && <p className={errorCls}>{errors.sector.message}</p>}
            </label>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Durum
              <select {...register("status")} className={`mt-1.5 ${inputCls}`}>
                {CUSTOMER_STATUS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              {errors.status && <p className={errorCls}>{errors.status.message}</p>}
            </label>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Segment
              <select {...register("segment")} className={`mt-1.5 ${inputCls}`}>
                <option value="">—</option>
                {CUSTOMER_SEGMENT.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              {errors.segment && <p className={errorCls}>{errors.segment.message}</p>}
            </label>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Vergi Dairesi
              <input {...register("taxOffice", { onChange: e => applyAutoFormat(e, "UPPERCASE") })} placeholder="Örn. Merkez V.D." maxLength={50} className={`mt-1.5 uppercase ${inputCls}`} />
              {errors.taxOffice && <p className={errorCls}>{errors.taxOffice.message}</p>}
            </label>

            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Vergi No
              <div className="mt-1.5 flex gap-2">
                <input
                  {...taxReg}
                  placeholder="10 veya 11 hane"
                  maxLength={11}
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 11);
                    taxReg.onChange(e);
                  }}
                  className={`flex-1 ${inputCls} ${errors.taxNumber ? "border-red-400 focus:border-red-500" : ""}`}
                />
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center justify-center rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-400 cursor-not-allowed dark:bg-white/5 dark:text-zinc-500"
                >
                  Sorgula
                </button>
              </div>
              {errors.taxNumber && <p className={errorCls}>{errors.taxNumber.message}</p>}
            </div>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Şirket Türü
              <select {...register("companyType")} className={`mt-1.5 ${inputCls}`}>
                <CompanyTypeOptions />
              </select>
              {errors.companyType && <p className={errorCls}>{errors.companyType.message}</p>}
            </label>

            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Firma Telefonu
                <Controller control={control} name="phone" render={({ field }) => <PhoneInput ariaLabel="Firma" value={field.value} onChange={field.onChange} invalid={!!errors.phone} />} />
                {errors.phone && <p className={errorCls}>{errors.phone.message}</p>}
              </div>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Firma E-postası
              <input type="email" {...register("email")} placeholder="Örn. info@firma.com" maxLength={254} className={`mt-1.5 ${inputCls}`} />
              {errors.email && <p className={errorCls}>{errors.email.message}</p>}
            </label>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 relative sm:col-span-2">
              Fatura Adresi
              <textarea {...register("billingAddress")} rows={3} placeholder="Açık adres..." maxLength={250} className={`mt-1.5 ${inputCls}`} />
              <div className="text-right text-[10px] text-zinc-400 mt-1">
                Kalan: {250 - (watchBillingAddress?.length || 0)}
              </div>
              {errors.billingAddress && <p className={errorCls}>{errors.billingAddress.message}</p>}
            </label>

            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 relative sm:col-span-2">
              Sevk Adresi
              <textarea {...register("shippingAddress")} rows={3} placeholder="Açık adres..." maxLength={250} className={`mt-1.5 ${inputCls}`} />
              <div className="text-right text-[10px] text-zinc-400 mt-1">
                Kalan: {250 - (watchShippingAddress?.length || 0)}
              </div>
              {errors.shippingAddress && <p className={errorCls}>{errors.shippingAddress.message}</p>}
            </label>
          </section>

          <section className={activeTab === 1 ? "" : "hidden"}>
            <div className="bg-slate-50/50 dark:bg-neutral-900/30 border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Yetkili Kişiler (En Fazla {MAX_CONTACTS})
                  <span className="ml-1.5 font-normal text-slate-400 dark:text-slate-500">{contacts.length}/{MAX_CONTACTS}</span>
                </span>
                <button
                  type="button"
                  disabled={contacts.length >= MAX_CONTACTS}
                  title={contacts.length >= MAX_CONTACTS ? `En fazla ${MAX_CONTACTS} yetkili eklenebilir.` : undefined}
                  onClick={() => { setContacts([...contacts, { name: "", title: "", phone: "", landline: "", extension: "", email: "" }]); setContactsDirty(true); }}
                  className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-semibold flex items-center gap-1 bg-white dark:bg-neutral-800 px-2 py-1 rounded-md shadow-sm border border-slate-200 dark:border-neutral-700 transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-blue-600"
                >
                  <Plus className="h-3.5 w-3.5" /> Yeni Yetkili Ekle
                </button>
              </div>
              <div className="max-h-[500px] space-y-4 overflow-y-auto pr-1">
                {contacts.map((contact, index) => (
                  <div key={index} className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative p-4 rounded-xl border border-slate-200 bg-white dark:border-neutral-700 dark:bg-neutral-800/50">
                    {index > 0 && (
                      <button type="button" onClick={() => { setContacts(contacts.filter((_, i) => i !== index)); setContactsDirty(true); }} className="absolute top-3 right-3 text-red-500 hover:text-red-600 transition-colors p-1 bg-slate-50 dark:bg-neutral-800 rounded-md border border-slate-200 dark:border-neutral-700 shadow-sm">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Ad Soyad {index === 0 && "*"}
                      <input type="text" value={contact.name} maxLength={100} onChange={e => { applyAutoFormat(e, "TITLECASE"); const newC = [...contacts]; newC[index].name = e.target.value; setContacts(newC); setContactsDirty(true); }} className={`mt-1.5 ${inputCls}`} placeholder="Yetkili Adı" />
                    </label>
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Unvan
                      <input type="text" value={contact.title} maxLength={50} onChange={e => { applyAutoFormat(e, "TITLECASE"); const newC = [...contacts]; newC[index].title = e.target.value; setContacts(newC); setContactsDirty(true); }} className={`mt-1.5 ${inputCls}`} placeholder="Örn. Satın Alma Müdürü" />
                    </label>
                    <div className="sm:col-span-2 grid grid-cols-1 xl:grid-cols-2 gap-3">
                      <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Cep Telefonu
                        <PhoneInput ariaLabel="Cep" value={contact.phone} onChange={v => { const newC = [...contacts]; newC[index].phone = v; setContacts(newC); setContactsDirty(true); }} />
                      </div>
                      <div className="flex gap-2">
                        <div className="flex-1 min-w-0 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Sabit Tel.
                          <PhoneInput ariaLabel="Sabit" value={contact.landline} onChange={v => { const newC = [...contacts]; newC[index].landline = v; setContacts(newC); setContactsDirty(true); }} />
                        </div>
                        <label className="w-16 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Dahili
                          <input type="text" value={contact.extension} onChange={e => { const newC = [...contacts]; newC[index].extension = e.target.value.replace(/\D/g, "").slice(0, 5); setContacts(newC); setContactsDirty(true); }} maxLength={5} className={`mt-1.5 ${inputCls} px-2 text-center`} placeholder="123" />
                        </label>
                      </div>
                    </div>
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      E-posta
                      <input type="email" value={contact.email} maxLength={254} onChange={e => { applyAutoFormat(e, "LOWERCASE"); const newC = [...contacts]; newC[index].email = e.target.value; setContacts(newC); setContactsDirty(true); }} className={`mt-1.5 ${inputCls}`} placeholder="ornek@firma.com" />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className={activeTab === 2 ? "grid grid-cols-1 gap-5 sm:grid-cols-2" : "hidden"}>
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Vade Tipi
              <select {...register("paymentTermType")} className={`mt-1.5 ${inputCls}`}>
                <option value="STANDART">Standart Vade (Gün)</option>
                <option value="AY_SONU">Ay Sonu Anlaşması</option>
                <option value="AY_HAFTA">Ay + Hafta + Gün</option>
                <option value="PESIN">Peşin Ödeme</option>
              </select>
            </label>
            {paymentTermType === "STANDART" && (
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Vade (Gün)
                <input {...register("paymentTermDays", { valueAsNumber: true })} type="number" min="0" max="365" className={`mt-1.5 ${inputCls} ${errors.paymentTermDays ? "border-red-400 focus:border-red-500" : ""}`} />
                {errors.paymentTermDays && <p className={errorCls}>{errors.paymentTermDays.message}</p>}
              </label>
            )}
            {paymentTermType === "AY_SONU" && (
              <PaymentTermDayInput
                register={register}
                setValue={setValue}
                error={errors.paymentTermDayOfMonth}
                inputCls={inputCls}
                errorCls={errorCls}
              />
            )}
            {paymentTermType === "AY_SONU" && (
              <div className="sm:col-span-2">
                <PaymentTermCallout party="customer" dayOfMonth={paymentTermDayOfMonth} />
              </div>
            )}
            {paymentTermType === "AY_HAFTA" && (
              <PaymentTermMonthWeekDayInputs
                register={register}
                errors={errors}
                inputCls={inputCls}
                errorCls={errorCls}
                party="customer"
                months={paymentTermMonths}
                week={paymentTermWeek}
                weekday={paymentTermWeekday}
              />
            )}
            <BankAccountsEditor accounts={bankAccounts} onChange={setBankAccounts} />

            <label className="sm:col-span-2 flex items-start gap-3 rounded-lg border border-slate-200 p-3 dark:border-neutral-800">
              <input type="checkbox" {...register("isExport")} className="mt-0.5 h-4 w-4 accent-blue-600" />
              <span className="text-xs">
                <span className="font-medium text-zinc-700 dark:text-zinc-200">
                  Yurtdışı müşteri (ihracat)
                </span>
                <span className="mt-0.5 block text-zinc-500 dark:text-zinc-400">
                  İşaretlenirse bu müşteriye kesilen satış faturasının muhasebe fişi
                  <strong> 601 Yurtdışı Satışlar</strong>&apos;a yazılır; işaretli değilse
                  600 Yurtiçi Satışlar&apos;a.
                </span>
              </span>
            </label>
          </section>

          <section className={activeTab === 3 ? "" : "hidden"}>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Notlar
              <textarea {...register("notes")} rows={4} placeholder="Firma ile ilgili ek bilgiler..." maxLength={500} className={`mt-1.5 ${inputCls}`} />
              <div className="text-right text-[10px] text-zinc-400 mt-1">
                Kalan: {500 - watchNotes.length}
              </div>
              {errors.notes && <p className={errorCls}>{errors.notes.message}</p>}
            </label>
            <HazirNotlar value={watchNotes} onChange={(v) => setValue("notes", v, { shouldDirty: true })} />
          </section>

          <div className="mt-2 flex justify-end gap-3 border-t border-slate-200 pt-5 dark:border-neutral-800">
            <button type="button" onClick={() => void closeModal()} className="erp-btn-secondary">
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-blue-600 px-8 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-60"
            >
              {pending ? "Güncelleniyor..." : "Güncelle"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
