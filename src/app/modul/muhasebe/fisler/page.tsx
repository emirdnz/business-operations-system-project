import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { buildCariPartyList } from "@/lib/quote-party";
import { ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";
import { voucherLabel } from "./voucher-constants";
import FislerClient from "./FislerClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Fiş İşlemleri",
};

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

function fmtMoney(n: number) {
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const SOURCE_LABEL: Record<string, string> = {
  MUHASEBE: "Manuel",
  SATIS: "Satış",
  SATINALMA: "Alış",
  FINANS: "Finans",
  IK: "Bordro",
};

function cariLabel(v: {
  customer?: { companyName: string } | null;
  supplier?: { companyName: string } | null;
}) {
  return v.customer?.companyName || v.supplier?.companyName || "—";
}

export default async function FislerPage() {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const scope = demoFilter(session);

  const [vouchers, hesaplar, customers, suppliers] = await Promise.all([
    prisma.fisBaslik.findMany({
      where: { isDemo: scope.isDemo },
      orderBy: [{ tarih: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        detaylar: { select: { borc: true, alacak: true } },
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
      },
    }),
    prisma.hesapPlani.findMany({
      where: { calismaDurumu: "AKTIF" },
      orderBy: { kodu: "asc" },
      select: { kodu: true, adi: true },
    }),
    prisma.customer.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: { id: true, code: true, companyName: true },
    }),
    prisma.supplier.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: { id: true, code: true, companyName: true },
    }),
  ]);

  const parties = buildCariPartyList(customers, suppliers);

  return (
    <div className={ERP_PAGE}>
      <header className="mb-6">
        <Link
          href="/modul/muhasebe"
          className={`mb-2 inline-flex items-center gap-1 text-xs transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Muhasebe
        </Link>
        <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Fiş İşlemleri</h1>
        <p className={`mt-1 text-sm ${ERP_MUTED}`}>Manuel mahsup / tahsilat / tediye — borç = alacak.</p>
      </header>

      <FislerClient hesaplar={hesaplar} parties={parties} />

      <section className={ERP_CARD_PAD}>
        <div className={ERP_TABLE_WRAP}>
          <table className={ERP_TABLE}>
            <thead>
              <tr>
                <th>Fiş No</th>
                <th>Tarih</th>
                <th>Tip</th>
                <th>Kaynak</th>
                <th>Cari</th>
                <th>Açıklama</th>
                <th className="text-right">Borç</th>
                <th className="text-right">Alacak</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.length === 0 && (
                <tr>
                  <td colSpan={9} className={`py-8 text-center ${ERP_MUTED}`}>
                    Henüz fiş yok. “Yeni fiş” ile ekleyin.
                  </td>
                </tr>
              )}
              {vouchers.map((v) => {
                const borc = v.detaylar.reduce((s, d) => s + Number(d.borc), 0);
                const alacak = v.detaylar.reduce((s, d) => s + Number(d.alacak), 0);
                const dengeli = Math.abs(borc - alacak) < 0.01;
                return (
                  <tr key={v.id}>
                    <td className="font-mono text-xs font-medium">{v.fisNo}</td>
                    <td>{fmtDate(v.tarih)}</td>
                    <td>{voucherLabel(v.fisTipi)}</td>
                    <td>
                      <span className={`text-xs ${ERP_MUTED}`}>{SOURCE_LABEL[v.kaynakModul] ?? v.kaynakModul}</span>
                    </td>
                    <td className="max-w-[160px] truncate">{cariLabel(v)}</td>
                    <td className="max-w-[200px] truncate">{v.aciklama || "—"}</td>
                    <td className="text-right tabular-nums">{fmtMoney(borc)}</td>
                    <td className="text-right tabular-nums">{fmtMoney(alacak)}</td>
                    <td>
                      {dengeli ? (
                        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Dengeli
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
                          Dengesiz
                        </Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
