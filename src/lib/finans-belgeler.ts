import { prisma } from "@/lib/prisma";
import { getCompanySettings } from "@/lib/settings-service";
import { fmtDate } from "@/lib/print-kernel";
import { buildMakbuzHtml, para, type SirketAyari } from "@/lib/makbuz-print";
import { bankNameUpper } from "@/lib/bank-text";
import { faturaTipEtiketi, odemeYonu } from "@/lib/fatura-yonu";

async function sirket(isDemo: boolean): Promise<SirketAyari> {
  return (await getCompanySettings(isDemo)) as SirketAyari;
}

function tarih(d: Date | null | undefined): string {
  return fmtDate(d ?? null);
}

function cariAdi(m?: { companyName: string } | null, t?: { companyName: string } | null): string {
  return m?.companyName ?? t?.companyName ?? "-";
}

export async function faturaBelgesi(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const f = await prisma.invoice.findFirst({
    where: { id, isDemo },
    include: { items: true, customer: true, supplier: true },
  });
  if (!f) return null;

  const pb = f.currency;
  const kalemler = f.items.filter((k) => !k.deletedAt);

  return buildMakbuzHtml({
    belgeAdi: `${faturaTipEtiketi(f).toLocaleUpperCase("tr")} FATURASI`,
    belgeNo: f.invoiceNo,
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Fatura Tarihi", deger: tarih(f.issueDate) },
      { etiket: "Vade Tarihi", deger: tarih(f.dueDate) },
      { etiket: "Cari", deger: cariAdi(f.customer, f.supplier) },
      { etiket: "Durum", deger: f.status },
      { etiket: "Ödeme Durumu", deger: f.paymentStatus },
      ...(f.gibInvoiceNo ? [{ etiket: "GİB No", deger: f.gibInvoiceNo ?? "-" }] : []),
    ],
    tablo: {
      basliklar: ["Açıklama", "Miktar", "Birim", "Birim Fiyat", "Tutar"],
      sagaYasli: [1, 3, 4],
      satirlar: kalemler.map((k) => [
        k.description,
        String(k.quantity),
        k.unit,
        para(k.unitPrice, pb),
        para(k.amount, pb),
      ]),
      toplamlar: [
        { etiket: "Ara Toplam", deger: para(f.subtotal, pb) },
        { etiket: `KDV (%${Number(f.taxRate)})`, deger: para(f.taxAmount, pb) },
        ...(Number(f.tevkifatAmount ?? 0) > 0
          ? [{ etiket: `Tevkifat (${f.tevkifatRate ?? ""})`, deger: para(f.tevkifatAmount, pb) }]
          : []),
        { etiket: "GENEL TOPLAM", deger: para(f.totalAmount, pb), vurgulu: true },
      ],
    },
    aciklama: f.notes,
    imzalar: ["Düzenleyen", "Teslim Alan"],
  });
}

export async function tahsilatMakbuzu(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const o = await prisma.invoicePayment.findFirst({
    where: { id, invoice: { isDemo } },
    include: { invoice: { include: { customer: true, supplier: true } }, bankAccount: true },
  });
  if (!o) return null;

  const tediye = odemeYonu(o.invoice) === "GIDER";

  return buildMakbuzHtml({
    belgeAdi: tediye ? "TEDİYE MAKBUZU" : "TAHSİLAT MAKBUZU",
    belgeNo: `${o.invoice.invoiceNo} / ${o.id.slice(-6).toUpperCase()}`,
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Tarih", deger: tarih(o.date) },
      { etiket: "Cari", deger: cariAdi(o.invoice.customer, o.invoice.supplier) },
      { etiket: "Fatura No", deger: o.invoice.invoiceNo },
      { etiket: "Ödeme Şekli", deger: o.method },
      ...(o.bankAccount ? [{ etiket: "Banka", deger: bankNameUpper(o.bankAccount.bankName) }] : []),
    ],
    tutar: {
      deger: Number(o.amount),
      paraBirimi: o.invoice.currency,
      etiket: tediye ? "Ödenen Tutar" : "Tahsil Edilen Tutar",
    },
    aciklama: o.note,
    imzalar: tediye ? ["Ödeyen", "Teslim Alan"] : ["Tahsil Eden", "Ödeyen"],
  });
}

export async function cekSenetMakbuzu(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const h = await prisma.financialMovement.findFirst({
    where: { id, isDemo },
    include: { customer: true, supplier: true },
  });
  if (!h) return null;

  const senet = h.method === "SENET";
  const giris = h.direction === "GELIR";
  const ad = senet
    ? giris
      ? "SENET TESLİM ALMA MAKBUZU"
      : "SENET TESLİM MAKBUZU"
    : giris
      ? "ÇEK GİRİŞ MAKBUZU"
      : "ÇEK ÇIKIŞ MAKBUZU";

  return buildMakbuzHtml({
    belgeAdi: ad,
    belgeNo: h.serialNo || h.id.slice(-8).toUpperCase(),
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Düzenleme Tarihi", deger: tarih(h.date) },
      { etiket: "Vade Tarihi", deger: tarih(h.dueDate) },
      { etiket: "Cari", deger: cariAdi(h.customer, h.supplier) },
      { etiket: "Tür", deger: senet ? "Senet" : "Çek" },
      { etiket: "Durum", deger: h.category ?? "-" },
      ...(h.serialNo ? [{ etiket: "Seri No", deger: h.serialNo }] : []),
    ],
    tutar: { deger: Number(h.amount), paraBirimi: h.currency, etiket: "Kıymet Tutarı" },
    aciklama: h.description,
    imzalar: giris ? ["Teslim Eden (Cari)", "Teslim Alan (Firma)"] : ["Teslim Eden (Firma)", "Teslim Alan (Cari)"],
  });
}

export async function kasaFisi(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const h = await prisma.financialMovement.findFirst({
    where: { id, isDemo },
    include: { customer: true, supplier: true },
  });
  if (!h) return null;

  const giris = h.direction === "GELIR";
  return buildMakbuzHtml({
    belgeAdi: giris ? "KASA TAHSİLAT FİŞİ" : "KASA TEDİYE FİŞİ",
    belgeNo: h.id.slice(-8).toUpperCase(),
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Tarih", deger: tarih(h.date) },
      { etiket: "Cari", deger: cariAdi(h.customer, h.supplier) },
      { etiket: "Kategori", deger: h.category ?? "-" },
      { etiket: "Yöntem", deger: h.method },
    ],
    tutar: { deger: Number(h.amount), paraBirimi: h.currency, etiket: giris ? "Tahsil Edilen" : "Ödenen" },
    aciklama: h.description,
    imzalar: giris ? ["Tahsil Eden", "Ödeyen"] : ["Ödeyen", "Teslim Alan"],
  });
}

export async function dekontBelgesi(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const d = await prisma.dekont.findFirst({
    where: { id, isDemo },
    include: { customer: true, supplier: true },
  });
  if (!d) return null;

  const borc = d.tip === "BORC_DEKONTU";
  return buildMakbuzHtml({
    belgeAdi: borc ? "BORÇ DEKONTU" : "ALACAK DEKONTU",
    belgeNo: d.dekontNo,
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Tarih", deger: tarih(d.tarih) },
      { etiket: "Cari", deger: cariAdi(d.customer, d.supplier) },
      { etiket: "Karşı Hesap", deger: d.karsiHesapKodu ?? "-" },
    ],
    tutar: {
      deger: Number(d.tutar),
      paraBirimi: d.paraBirimi,
      etiket: borc ? "Borç Kaydedilen" : "Alacak Kaydedilen",
    },
    aciklama: d.aciklama,
    imzalar: ["Düzenleyen", "Cari Onayı"],
  });
}

export async function muhasebeFisiBelgesi(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const f = await prisma.fisBaslik.findFirst({
    where: { id, isDemo },
    include: { detaylar: true },
  });
  if (!f) return null;

  const borcT = f.detaylar.reduce((s: number, r: { borc: unknown }) => s + Number(r.borc), 0);
  const alacakT = f.detaylar.reduce((s: number, r: { alacak: unknown }) => s + Number(r.alacak), 0);

  return buildMakbuzHtml({
    belgeAdi: `MUHASEBE FİŞİ — ${f.fisTipi}`,
    belgeNo: f.fisNo,
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Tarih", deger: tarih(f.tarih) },
      { etiket: "Fiş Tipi", deger: f.fisTipi },
      { etiket: "Kaynak Modül", deger: f.kaynakModul },
    ],
    tablo: {
      basliklar: ["Hesap Kodu", "Açıklama", "Borç", "Alacak"],
      sagaYasli: [2, 3],
      satirlar: f.detaylar.map((r) => [
        r.hesapKodu,
        r.aciklama ?? "",
        Number(r.borc) ? para(r.borc) : "",
        Number(r.alacak) ? para(r.alacak) : "",
      ]),
      toplamlar: [
        { etiket: "Borç Toplamı", deger: para(borcT) },
        { etiket: "Alacak Toplamı", deger: para(alacakT), vurgulu: true },
      ],
    },
    aciklama: f.aciklama,
    imzalar: ["Düzenleyen", "Kontrol Eden", "Onaylayan"],
  });
}

export async function giderMakbuzu(
  id: string,
  isDemo: boolean,
  duzenleyen?: string,
): Promise<string | null> {
  const g = await prisma.quickExpense.findFirst({
    where: { id, isDemo },
    include: { category: true },
  });
  if (!g) return null;

  return buildMakbuzHtml({
    belgeAdi: "GİDER MAKBUZU",
    belgeNo: g.id.slice(-8).toUpperCase(),
    sirket: await sirket(isDemo),
    duzenleyen,
    kunye: [
      { etiket: "Tarih", deger: tarih(g.date) },
      { etiket: "Kategori", deger: g.category?.name ?? "-" },
      { etiket: "Satıcı", deger: g.vendorName ?? "-" },
      ...(g.vendorTaxNo ? [{ etiket: "Vergi No", deger: g.vendorTaxNo }] : []),
      { etiket: "Belge Türü", deger: g.receiptType ?? "-" },
      { etiket: "Ödeme", deger: g.paymentMethod ?? "-" },
      { etiket: "Durum", deger: g.status ?? "-" },
    ],
    tutar: { deger: Number(g.amount ?? 0), paraBirimi: g.currency ?? "TRY", etiket: "Gider Tutarı" },
    aciklama: g.description,
    imzalar: ["Harcamayı Yapan", "Onaylayan"],
  });
}
