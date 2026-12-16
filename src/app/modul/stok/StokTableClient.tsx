"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, StickyNote, UserRound } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";
import { Badge } from "@/components/Badge";
import FloatingTip from "@/components/FloatingTip";
import { creatorDisplayName } from "@/lib/creator";
import UrgentPurchaseButton from "./UrgentPurchaseButton";
import EditMaterialModal from "./EditMaterialModal";
import DeleteMaterialButton from "./DeleteMaterialButton";
import { materialCategory } from "@/lib/constants";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import EslesenCariler from "./components/EslesenCariler";
import { stokEksiMi } from "@/lib/stok-liste";

function fmtNum(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

const fmtDateTime = (d: string | Date) =>
  new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(d));

function CreatorInfo({ row }: { row: any }) {
  const name = creatorDisplayName(row.createdByName);
  return (
    <FloatingTip
      icon={
        <UserRound
          aria-label={name ? `${name} oluşturdu` : "Oluşturan kaydı yok"}
          className="h-3.5 w-3.5 text-slate-400 transition hover:text-sky-600 dark:text-zinc-500 dark:hover:text-sky-400"
        />
      }
    >
      <span className="mb-1 block font-semibold text-white">{name ? `${name} oluşturdu` : "Oluşturan kaydı yok"}</span>
      <span className="block text-white/70">{fmtDateTime(row.createdAt)}</span>
      {!name && <span className="mt-1 block text-white/50">25 Kasım 2026'dan önce açılmış kart</span>}
    </FloatingTip>
  );
}

const rawMaterialLabels: Record<string, string> = Object.fromEntries(MATERIAL_TYPES.map((t) => [t.value, t.label]));

export default function StokTableClient({ materials, parties, filtered = false }: { materials: any[], parties: any[], filtered?: boolean }) {
  const columns: ColumnDef<any>[] = [
    {
      header: "Stok Kodu",
      accessorKey: "code",
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5">
          <Link href={`/modul/stok/${row.id}`} className="font-mono text-[13px] font-semibold text-slate-500 dark:text-zinc-400">
            {row.code}
          </Link>
          <CreatorInfo row={row} />
        </span>
      ),
    },
    {
      header: "Ürün Adı",
      accessorKey: "name",
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5">
          <Link href={`/modul/stok/${row.id}`} className="font-medium text-slate-800 dark:text-zinc-100 transition hover:text-sky-600 dark:hover:text-sky-400">
            {row.name}
          </Link>
          {row.notes && (
            <FloatingTip
              widthClass="w-[280px]"
              icon={<StickyNote aria-label="Not var" className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />}
            >
              {row.notes}
            </FloatingTip>
          )}
        </span>
      ),
    },
    {
      header: "Carinin Ürün Kodu",
      accessorKey: "partyProductCode",
      cell: (row) => (
        <span className="text-slate-600 dark:text-zinc-300">
          {row.partyProductCode || "—"}
        </span>
      ),
    },
    {
      header: "Hammadde",
      cell: (row) => {
        const showsRawMaterial = row.category === "URUN" || row.category === "HAMMADDE";
        const rawMatLabel = showsRawMaterial && row.rawMaterial ? (rawMaterialLabels[row.rawMaterial] || row.rawMaterial) : "—";
        return <span className="text-slate-600 dark:text-zinc-300 font-medium">{rawMatLabel}</span>;
      },
    },
    {
      header: "Kategori",
      cell: (row) => {
        const cat = materialCategory(row.category);
        return <Badge className={cat.badge}>{cat.label}</Badge>;
      },
    },
    {
      header: "Mevcut Stok",
      cell: (row) => {
        const isCritical = row.criticalLevel > 0 && row.currentStock <= row.criticalLevel;
        const isNegative = stokEksiMi(row);
        return (
          <>
            <span className={`font-semibold ${isCritical || isNegative ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-zinc-200"}`}>
              {fmtNum(row.currentStock)} {row.unit}
            </span>
            {(isNegative || isCritical) && (
              <span className="ml-2 text-[11px] font-medium text-rose-500 dark:text-rose-400">{isNegative ? "eksi stok!" : "kritik!"}</span>
            )}
          </>
        );
      },
    },
    {
      header: "Kritik Seviye",
      cell: (row) => <span className="text-slate-500 dark:text-zinc-400">{fmtNum(row.criticalLevel)} {row.unit}</span>,
      hiddenOnMobile: true,
    },
    {
      header: "Eşleşen Cariler",
      cell: (row) => <EslesenCariler materialId={row.id} materialName={row.name} ozet={row.eslesme} notes={row.notes} />,
      hiddenOnMobile: true,
    },
    {
      header: "İşlem",
      className: "text-right",
      cell: (row) => {
        const isCritical = row.criticalLevel > 0 && row.currentStock <= row.criticalLevel;
        return (
          <div className="flex items-center justify-end gap-1">
            <div className="mr-2">
              {isCritical ? (
                <UrgentPurchaseButton materialId={row.id} />
              ) : (
                <Link href={`/modul/stok/${row.id}`} title="Hareket geçmişi" className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400">
                  Geçmiş <ChevronRight className="h-3 w-3" />
                </Link>
              )}
            </div>
            <div className="flex items-center gap-1">
              <EditMaterialModal material={row} parties={parties} />
              <DeleteMaterialButton materialId={row.id} />
            </div>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={materials}
      emptyMessage={filtered ? "Aramaya uyan stok kartı yok." : "Henüz malzeme yok."}
      onRowClick={(row) => {
      }}
      renderMobileCard={(row) => {
        const cat = materialCategory(row.category);
        const isCritical = row.criticalLevel > 0 && row.currentStock <= row.criticalLevel;
        const isNegative = stokEksiMi(row);
        return (
          <div className={`rounded-xl border border-slate-200 p-4 shadow-sm transition-colors dark:border-white/[0.08] ${isCritical || isNegative ? "bg-rose-50 dark:bg-rose-950/20" : "bg-white dark:bg-zinc-900/50"}`}>
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <span className="mb-1 flex items-center gap-1.5">
                  <Link href={`/modul/stok/${row.id}`} className="font-mono text-xs font-semibold text-slate-500 dark:text-zinc-400">
                    {row.code}
                  </Link>
                  {row.createdByName && (
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                      · {creatorDisplayName(row.createdByName)} oluşturdu
                    </span>
                  )}
                </span>
                <Link href={`/modul/stok/${row.id}`} className="font-medium text-slate-800 dark:text-zinc-100">
                  {row.name}
                  {(row.category === "URUN" || row.category === "HAMMADDE") && row.rawMaterial && (
                    <span className="ml-1.5 text-xs text-slate-400 dark:text-zinc-500 font-normal">
                      ({rawMaterialLabels[row.rawMaterial] || row.rawMaterial})
                    </span>
                  )}
                </Link>
              </div>
              <Badge className={cat.badge}>{cat.label}</Badge>
            </div>
            
            {(row.partyProductCode || row.notes || row.eslesme?.musteri > 0 || row.eslesme?.tedarikci > 0) && (
              <div className="mb-3 flex flex-col gap-1 rounded-lg bg-slate-50 p-2.5 dark:bg-white/[0.02]">
                {row.partyProductCode && (
                  <div className="text-[11px]">
                    <span className="font-medium text-slate-500 dark:text-zinc-400">Müşteri Kodu:</span>{" "}
                    <span className="text-slate-700 dark:text-zinc-300">{row.partyProductCode}</span>
                  </div>
                )}
                {(row.eslesme?.musteri > 0 || row.eslesme?.tedarikci > 0) && (
                  <div className="text-[11px]">
                    <span className="font-medium text-slate-500 dark:text-zinc-400">Eşleşen Cariler:</span>{" "}
                    <EslesenCariler materialId={row.id} materialName={row.name} ozet={row.eslesme} notes={row.notes} />
                  </div>
                )}
                {row.notes && (
                  <div className="text-[11px]">
                    <span className="font-medium text-slate-500 dark:text-zinc-400">Notlar:</span>{" "}
                    <span className="text-slate-700 dark:text-zinc-300">{row.notes}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between items-end">
              <div>
                <p className="text-xs text-slate-500 mb-1">Stok:</p>
                <span className={`font-semibold ${isCritical || isNegative ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-zinc-200"}`}>
                  {fmtNum(row.currentStock)} {row.unit}
                </span>
                {(isNegative || isCritical) && (
                  <span className="ml-2 text-[11px] font-medium text-rose-500 dark:text-rose-400">{isNegative ? "eksi stok!" : "kritik!"}</span>
                )}
              </div>
              <div className="flex gap-1">
                <EditMaterialModal material={row} parties={parties} />
                <DeleteMaterialButton materialId={row.id} />
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}
