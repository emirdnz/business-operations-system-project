import React from "react";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import DealContactsPicker, { type DealContactValue } from "@/components/DealContactsPicker";
import { CURRENCIES } from "@/lib/constants";
import { type CariPartyOption } from "@/lib/quote-party";
import { ERP_FIELD } from "@/lib/ui-classes";

const labelCls = "text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-col gap-1.5";

type PartyPickerProps = {
  parties: CariPartyOption[];
  partyKey: string;
  selectedParty: CariPartyOption | null;
  onPartyChange: (key: string, party: CariPartyOption | null) => void;
  dealContacts: DealContactValue[];
  onDealContactsChange: (val: DealContactValue[]) => void;
  currency: string;
  onCurrencyChange: (val: string) => void;
};

export default function PartyPicker({
  parties,
  partyKey,
  selectedParty,
  onPartyChange,
  dealContacts,
  onDealContactsChange,
  currency,
  onCurrencyChange,
}: PartyPickerProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
      <label className="text-xs font-medium text-slate-500 sm:col-span-4">
        Cari (Müşteri / Tedarikçi) *
        <div className="mt-1">
          <SearchableCariSelect
            parties={parties}
            value={partyKey}
            onChange={onPartyChange}
            inputClassName={ERP_FIELD}
          />
        </div>
      </label>
      <div className="sm:col-span-6">
        <DealContactsPicker
          contacts={selectedParty?.contacts ?? []}
          value={dealContacts}
          onChange={onDealContactsChange}
        />
      </div>
      <label className={`${labelCls} sm:col-span-2`}>
        Para Birimi
        <select
          name="currency"
          value={currency}
          onChange={(e) => onCurrencyChange(e.target.value)}
          className={`mt-1 ${ERP_FIELD}`}
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
