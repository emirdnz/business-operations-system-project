"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { assignNextCariAccountCode, updateCariAccountCode } from "./actions";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD_SM, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export type CariRow = {
  id: string;
  code: string;
  companyName: string;
  accountCode: string | null;
  muhasebeKodu: string | null;
  giderHesapKodu?: string | null;
};

function RowEditor({
  row,
  partyType,
}: {
  row: CariRow;
  partyType: "MUSTERI" | "TEDARIKCI";
}) {
  const router = useRouter();
  const [code, setCode] = useState(row.accountCode || row.muhasebeKodu || "");
  const [giderKodu, setGiderKodu] = useState(row.giderHesapKodu || "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const isTedarikci = partyType === "TEDARIKCI";
  const missing = !row.accountCode && !row.muhasebeKodu;

  function save() {
    setError(null);
    const fd = new FormData();
    fd.set("partyType", partyType);
    fd.set("id", row.id);
    fd.set("accountCode", code);
    if (isTedarikci) fd.set("giderHesapKodu", giderKodu);
    startTransition(async () => {
      const res = await updateCariAccountCode(fd);
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  }

  function autoAssign() {
    setError(null);
    const fd = new FormData();
    fd.set("partyType", partyType);
    fd.set("id", row.id);
    startTransition(async () => {
      const res = await assignNextCariAccountCode(fd);
      if (!res.ok) setError(res.error);
      else {
        if (res.accountCode) setCode(res.accountCode);
        router.refresh();
      }
    });
  }

  return (
    <tr className={missing ? "bg-amber-50/50 dark:bg-amber-500/5" : undefined}>
      <td className="font-mono text-xs">{row.code}</td>
      <td className="font-medium">{row.companyName}</td>
      <td>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={partyType === "MUSTERI" ? "120.01.001" : "320.01.001"}
          className={`${ERP_FIELD_SM} min-w-[8rem] font-mono`}
          disabled={pending}
        />
        {error && <p className="mt-0.5 text-[11px] text-rose-600">{error}</p>}
      </td>
      {isTedarikci && (
        <td>
          <input
            value={giderKodu}
            onChange={(e) => setGiderKodu(e.target.value)}
            placeholder="150 / 770"
            title="Alış faturası muhasebeleştirilirken borç tarafına yazılacak hesap"
            className={`${ERP_FIELD_SM} min-w-[7rem] font-mono`}
            disabled={pending}
          />
        </td>
      )}
      <td className="text-right">
        <div className="inline-flex flex-wrap justify-end gap-1">
          {missing && (
            <button
              type="button"
              onClick={autoAssign}
              disabled={pending}
              className={`${ERP_BTN_SECONDARY} px-2 py-1 text-[11px] disabled:opacity-50`}
            >
              Otomatik
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={pending || !code.trim()}
            className={`${ERP_BTN_PRIMARY} px-2 py-1 text-[11px] disabled:opacity-50`}
          >
            Kaydet
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function CariEslemeClient({
  customers,
  suppliers,
}: {
  customers: CariRow[];
  suppliers: CariRow[];
}) {
  const customerMissing = customers.filter((c) => !c.accountCode && !c.muhasebeKodu).length;
  const supplierMissing = suppliers.filter((s) => !s.accountCode && !s.muhasebeKodu).length;

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Müşteriler · 120</h2>
          <p className={`text-[11px] ${ERP_MUTED}`}>
            {customers.length} kayıt
            {customerMissing > 0 ? ` · ${customerMissing} kodsuz` : ""}
          </p>
        </div>
        <div className={ERP_TABLE_WRAP}>
          <table className={ERP_TABLE}>
            <thead>
              <tr>
                <th>Kod</th>
                <th>Unvan</th>
                <th>Hesap kodu</th>
                <th className="text-right"> </th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <RowEditor key={c.id} row={c} partyType="MUSTERI" />
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={4} className={`py-8 text-center ${ERP_MUTED}`}>
                    Müşteri yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Tedarikçiler · 320</h2>
          <p className={`text-[11px] ${ERP_MUTED}`}>
            {suppliers.length} kayıt
            {supplierMissing > 0 ? ` · ${supplierMissing} kodsuz` : ""}
          </p>
        </div>
        <div className={ERP_TABLE_WRAP}>
          <table className={ERP_TABLE}>
            <thead>
              <tr>
                <th>Kod</th>
                <th>Unvan</th>
                <th>Hesap kodu</th>
                <th>Gider/stok hesabı</th>
                <th className="text-right"> </th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <RowEditor key={s.id} row={s} partyType="TEDARIKCI" />
              ))}
              {suppliers.length === 0 && (
                <tr>
                  <td colSpan={5} className={`py-8 text-center ${ERP_MUTED}`}>
                    Tedarikçi yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
