import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/Badge";

function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(n);
}

export default async function TabDekont({ scope }: { scope: Record<string, any> }) {
  const dekonts = await prisma.dekont.findMany({
    where: { isDemo: scope.isDemo },
    orderBy: { tarih: "desc" },
    include: {
      customer: { select: { companyName: true, muhasebeKodu: true } },
      supplier: { select: { companyName: true, muhasebeKodu: true } },
    },
  });

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Dekont Kayıtları</h2>
      </div>

      <div className="overflow-hidden erp-card rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]">
              <tr>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Dekont No</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Tarih</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Tip</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Cari Bilgisi</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium text-right">Tutar</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Açıklama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-panel-border)]">
              {dekonts.map((d: Record<string, any>) => {
                const isBorc = d.tip === "BORC_DEKONTU";
                const isCredit = !isBorc;
                const companyName = d.customer?.companyName || d.supplier?.companyName || "Bilinmiyor";
                const muhasebeKodu = d.customer?.muhasebeKodu || d.supplier?.muhasebeKodu || "";

                return (
                  <tr key={d.id} className="transition-colors hover:bg-slate-50/50 dark:hover:bg-[var(--color-input)]/50">
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-blue-600 dark:text-blue-400">{d.dekontNo}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400">
                      {new Date(d.tarih).toLocaleDateString("tr-TR")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <Badge className={isBorc ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400"}>
                        {isBorc ? "Borç Dekontu" : "Alacak Dekontu"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700 dark:text-slate-300">
                      {companyName}
                      {muhasebeKodu && <span className="ml-2 text-xs text-slate-500">({muhasebeKodu})</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-medium text-slate-900 dark:text-[var(--color-heading)]">
                      {fmtTRY(Number(d.tutar))}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400 truncate max-w-[200px]" title={d.aciklama || ""}>
                      {d.aciklama || "-"}
                    </td>
                  </tr>
                );
              })}
              {dekonts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Henüz dekont kaydı bulunmuyor. Yeni bir dekont oluşturabilirsiniz.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
