"use client";

import { useState } from "react";
import { User, Phone, Mail, Info, Hash } from "lucide-react";
import { crmFieldIsEmpty, formatCrmField } from "@/lib/crm-contact";
import { formatPhone } from "@/lib/phone";

interface CustomerContact {
  id: string;
  name: string;
  title?: string | null;
  phone?: string | null;
  landline?: string | null;
  extension?: string | null;
  email?: string | null;
  isDefault?: boolean;
}

interface Props {
  contacts: CustomerContact[];
  fallback: {
    contactName?: string | null;
    phone?: string | null;
    email?: string | null;
  };
}

function DetailBox({ label, value, icon, colSpan = "" }: { label: string, value: any, icon: React.ReactNode, colSpan?: string }) {
  const emptyCls = "text-slate-400 dark:text-zinc-500 italic";
  const isEmpty = crmFieldIsEmpty(value);
  return (
    <div className={`flex min-w-0 flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-4 transition-colors hover:bg-slate-50 dark:border-white/5 dark:bg-white/[0.02] dark:hover:bg-white/[0.04] ${colSpan}`}>
      <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
        <span className="text-sky-500/70 dark:text-sky-400/70">{icon}</span>
        {label}
      </span>
      <span className={`text-sm flex min-w-0 items-center gap-2 [overflow-wrap:anywhere] ${isEmpty ? emptyCls : "font-medium text-slate-900 dark:text-slate-100"}`}>
        {formatCrmField(value)}
      </span>
    </div>
  );
}

function toTitleCaseTr(str: string | null | undefined) {
  if (!str) return str;
  return str.toLocaleLowerCase('tr-TR').split(' ').map(word => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1)).join(' ');
}

export default function CustomerContactLayer({ contacts, fallback }: Props) {
  const resolvedContacts = contacts.length > 0 ? contacts : [
    {
      id: "fallback",
      name: fallback.contactName || "Belirtilmedi",
      phone: fallback.phone,
      email: fallback.email,
      isDefault: true,
    }
  ];

  const sorted = [...resolvedContacts].sort(
    (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)),
  );

  const [activeId, setActiveId] = useState(sorted[0]?.id);
  const activeContact = sorted.find((c) => c.id === activeId) || sorted[0];

  return (
    <div className="mb-8">
      <div className="mb-4 flex items-center gap-2">
        <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">Yetkili Bilgileri</h3>
        <div className="h-px flex-1 bg-slate-100 dark:bg-white/5"></div>
      </div>
      
      {sorted.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {sorted.map(c => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border ${
                activeId === c.id 
                  ? "bg-blue-50 text-blue-700 border-blue-200 shadow-sm dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20" 
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 dark:bg-zinc-900/50 dark:text-zinc-400 dark:border-white/10 dark:hover:bg-zinc-800"
              }`}
            >
              {toTitleCaseTr(c.name)} {c.isDefault && <span className="ml-1.5 text-[10px] uppercase font-bold text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded dark:bg-emerald-500/20 dark:text-emerald-400">Varsayılan</span>}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DetailBox label="Yetkili" value={toTitleCaseTr(activeContact.name)} icon={<User className="w-3.5 h-3.5" />} />
        <DetailBox label="Telefon" value={formatPhone(activeContact.phone)} icon={<Phone className="w-3.5 h-3.5" />} />
        <DetailBox label="E-posta" value={activeContact.email ? activeContact.email.replace(/İ/g, "I").toLowerCase() : activeContact.email } icon={<Mail className="w-3.5 h-3.5" />} />
        {activeContact.title && (
          <DetailBox label="Unvan" value={toTitleCaseTr(activeContact.title)} icon={<Info className="w-3.5 h-3.5" />} />
        )}
        {activeContact.landline && (
          <DetailBox label="Sabit Hat" value={formatPhone(activeContact.landline)} icon={<Phone className="w-3.5 h-3.5" />} />
        )}
        {activeContact.extension && (
          <DetailBox label="Dahili" value={activeContact.extension} icon={<Hash className="w-3.5 h-3.5" />} />
        )}
      </div>
    </div>
  );
}
