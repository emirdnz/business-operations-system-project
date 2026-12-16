"use client";

import { useState } from "react";
import { Clock, Mail, FileText, MessageCircle, Package, Users, Plus, Star, Phone, User, Info } from "lucide-react";
import ActivityDetailRenderer from "@/components/crm/ActivityDetailRenderer";
import { fmtMoney } from "@/lib/money";
import { finMethod } from "@/lib/constants";
import ActivityForm from "./ActivityForm";
import ContactsFormModal from "./ContactsFormModal";
import { formatPhone, phoneTelHref } from "@/lib/phone";

const TYPE_ICON: Record<string, typeof Clock> = {
  GORUSME: Clock,
  TEKLIF: FileText,
  SIPARIS: Package,
  EMAIL: Mail,
  WHATSAPP: MessageCircle,
  CIZIM: FileText,
  NOT: Clock,
};

function fmt(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(d));
}

function typeBadgeColor(type: string) {
  switch (type) {
    case "TEKLIF": return "bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 border border-amber-100/50 dark:border-amber-900/30";
    case "SIPARIS": return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-100/50 dark:border-emerald-900/30";
    case "GORUSME": return "bg-sky-50 text-sky-700 dark:bg-sky-950/20 dark:text-sky-400 border border-sky-100/50 dark:border-sky-900/30";
    case "NOT": return "bg-slate-50 text-slate-700 dark:bg-neutral-900 dark:text-slate-400 border border-slate-100 dark:border-slate-800";
    case "EMAIL": return "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-900/30";
    case "WHATSAPP": return "bg-green-50 text-green-700 dark:bg-green-950/20 dark:text-green-400 border border-green-100/50 dark:border-green-900/30";
    default: return "bg-slate-50 text-slate-700 dark:bg-neutral-900 dark:text-slate-400 border border-slate-100 dark:border-slate-800";
  }
}

export default function CustomerCRMClient({ 
  entityId, 
  isSupplier, 
  timeline,
  contacts,
  financialMovements = [],
  bakiye,
}: { 
  entityId: string;
  isSupplier: boolean;
  timeline: any[];
  contacts: any[];
  financialMovements?: any[];
  bakiye: { yazi: string; yon: 1 | 0 | -1; giris: string; cikis: string };
}) {
  const [activeTab, setActiveTab] = useState<"TIMELINE" | "CONTACTS" | "FINANS">("TIMELINE");
  const [filterType, setFilterType] = useState<string>("ALL");

  const filteredTimeline = filterType === "ALL" 
    ? timeline 
    : timeline.filter(t => t.type === filterType);

  const filterOptions = ["ALL", "GORUSME", "TEKLIF", "SIPARIS", "EMAIL", "WHATSAPP", "CIZIM", "NOT"];

  return (
    <>
      <div className="mb-6 flex gap-4 border-b border-slate-200 dark:border-slate-800">
        <button 
          onClick={() => setActiveTab("TIMELINE")}
          className={`pb-3 font-medium transition-colors text-sm ${activeTab === "TIMELINE" ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-500" : "border-b-2 border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"}`}
        >
          Aktivite & Zaman Tüneli
        </button>
        <button 
          onClick={() => setActiveTab("CONTACTS")}
          className={`pb-3 font-medium transition-colors text-sm ${activeTab === "CONTACTS" ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-500" : "border-b-2 border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"}`}
        >
          Yetkililer ({contacts.length})
        </button>
        <button 
          onClick={() => setActiveTab("FINANS")}
          className={`pb-3 font-medium transition-colors text-sm ${activeTab === "FINANS" ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-500" : "border-b-2 border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"}`}
        >
          Finansal Hareketler
        </button>
      </div>

      {activeTab === "TIMELINE" && (
        <>
          <section className="mb-6">
            <ActivityForm customerId={!isSupplier ? entityId : undefined} supplierId={isSupplier ? entityId : undefined} />
          </section>

          <section className="erp-card rounded-2xl p-6">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Aktivite Geçmişi</h2>
              <div className="flex flex-wrap gap-2">
                {filterOptions.map(opt => (
                  <button
                    key={opt}
                    onClick={() => setFilterType(opt)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                      filterType === opt 
                        ? "bg-blue-600 text-white shadow-sm" 
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-neutral-900 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {opt === "ALL" ? "Tümü" : opt}
                  </button>
                ))}
              </div>
            </div>

            {filteredTimeline.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-neutral-800">
                <Clock className="mb-3 h-8 w-8 text-slate-400" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Bu kategoriye ait aktivite kaydı bulunamadı</p>
                <p className="mt-1 text-xs text-slate-500">Farklı bir filtre seçebilir veya yeni bir etkileşim ekleyebilirsiniz.</p>
              </div>
            ) : (
              <ol className="relative flex flex-col gap-5">
                {filteredTimeline.map((ev) => {
                  const Icon = TYPE_ICON[ev.type] ?? Clock;
                  return (
                    <li key={ev.id} className="relative pl-8">
                      <span className="absolute left-[11px] top-9 bottom-[-1.25rem] w-0.5 bg-[var(--color-panel-border)]" />
                      <span className="absolute -left-[5px] top-1 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-panel)] text-blue-600 shadow-sm border border-[var(--color-panel-border)] ring-4 ring-[var(--color-bg-page)] dark:text-blue-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="erp-card rounded-xl p-4 transition hover:border-sky-200 dark:hover:border-sky-800/50">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${typeBadgeColor(ev.type)}`}>
                            {ev.type}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {ev.createdByName && (
                              <>
                                <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                  {ev.createdByName} tarafından
                                </span>
                                <span className="text-slate-300 dark:text-slate-700 text-[10px]">·</span>
                              </>
                            )}
                            <time className="text-[11px] text-slate-400 dark:text-slate-500">
                              {fmt(ev.at)}
                            </time>
                          </div>
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-slate-800 dark:text-neutral-200">
                          {ev.title}
                        </h4>
                        {ev.detail && <ActivityDetailRenderer detail={ev.detail} />}
                        {"reminderDate" in ev && ev.reminderDate && (
                          <div className="mt-3 flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 px-2.5 py-1 rounded-lg w-fit">
                            <Clock className="h-3.5 w-3.5" />
                            <span>Hatırlatma: {fmt(ev.reminderDate)}</span>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}

      {activeTab === "CONTACTS" && (
        <section className="erp-card rounded-2xl p-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Yetkililer</h2>
            <ContactsFormModal customerId={!isSupplier ? entityId : undefined} supplierId={isSupplier ? entityId : undefined} />
          </div>

          {contacts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-neutral-800">
              <Users className="mb-3 h-8 w-8 text-slate-400" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Henüz yetkili eklenmemiş</p>
              <p className="mt-1 text-xs text-slate-500">Bu cari için birden fazla yetkili oluşturabilirsiniz.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex flex-col erp-card rounded-xl p-4"
                >
                  <div className="flex flex-col gap-1 border-b border-slate-100 pb-3 mb-3 dark:border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-slate-400" />
                        <span className="font-semibold text-slate-800 dark:text-zinc-100">
                          {contact.name}
                        </span>
                      </div>
                      {contact.isDefault && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">
                          Varsayılan
                        </span>
                      )}
                    </div>
                    {contact.title && (
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Info className="h-3.5 w-3.5" />
                        {contact.title}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    {contact.phone && (
                      <a
                        href={`tel:${phoneTelHref(contact.phone)}`}
                        className="flex items-center gap-1.5 text-sm text-slate-600 transition hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span className="font-medium text-xs text-slate-400 mr-1">Cep:</span> {formatPhone(contact.phone)}
                      </a>
                    )}
                    {contact.landline && (
                      <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                        <Phone className="h-3.5 w-3.5" />
                        <span className="font-medium text-xs text-slate-400 mr-1">Sabit:</span> {formatPhone(contact.landline)}
                        {contact.extension && (
                          <span className="ml-1 text-xs text-slate-500 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded">Dahili: {contact.extension}</span>
                        )}
                      </div>
                    )}
                    {contact.email && (
                      <a
                        href={`mailto:${contact.email}`}
                        className="flex items-center gap-1.5 text-sm text-slate-600 transition hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {contact.email}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "FINANS" && (
        <section className="erp-card rounded-2xl p-6">
          <div className="mb-6 flex flex-col gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Cari Bakiye Özeti</h2>
            <div className="flex gap-4">
              <div className="flex-1 rounded-xl bg-slate-50 p-4 dark:bg-neutral-800/50">
                <p className="text-xs text-slate-500">Net Bakiye (Cari)</p>
                <p className={`text-xl font-bold ${bakiye.yon === 0 ? "text-slate-700 dark:text-slate-300" : (bakiye.yon === 1) !== isSupplier ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {bakiye.yazi}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {bakiye.yon === 0 ? "Bakiye yok" : (bakiye.yon === 1) !== isSupplier ? "Bize borçlu" : "Biz borçluyuz"}
                </p>
              </div>
              <div className="flex-1 rounded-xl bg-slate-50 p-4 dark:bg-neutral-800/50">
                <p className="text-xs text-slate-500">Toplam Giriş (Gelir)</p>
                <p className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">{bakiye.giris}</p>
              </div>
              <div className="flex-1 rounded-xl bg-slate-50 p-4 dark:bg-neutral-800/50">
                <p className="text-xs text-slate-500">Toplam Çıkış (Gider)</p>
                <p className="text-lg font-semibold text-rose-600 dark:text-rose-400">{bakiye.cikis}</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold text-slate-700 dark:text-slate-300">Hareket Dökümü (Ekstre)</h3>
            {financialMovements.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">Bu cariye ait herhangi bir finansal hareket bulunmamaktadır.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-700">
                    <tr>
                      <th className="whitespace-nowrap pb-3 pr-4">Tarih</th>
                      <th className="whitespace-nowrap pb-3 pr-4">İşlem Türü</th>
                      <th className="whitespace-nowrap pb-3 pr-4">Açıklama</th>
                      <th className="whitespace-nowrap pb-3 text-right">Tutar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {financialMovements.map(m => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-600 dark:text-slate-400">{new Intl.DateTimeFormat("tr-TR").format(new Date(m.date))}</td>
                        <td className="whitespace-nowrap py-3 pr-4">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                            m.direction === "GELIR" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                          }`}>
                            {finMethod(m.method).label} · {m.direction === "GELIR" ? "Giriş" : "Çıkış"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-700 dark:text-slate-300">{m.description || m.category || "-"}</td>
                        <td className={`py-3 text-right font-medium ${m.direction === "GELIR" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                          {m.direction === "GELIR" ? "+" : "-"}{fmtMoney(Number(m.amount), m.currency || "TRY")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function PhoneIcon(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
    </svg>
  );
}

function MailIcon(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="16" x="2" y="4" rx="2"/>
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
    </svg>
  );
}
