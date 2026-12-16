"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import NewVoucherForm from "./NewVoucherForm";
import type { CariPartyOption } from "@/lib/quote-party";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_CARD_PAD, ERP_HEADING } from "@/lib/ui-classes";

type HesapOpt = { kodu: string; adi: string };

export default function FislerClient({
  hesaplar,
  parties,
}: {
  hesaplar: HesapOpt[];
  parties: CariPartyOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`${ERP_BTN_PRIMARY} inline-flex items-center gap-1.5 text-xs`}
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni fiş
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={`${ERP_BTN_SECONDARY} inline-flex items-center gap-1.5 text-xs`}
          >
            <X className="h-3.5 w-3.5" />
            Formu kapat
          </button>
        )}
      </div>

      {open && (
        <div className={ERP_CARD_PAD}>
          <h2 className={`mb-3 text-sm font-semibold ${ERP_HEADING}`}>Yeni manuel fiş</h2>
          <NewVoucherForm
            hesaplar={hesaplar}
            parties={parties}
            onCreated={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        </div>
      )}
    </div>
  );
}
