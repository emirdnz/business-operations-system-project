import Link from "next/link";
import { ArrowLeft, DatabaseBackup, ShieldCheck, Clock, HardDrive } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { sharedScope } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import BackupButton from "./BackupButton";
import { dosyaDeposu } from "@/lib/uploads";
import { ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmt(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(d);
}
function fmtSize(bytes: number) {
  if (bytes <= 0) return "—";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default async function YedeklemePage() {
  const { session } = await requirePageAccess(["ADMIN"]);
  const shared = sharedScope(session);
  const backups = await prisma.backupLog.findMany({ where: shared, orderBy: { createdAt: "desc" }, take: 30 });
  const last = backups.find((b) => b.status === "BASARILI");
  const autoHour = String(Math.min(23, Math.max(0, Number(process.env.AUTO_BACKUP_HOUR ?? 2) || 0))).padStart(2, "0");
  const autoOff = process.env.AUTO_BACKUP === "0";
  const diskKalicisiz = dosyaDeposu() === "veritabani";

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600 dark:text-[var(--color-text-muted)] dark:hover:text-sky-400">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-600 to-slate-800 text-zinc-100">
            <DatabaseBackup className="h-6 w-6" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Yedekleme & Kurtarma</h1>
            <p className={`text-sm ${ERP_MUTED}`}>Veritabanı ve belge yedeği · son başarılı yedek {last ? fmt(last.createdAt) : "yok"}</p>
          </div>
        </div>
        <BackupButton />
      </header>

      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className={ERP_CARD_PAD}>
          <Clock className="mb-2 h-5 w-5 text-sky-600" />
          <p className={`font-semibold ${ERP_HEADING}`}>Otomatik Yedek</p>
          <p className={`text-sm ${ERP_MUTED}`}>
            {autoOff
              ? "Kapalı (AUTO_BACKUP=0). Yedeği elle alın."
              : `Canlı sunucuda her gece ${autoHour}:00'da kendiliğinden alınır; sunucu o saatte kapalıysa açılışta telafi edilir.`}
          </p>
        </div>
        <div className={ERP_CARD_PAD}>
          <HardDrive className="mb-2 h-5 w-5 text-emerald-600" />
          <p className={`font-semibold ${ERP_HEADING}`}>Saklama</p>
          <p className={`text-sm ${ERP_MUTED}`}>
            {diskKalicisiz
              ? "Belgeler veritabanında, sunucunun diski kalıcı değil: sunucudaki yedek yeniden başlatmada silinir. Yedeği haftada bir bilgisayardan alın: npx tsx scripts/backup.ts"
              : "Veritabanı ve belge dosyaları sunucudaki yedek klasöründe; eski yedekler silinmez. Ayda bir yedeği indirip sunucu dışında saklayın."}
          </p>
        </div>
        <div className={ERP_CARD_PAD}>
          <ShieldCheck className="mb-2 h-5 w-5 text-sky-600" />
          <p className={`font-semibold ${ERP_HEADING}`}>KVKK</p>
          <p className={`text-sm ${ERP_MUTED}`}>Yedek bütün kişisel veriyi içerir: indirdiğiniz dosyayı şifreli diskte saklayın, yalnız yetkili kişiye verin.</p>
        </div>
      </div>

      <h2 className={`mb-3 text-lg font-semibold ${ERP_HEADING}`}>Yedek Geçmişi</h2>
      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Dosya</th>
              <th>Tip</th>
              <th>Boyut</th>
              <th>Durum</th>
              <th>Tarih</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {backups.map((b) => (
              <tr key={b.id}>
                <td className={`font-mono text-xs ${ERP_MUTED}`}>{b.fileName}</td>
                <td className={ERP_MUTED}>{b.type === "MANUEL" ? "Manuel" : "Otomatik"}</td>
                <td className={ERP_MUTED}>{fmtSize(b.sizeBytes)}</td>
                <td>
                  <Badge className={b.status === "BASARILI" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400"}>
                    {b.status === "BASARILI" ? "Başarılı" : "Hata"}
                  </Badge>
                  {b.message && (
                    <p className={`mt-0.5 text-xs ${b.status === "BASARILI" ? "text-[var(--color-text-muted)]" : "text-rose-400"}`}>{b.message}</p>
                  )}
                </td>
                <td className={ERP_MUTED}>{fmt(b.createdAt)}</td>
                <td>
                  {b.status === "BASARILI" && b.fileName.endsWith(".dump") && (
                    <a
                      href={`/api/yedek/${encodeURIComponent(b.fileName)}`}
                      className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
                    >
                      İndir
                    </a>
                  )}
                </td>
              </tr>
            ))}
            {backups.length === 0 && (
              <tr><td colSpan={6} className="!py-12 text-center text-[var(--color-text-muted)]">Henüz yedek alınmadı. “Şimdi Yedek Al” ile başlayın.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="erp-inset mt-4 space-y-1.5 rounded-xl p-4 text-xs text-[var(--color-text-muted)]">
        <p className="font-semibold text-[var(--color-heading)]">Geri yükleme (kurtarma) — bilişimci/yönetici yapar</p>
        <p>1. Yeni, boş bir PostgreSQL veritabanı açın. Çalışan veritabanının üzerine yüklemeyin.</p>
        <p>
          2. Yedeği açın: <span className="font-mono">DATABASE_URL=&lt;yeni_veritabani&gt; npm run restore -- &lt;yedek.dump&gt;</span> (dolu veritabanına yüklemez)
        </p>
        <p>3. Belge dosyalarını yedek klasöründeki <span className="font-mono">dosyalar</span> klasöründen uygulamanın dosya klasörüne kopyalayın.</p>
        <p>4. Uygulamanın veritabanı adresini (DATABASE_URL) yeni veritabanına çevirip yeniden başlatın, kontrol edin.</p>
      </div>
    </div>
  );
}
