import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { SOFT_DELETE_MODELS } from "@/lib/soft-delete";
import SilinenlerTable, { type SilinenKayit } from "./SilinenlerTable";

export const dynamic = "force-dynamic";

const MODELLER: {
  model: (typeof SOFT_DELETE_MODELS)[number];
  baslik: string;
  etiket: string[];
}[] = [
  { model: "Order", baslik: "Sipariş", etiket: ["orderNo"] },
  { model: "Quote", baslik: "Teklif", etiket: ["quoteNo"] },
  { model: "Customer", baslik: "Müşteri", etiket: ["companyName", "code"] },
  { model: "Supplier", baslik: "Tedarikçi", etiket: ["companyName", "code"] },
  { model: "Material", baslik: "Stok", etiket: ["name", "code"] },
  { model: "Employee", baslik: "Personel", etiket: ["fullName", "code"] },
  { model: "Invoice", baslik: "Fatura", etiket: ["invoiceNo"] },
  { model: "DeliveryNote", baslik: "İrsaliye", etiket: ["deliveryNo"] },
  { model: "WorkOrder", baslik: "İş Emri", etiket: ["workOrderNo"] },
  { model: "Bom", baslik: "Reçete", etiket: ["code", "productName"] },
  { model: "OrderItem", baslik: "Sipariş Kalemi", etiket: ["description"] },
  { model: "QualityCheck", baslik: "Kalite Kaydı", etiket: ["qualityNo"] },
  { model: "Complaint", baslik: "Şikâyet", etiket: ["subject"] },
  { model: "Fixture", baslik: "Demirbaş", etiket: ["name", "code"] },
];

export default async function SilinenlerPage() {
  const { session } = await requirePageAccess(["ADMIN"]);
  const { isDemo } = demoFilter(session);

  const kayitlar: SilinenKayit[] = [];

  for (const { model, baslik, etiket } of MODELLER) {
    const delegate = (prisma as unknown as Record<string, {
      findMany?: (args: unknown) => Promise<Record<string, unknown>[]>;
    }>)[model.charAt(0).toLowerCase() + model.slice(1)];
    if (!delegate?.findMany) continue;

    try {
      const rows = await delegate.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: "desc" },
        take: 200,
      });

      for (const r of rows) {
        if ("isDemo" in r && r.isDemo !== isDemo) continue;
        const ad =
          etiket.map((f) => r[f]).find((v) => typeof v === "string" && v.trim()) ?? null;
        kayitlar.push({
          id: String(r.id),
          model,
          modelBaslik: baslik,
          etiket: (ad as string) ?? String(r.id).slice(0, 8),
          silinmeTarihi: (r.deletedAt as Date).toISOString(),
          silenKullaniciId: (r.deletedBy as string | null) ?? null,
        });
      }
    } catch {
      continue;
    }
  }

  kayitlar.sort((a, b) => b.silinmeTarihi.localeCompare(a.silinmeTarihi));

  const [aktifKullanicilar, silinmisKullanicilar] = await Promise.all([
    prisma.user.findMany({ select: { id: true, fullName: true, email: true } }),
    prisma.user.findMany({
      where: { deletedAt: { not: null } },
      select: { id: true, fullName: true, email: true },
    }),
  ]);
  const users = [...aktifKullanicilar, ...silinmisKullanicilar];
  const kullaniciAdi = Object.fromEntries(
    users.map((u) => [u.id, u.fullName || u.email || u.id]),
  );

  return (
    <div className="max-w-[1600px] space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          <Trash2 className="h-6 w-6 text-rose-600 dark:text-rose-500" />
          Silinen Kayıtlar
        </h1>
        <p className="text-slate-500 dark:text-zinc-400">
          Silinen hiçbir kayıt veritabanından kalkmaz; listelerden gizlenir. Burası o
          kayıtların tamamını gösterir — model başına en yeni 200 kayıt.
        </p>
      </div>

      <SilinenlerTable kayitlar={kayitlar} kullaniciAdi={kullaniciAdi} />
    </div>
  );
}
