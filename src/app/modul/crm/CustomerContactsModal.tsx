"use client";

import { useModalState } from "@/hooks/useModalState";
import { Users, Phone, Smartphone, Mail, User, Briefcase, type LucideIcon } from "lucide-react";
import Modal from "@/components/Modal";
import { Badge } from "@/components/Badge";
import { formatPhone } from "@/lib/phone";

const CHANNEL_TONE = {
  cep: {
    label:
      "bg-sky-100 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25",
    value:
      "bg-sky-100 text-sky-900 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-100 dark:ring-sky-400/25",
  },
  sabit: {
    label:
      "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-white/[0.08] dark:text-zinc-300 dark:ring-white/15",
    value:
      "bg-zinc-100 text-zinc-800 ring-zinc-200 dark:bg-white/[0.08] dark:text-zinc-100 dark:ring-white/15",
  },
  eposta: {
    label:
      "bg-[#e1cd5b]/25 text-amber-800 ring-[#e1cd5b]/50 dark:bg-[#e1cd5b]/15 dark:text-[#e1cd5b] dark:ring-[#e1cd5b]/30",
    value:
      "bg-[#e1cd5b]/25 text-amber-900 ring-[#e1cd5b]/50 dark:bg-[#e1cd5b]/15 dark:text-white dark:ring-[#e1cd5b]/30",
  },
} as const;

type ChannelTone = keyof typeof CHANNEL_TONE;

function ContactRow({
  icon: Icon,
  label,
  value,
  tone,
  numeric = false,
  extension,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: ChannelTone;
  numeric?: boolean;
  extension?: string | null;
}) {
  const t = CHANNEL_TONE[tone];
  return (
    <>
      <span
        className={`inline-flex w-[5.6rem] shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${t.label}`}
      >
        <Icon className="h-3 w-3 shrink-0" />
        {label}
      </span>
      <span
        className={`min-w-0 truncate rounded-md px-2 py-1 text-sm font-medium ring-1 ring-inset ${t.value} ${numeric ? "tabular-nums" : ""}`}
      >
        {value}
      </span>
      {extension && (
        <span
          className={`shrink-0 rounded-md px-1.5 py-1 text-[11px] font-medium tabular-nums ring-1 ring-inset ${t.value}`}
        >
          Dah. {extension}
        </span>
      )}
    </>
  );
}

interface CustomerContact {
  id: string;
  name: string;
  title?: string | null;
  phone?: string | null;
  landline?: string | null;
  extension?: string | null;
  email?: string | null;
  isDefault: boolean;
}

interface Props {
  customerName: string;
  contacts: CustomerContact[];
}

export default function CustomerContactsModal({ customerName, contacts }: Props) {
  const { openModal, modalProps } = useModalState();

  if (!contacts || contacts.length === 0) {
    return null;
  }

  const sortedContacts = [...contacts].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault),
  );

  return (
    <>
      <button
        onClick={openModal}
        title="Yetkilileri Gör"
        className="inline-flex items-center justify-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 transition hover:bg-zinc-200 dark:bg-white/5 dark:text-zinc-400 dark:hover:bg-white/10"
      >
        <Users className="h-3 w-3" />
        {contacts.length}
      </button>

      <Modal
        {...modalProps}
        title={`${customerName} - Yetkili Kişiler`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {sortedContacts.map((contact) => (
            <div
              key={contact.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between rounded-xl erp-card p-4 ${contact.isDefault ? "border-l-2 border-l-emerald-500" : ""}`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-zinc-400" />
                  <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                    {contact.name}
                  </span>
                  {contact.isDefault && (
                    <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">
                      Varsayılan
                    </Badge>
                  )}
                </div>
                {contact.title && (
                  <div className="flex items-center gap-2 text-sm text-zinc-500">
                    <Briefcase className="h-3.5 w-3.5" />
                    {contact.title}
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-col gap-0.5 sm:mt-0 sm:min-w-[16.5rem]">
                {contact.phone && (
                  <div className="-mx-1 flex items-center gap-2 rounded-lg px-1 py-0.5">
                    <ContactRow icon={Smartphone} label="Cep" value={formatPhone(contact.phone)} tone="cep" numeric />
                  </div>
                )}
                {contact.landline && (
                  <div className="-mx-1 flex items-center gap-2 rounded-lg px-1 py-0.5">
                    <ContactRow
                      icon={Phone}
                      label="Sabit"
                      value={formatPhone(contact.landline)}
                      tone="sabit"
                      numeric
                      extension={contact.extension}
                    />
                  </div>
                )}
                {contact.email && (
                  <div className="-mx-1 flex items-center gap-2 rounded-lg px-1 py-0.5">
                    <ContactRow icon={Mail} label="E-posta" value={contact.email} tone="eposta" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
