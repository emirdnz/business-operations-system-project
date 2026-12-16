import Link from "next/link";
import { ArrowLeft, Calculator, AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sharedScope } from "@/lib/demo-scope";
import NewBomForm from "./NewBomForm";
import MrpCalculator, { type BomData } from "./MrpCalculator";
import BomList from "./BomList";
import { resolveLatestQtyRevision } from "@/lib/order-revision";
import { getCostCalculationSettings } from "@/lib/cost-settings";

export const dynamic = "force-dynamic";

export default async function MrpBomPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const session = await getSession();
  const params = await searchParams;
  const orderIdParam = typeof params.orderId === 'string' ? params.orderId : undefined;
  const shared = sharedScope(session);
  const [costParams, boms, materials, orders] = await Promise.all([
    getCostCalculationSettings(),
    prisma.bom.findMany({
      where: { ...shared },
      orderBy: { createdAt: "desc" },
      include: {
        components: { include: { material: { select: { id: true, name: true, unit: true, currentStock: true, barLengthMm: true } } } },
        order: { select: { id: true, orderNo: true, historyJson: true, customer: { select: { companyName: true } }, supplier: { select: { companyName: true } }, items: { select: { quantity: true, description: true } } } }
      },
    }),
    prisma.material.findMany({
      where: { category: { in: ["HAMMADDE", "SARF", "YARI_MAMUL"] }, ...shared, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, unit: true, currentStock: true, barLengthMm: true },
    }),
    prisma.order.findMany({
      where: { status: { in: ["ALINDI", "URETIMDE"] }, ...shared },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNo: true,
        boms: { 
          where: { deletedAt: null },
          select: { productName: true } 
        },
        items: {
          select: {
            id: true,
            description: true,
            quantity: true,
            materialType: true,
            productCode: true,
          }
        },
        quote: {
          select: {
            items: {
              select: {
                description: true,
                partLength: true,
                cuttingAllowanceMm: true,
                platingCost: true,
              }
            }
          }
        }
      },
    }),
  ]);

  const norm = (v: string) =>
    v.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");

  const nameMatches = (a: string, b: string) => {
    const l = norm(a);
    const r = norm(b);
    return !!l && !!r && (l.includes(r) || r.includes(l));
  };

  const bomData: BomData[] = boms.filter(b => !b.deletedAt).map((b) => {
    let orderQty: number | null = null;
    let qtyBelirsiz = false;
    let revisionSummary: string | null = null;
    if (b.order) {
      const items = b.order.items;
      const exact = items.filter((it) => norm(it.description) === norm(b.productName));
      const fuzzy = items.filter((it) => nameMatches(b.productName, it.description));
      const matched = exact.length === 1 ? exact[0] : fuzzy.length === 1 ? fuzzy[0] : null;

      if (matched) {
        orderQty = matched.quantity;
      } else if (items.length === 1) {
        orderQty = items[0].quantity;
      } else {
        orderQty = null;
        qtyBelirsiz = true;
      }

      const revision = resolveLatestQtyRevision(b.order.historyJson);
      revisionSummary = revision ? revision.summary : null;
    }
    return {
      id: b.id,
      code: b.code,
      productName: b.productName,
      outputQty: b.outputQty,
      orderNo: b.order?.orderNo ?? null,
      orderQty,
      qtyBelirsiz,
      revisionSummary,
      components: b.components.map((c) => ({
        materialId: c.material.id,
        materialName: c.material.name,
        unit: c.material.unit,
        quantityPer: c.quantityPer,
        currentStock: c.material.currentStock,
        barLengthMm: c.material.barLengthMm ?? costParams.defaultBarLengthMm,
      })),
    };
  });

  const ordersWithPartLength = orders
    .map(o => {
      const existingBomNames = o.boms.map(b => b.productName);
      
      const pendingItems = o.items.filter(it => {
        const expectedProductName = `${it.productCode ? `${it.productCode} — ` : ""}${it.description}`;
        return !existingBomNames.includes(expectedProductName);
      });
      
      return {
        id: o.id,
        orderNo: o.orderNo,
        items: pendingItems.map(it => {
          const qItem = o.quote?.items.find(qi => {
            const expectedDesc = (qi.platingCost ?? 0) > 0 ? `${qi.description} - kaplama dahil` : qi.description;
            return expectedDesc === it.description;
          });
          return {
            ...it,
            partLength: qItem?.partLength || 0,
            cuttingAllowanceMm: qItem?.cuttingAllowanceMm ?? null,
          };
        })
      };
    })
    .filter(o => o.items.length > 0);

  return (
    <div className="mx-auto max-w-6xl px-8 py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-zinc-100">
            <Calculator className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">Hammadde İhtiyaç Planlaması (MRP) & Ürün Reçetesi (BOM)</h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">{boms.length} ürün reçetesi · otomatik malzeme ihtiyaç hesabı</p>
          </div>
        </div>
        <NewBomForm materials={materials} orders={ordersWithPartLength} initialOrderId={orderIdParam} initialOpen={!!orderIdParam} defaultCuttingAllowanceMm={costParams.cuttingAllowanceMm} defaultBarLengthMm={costParams.defaultBarLengthMm} defaultChuckWasteMm={costParams.barSafetyMarginMm} />
      </header>

      {ordersWithPartLength.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-500 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-400">Reçetesi Eksik Sipariş Kalemleri Var</h3>
              <div className="mt-1 text-sm text-amber-700 dark:text-amber-500/80">
                Aşağıdaki siparişler için üretime başlanabilmesi adına ürün reçetesi (BOM) oluşturmanız gerekmektedir:
                <ul className="mt-2 list-disc pl-5 space-y-1">
                  {ordersWithPartLength.map(o => (
                    <li key={o.id}>
                      <span className="font-medium">{o.orderNo}</span>: {o.items.map(it => `${it.productCode ? `${it.productCode} — ` : ""}${it.description}`).join(", ")}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mb-8">
        <MrpCalculator boms={bomData} barSafetyMarginMm={costParams.barSafetyMarginMm} />
      </div>

      <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-zinc-100">Ürün Reçeteleri</h2>
      <BomList boms={boms} orders={orders} materials={materials} sessionRole={session?.role} />
    </div>
  );
}
