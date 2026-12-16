import Link from "next/link";
import { ArrowLeft, Boxes, AlertTriangle, Recycle, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter, sharedScope } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { materialCategory, movementType } from "@/lib/constants";
import NewMaterialForm from "./NewMaterialForm";
import FormDraftRows from "@/components/FormDraftRows";
import MovementForm from "./MovementForm";
import ScrapSaleForm from "./ScrapSaleForm";
import UrgentPurchaseButton from "./UrgentPurchaseButton";
import EditMaterialModal from "./EditMaterialModal";
import DeleteMaterialButton from "./DeleteMaterialButton";
import { MovementsModal, ScrapsModal } from "./StockModals";
import { PageHeader } from "@/components/ui/PageHeader";
import StokTableClient from "./StokTableClient";
import { buildCariPartyList } from "@/lib/quote-party";
import ListFilter from "@/components/ListFilter";
import { param } from "@/lib/list-search";
import { MATERIAL_CATEGORY } from "@/lib/constants";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import {
  cariAnahtari,
  eslesmeleriGrupla,
  eslesmeOzetle,
  gorunenHammadde,
  stokEksiMi,
  stokKritikMi,
  stokSuz,
} from "@/lib/stok-liste";

export const dynamic = "force-dynamic";

import { moneyNum } from "@/lib/money";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(d);
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

export default async function StokPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const session = await getSession();
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const [materials, movements, scraps, suppliers, orders, customers, eslesmeKayitlari] = await Promise.all([
    prisma.material.findMany({
      where: { ...shared, deletedAt: null },
      orderBy: { code: "asc" },
    }),
    prisma.stockMovement.findMany({
      where: { isDemo: scope.isDemo },
      orderBy: { date: "desc" },
      take: 12,
      include: { material: { select: { name: true, code: true } } },
    }),
    prisma.scrapSale.findMany({ where: shared, orderBy: { date: "desc" }, take: 12 }),
    prisma.supplier.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, code: true, companyName: true } }),
    prisma.order.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, orderNo: true, customerId: true, customer: { select: { companyName: true } } } }),
    prisma.customer.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, code: true, companyName: true }, orderBy: { companyName: "asc" } }),
    prisma.customerPart.findMany({
      where: { material: { ...shared, deletedAt: null } },
      select: {
        id: true,
        materialId: true,
        customerId: true,
        supplierId: true,
        customerPartCode: true,
        customer: { select: { companyName: true, status: true } },
        supplier: { select: { companyName: true, status: true } },
      },
    }),
  ]);

  const eslesmeler = eslesmeleriGrupla(eslesmeKayitlari);

  const cariParties = buildCariPartyList(customers, suppliers);

  const materialOpts = materials.map((m) => ({ id: m.id, code: m.code, name: m.name, unit: m.unit }));
  const orderOpts = orders.map(o => ({ id: o.id, orderNo: o.orderNo, customerId: o.customerId, customerName: o.customer?.companyName || null }));
  const negative = materials.filter(stokEksiMi);
  const critical = materials.filter((m) => stokKritikMi(m) && !stokEksiMi(m));

  const hammaddeAdi = (v: string) => MATERIAL_TYPES.find((t) => t.value === v)?.label ?? v;
  const kategoriAdi = (v: string) => MATERIAL_CATEGORY.find((c) => c.value === v)?.label ?? v;
  const hammaddeler = [...new Set(materials.map(gorunenHammadde).filter((v): v is string => !!v))];
  const cariler = new Map<string, string>();
  for (const satirlar of eslesmeler.values()) {
    for (const s of satirlar) {
      const k = cariAnahtari(s.tur, s.cariId);
      if (!cariler.has(k)) cariler.set(k, s.tur === "TEDARIKCI" ? `${s.ad} · Tedarikçi` : s.ad);
    }
  }
  const secenek = (deger: string, gecerli: string[]) => (gecerli.includes(deger) ? deger : "");
  const suzgec = {
    q: param(sp.q),
    kategori: secenek(param(sp.kategori), MATERIAL_CATEGORY.map((c) => c.value)),
    hammadde: secenek(param(sp.hammadde), hammaddeler),
    durum: secenek(param(sp.durum), ["kritik", "yeterli", "sifir", "eksi"]),
    eslesme: secenek(param(sp.eslesme), ["var", "yok"]),
    cari: secenek(param(sp.cari), [...cariler.keys()]),
  };
  const filterActive = Object.values(suzgec).some(Boolean);
  const shown = filterActive
    ? stokSuz(materials, eslesmeler, suzgec, { hammadde: hammaddeAdi, kategori: kategoriAdi })
    : materials;
  const rows = shown.map((m) => ({ ...m, eslesme: eslesmeOzetle(eslesmeler.get(m.id)) }));

  const movementRows = movements.map((mv) => ({
    id: mv.id,
    type: mv.type,
    quantity: mv.quantity,
    unit: mv.unit,
    date: mv.date.toISOString(),
    material: mv.material,
  }));

  const scrapRows = scraps.map((s) => ({
    id: s.id,
    weightKg: s.weightKg,
    totalAmount: moneyNum(s.totalAmount),
    isOfficial: s.isOfficial,
    date: s.date.toISOString(),
  }));

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <PageHeader
        title="Hammadde & Stok"
        description={`${materials.length} kalem · ${critical.length} kritik` + (negative.length > 0 ? ` · ${negative.length} eksi stok` : "") + (filterActive ? ` · ${shown.length} gösteriliyor` : "")}
        icon={Boxes}
        backHref="/"
        backLabel="Genel Bakış"
        actions={
          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ScrapSaleForm parties={cariParties} />
              <MovementForm materials={materialOpts} parties={cariParties} orders={orderOpts} />
              <NewMaterialForm parties={cariParties} />
            </div>
            <Link href="/modul/stok/hareketler" className="text-sm font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300">
              Tüm Hareketler &rarr;
            </Link>
          </div>
        }
      />

      <div className="mb-6 flex items-center justify-end gap-3">
        <MovementsModal movements={movementRows} />
        <ScrapsModal scraps={scrapRows} />
      </div>

      {negative.length > 0 && (
        <div className="mb-3 flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-100 px-4 py-3 dark:border-rose-500/40 dark:bg-rose-500/15">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="text-sm text-rose-800 dark:text-rose-200">
            <strong className="font-semibold">Eksi stok — alış girişi eksik olabilir:</strong>{" "}
            {negative.slice(0, 8).map((m) => `${m.name} (${fmtNum(m.currentStock)} ${m.unit})`).join(", ")}
            {negative.length > 8 ? ` ve ${negative.length - 8} kart daha` : ""}
          </div>
        </div>
      )}

      {critical.length > 0 && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-900/30 dark:bg-rose-900/10">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500 dark:text-rose-400" />
          <div className="text-sm text-rose-700 dark:text-rose-300">
            <strong className="font-semibold text-rose-800 dark:text-rose-200">Kritik stok uyarısı:</strong>{" "}
            {critical.map((m) => `${m.name} (${fmtNum(m.currentStock)} ${m.unit})`).join(", ")}
          </div>
        </div>
      )}

      <div className="mb-10">
        <FormDraftRows kind="stok" as="liste" />
        <ListFilter
          q={suzgec.q}
          placeholder="Kod, ürün adı, carinin ürün kodu, hammadde, cari adı…"
          selects={[
            {
              name: "kategori",
              label: "Kategori",
              value: suzgec.kategori,
              options: MATERIAL_CATEGORY.map((c) => ({ value: c.value, label: c.label })),
            },
            {
              name: "hammadde",
              label: "Hammadde",
              value: suzgec.hammadde,
              options: hammaddeler.map((v) => ({ value: v, label: hammaddeAdi(v) })),
            },
            {
              name: "durum",
              label: "Stok",
              value: suzgec.durum,
              options: [
                { value: "kritik", label: "Kritik" },
                { value: "yeterli", label: "Yeterli" },
                { value: "sifir", label: "Sıfır" },
                { value: "eksi", label: "Eksi" },
              ],
            },
            {
              name: "eslesme",
              label: "Eşleşme",
              value: suzgec.eslesme,
              options: [
                { value: "var", label: "Eşleşmesi olan" },
                { value: "yok", label: "Eşleşmesi olmayan" },
              ],
            },
            {
              name: "cari",
              label: "Cari",
              value: suzgec.cari,
              options: [...cariler]
                .sort((a, b) => a[1].localeCompare(b[1], "tr"))
                .map(([value, label]) => ({ value, label })),
            },
          ]}
          resetHref="/modul/stok"
          active={filterActive}
        />
        <StokTableClient materials={rows} parties={cariParties} filtered={filterActive} />
      </div>
    </div>
  );
}
