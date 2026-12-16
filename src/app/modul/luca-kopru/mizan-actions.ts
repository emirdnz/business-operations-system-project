"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { createFis } from "@/lib/muhasebe-fis";
import { mizanOku } from "@/lib/mizan-import";
import { fmtMoney } from "@/lib/money";

export type MizanAktarimSonucu = { ok: true; message: string } | { ok: false; error: string };

function bakiyeKarakteri(kodu: string): "BORC" | "ALACAK" {
  const ana = Number(kodu.slice(0, 3));
  if (ana < 300 || ana >= 700) return "BORC";
  if ([580, 591].includes(ana)) return "BORC";
  if (ana >= 610 && ana < 640) return "BORC";
  if ([653, 654, 655, 656, 657, 658, 659, 660, 661, 680, 681, 689, 690, 691, 692].includes(ana)) return "BORC";
  return "ALACAK";
}

export async function mizanAcilisiAktar(formData: FormData): Promise<MizanAktarimSonucu> {
  const { session } = await requireRole([...FINANCE_ROLES]);
  const isDemo = isDemoUser(session);

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { ok: false, error: "Dosya seçilmedi." };
  if (file.size > 20 * 1024 * 1024) return { ok: false, error: "Dosya en fazla 20 MB olabilir." };
  const tarihMetni = String(formData.get("tarih") ?? "");
  const tarih = /^\d{4}-\d{2}-\d{2}$/.test(tarihMetni) ? new Date(`${tarihMetni}T00:00:00+03:00`) : null;
  if (!tarih || Number.isNaN(tarih.getTime())) return { ok: false, error: "Açılış tarihini seçin." };

  const workbook = new ExcelJS.Workbook();
  try {
    const load = workbook.xlsx.load.bind(workbook.xlsx) as unknown as (d: Uint8Array) => Promise<ExcelJS.Workbook>;
    await load(Buffer.from(await file.arrayBuffer()));
  } catch {
    return {
      ok: false,
      error: "Dosya okunamadı. Luca'nın .xls dosyasını Excel'de açıp \"Farklı Kaydet › Excel Çalışma Kitabı (.xlsx)\" ile kaydedin.",
    };
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) return { ok: false, error: "Çalışma sayfası bulunamadı." };

  const mizan = mizanOku(sheet);
  if (!mizan.ok) return mizan;
  if (mizan.satirlar.length === 0) return { ok: false, error: "Mizanda bakiyesi olan hesap yok." };
  if (Math.abs(mizan.borc - mizan.alacak) > 0.01) {
    return {
      ok: false,
      error: `Mizan dengeli değil — borç bakiye ${fmtMoney(mizan.borc, "TRY")}, alacak bakiye ${fmtMoney(mizan.alacak, "TRY")}. Hiçbir şey yazılmadı.`,
    };
  }

  try {
    const sonuc = await prisma.$transaction(
      async (tx) => {
        const gunBasi = new Date(tarih);
        const gunSonu = new Date(tarih.getTime() + 24 * 3600 * 1000);
        const onceki = await tx.fisBaslik.findFirst({
          where: { fisTipi: "ACILIS", isDemo, tarih: { gte: gunBasi, lt: gunSonu } },
          select: { fisNo: true },
        });
        if (onceki) throw new Error(`Bu tarihte açılış fişi zaten var (${onceki.fisNo}). İki kez yüklenmez; önce o fişi inceleyin.`);

        const mevcut = new Set(
          (await tx.hesapPlani.findMany({ where: { kodu: { in: mizan.tumHesaplar.map((h) => h.kodu) } }, select: { kodu: true } })).map(
            (h) => h.kodu,
          ),
        );
        let eklenen = 0;
        for (const h of mizan.tumHesaplar) {
          if (mevcut.has(h.kodu)) continue;
          const nokta = h.kodu.lastIndexOf(".");
          const ust = nokta > 0 ? h.kodu.slice(0, nokta) : null;
          await tx.hesapPlani.create({
            data: {
              kodu: h.kodu,
              adi: h.adi,
              anaHesapKodu: ust && mevcut.has(ust) ? ust : null,
              bakiyeKarakteri: bakiyeKarakteri(h.kodu),
              calismaDurumu: "AKTIF",
            },
          });
          mevcut.add(h.kodu);
          eklenen++;
        }

        const fis = await createFis(tx as unknown as Parameters<typeof createFis>[0], {
          tarih,
          fisTipi: "ACILIS",
          kaynakModul: "MUHASEBE",
          aciklama: `Açılış fişi — mizandan aktarıldı (${file.name.slice(0, 80)})`,
          isDemo,
          createdById: session.id,
          satirlar: mizan.satirlar.map((s) => ({
            hesapKodu: s.kodu,
            borc: s.net > 0 ? s.net : 0,
            alacak: s.net < 0 ? -s.net : 0,
            aciklama: s.adi.slice(0, 120),
          })),
        });
        return { fisNo: fis.fisNo, eklenen };
      },
      { timeout: 120_000 },
    );

    revalidatePath("/modul/muhasebe");
    revalidatePath("/modul/luca-kopru");
    return {
      ok: true,
      message: `Açılış fişi ${sonuc.fisNo} kesildi: ${mizan.satirlar.length} hesap, toplam ${fmtMoney(mizan.borc, "TRY")}.${
        sonuc.eklenen ? ` Hesap planına ${sonuc.eklenen} hesap eklendi.` : ""
      }`,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Açılış fişi kesilemedi." };
  }
}
