import { PrismaClient, type Material, type Supplier } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { ROLES } from "../src/lib/constants";

const prisma = new PrismaClient();
const SIFRE = process.env.DEMO_PASSWORD || "demo123";
const KDV = 20;

let tohum = 2026;
function rnd(): number {
  tohum = (tohum + 0x6d2b79f5) | 0;
  let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const arasi = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const sec = <T,>(liste: T[]) => liste[Math.floor(rnd() * liste.length)];
const r2 = (n: number) => Math.round(n * 100) / 100;

const BUGUN = new Date();
BUGUN.setHours(17, 0, 0, 0);
function gun(geri: number, saat = 10): Date {
  const d = new Date(BUGUN);
  d.setDate(d.getDate() - geri);
  d.setHours(saat, arasi(0, 59), 0, 0);
  return d;
}
const ekle = (d: Date, g: number) => new Date(d.getTime() + g * 864e5);
const gecmisMi = (d: Date) => d.getTime() <= BUGUN.getTime();
const YIL = BUGUN.getFullYear();

async function koruma() {
  const url = process.env.DATABASE_URL ?? "";
  const dbAdi = url.split("?")[0].split("/").pop() ?? "";
  const [{ current_database: aktif }] = await prisma.$queryRaw<{ current_database: string }[]>`SELECT current_database()`;
  if (!dbAdi.toLowerCase().includes("demo") || !aktif.toLowerCase().includes("demo")) {
    console.error(`STOPPED: the connected database "${aktif}" is not a demo database. Its name must contain "demo".`);
    process.exit(1);
  }
  return aktif;
}

const MUSTERILER = [
  { ad: "Alpha Hydraulics (Sample)", sektor: "Hydraulics", yetkili: "Alex Morgan", segment: "A", vade: 45 },
  { ad: "Beta Auto Parts (Sample)", sektor: "Auto Parts", yetkili: "Jamie Carter", segment: "A", vade: 60 },
  { ad: "Gamma Valves (Sample)", sektor: "Valves", yetkili: "Sam Reed", segment: "B", vade: 30 },
  { ad: "Delta Farm Machinery (Sample)", sektor: "Farm Machinery", yetkili: "Robin Hayes", segment: "A", vade: 60 },
  { ad: "Epsilon Medical (Sample)", sektor: "Medical", yetkili: "Chris Doyle", segment: "P", vade: 30, durum: "POTANSIYEL" },
  { ad: "Zeta Appliances (Sample)", sektor: "Appliances", yetkili: "Taylor Brooks", segment: "B", vade: 45 },
];

const TEDARIKCILER = [
  { ad: "Sigma Metals (Sample)", yetkili: "Jordan Blake", segment: "A", vade: 30 },
  { ad: "Tau Stainless (Sample)", yetkili: "Casey Lane", segment: "A", vade: 45 },
  { ad: "Omega Cutting Tools (Sample)", yetkili: "Drew Ellis", segment: "B", vade: 30 },
  { ad: "Kappa Plating (Sample)", yetkili: "Riley Stone", segment: "A", vade: 30 },
];

const HAMMADDELER = [
  { kod: "HAM-0001", ad: "Brass bar Ø12 (CuZn39Pb3)", tip: "PIRINC", fiyat: 385, kritik: 300, ted: 0, acilis: 450 },
  { kod: "HAM-0002", ad: "Free-cutting steel bar Ø16 (11SMnPb30)", tip: "OTOMAT", fiyat: 46, kritik: 400, ted: 0, acilis: 650 },
  { kod: "HAM-0003", ad: "Stainless bar Ø10 (AISI 303)", tip: "PASLANMAZ", fiyat: 165, kritik: 250, ted: 1, acilis: 90 },
  { kod: "HAM-0004", ad: "Aluminium bar Ø20 (6061)", tip: "ALUMINYUM", fiyat: 142, kritik: 120, ted: 1, acilis: 180 },
];

const URUNLER = [
  { kod: "URN-0001", ad: "Brass fitting M8x1", ham: 0, kg: 0.018, fiyat: 14.5, sn: 22, boy: 18 },
  { kod: "URN-0002", ad: "Hydraulic nipple 1/4\"", ham: 1, kg: 0.035, fiyat: 22, sn: 38, boy: 32 },
  { kod: "URN-0003", ad: "Stainless shaft Ø8x45", ham: 2, kg: 0.02, fiyat: 38, sn: 55, boy: 45 },
  { kod: "URN-0004", ad: "Steel bushing Ø16x20", ham: 1, kg: 0.03, fiyat: 9.75, sn: 16, boy: 20 },
  { kod: "URN-0005", ad: "Aluminium spacer Ø20x12", ham: 3, kg: 0.008, fiyat: 12.4, sn: 14, boy: 12 },
  { kod: "URN-0006", ad: "Brass valve body 1/2\"", ham: 0, kg: 0.12, fiyat: 78, sn: 95, boy: 42 },
];
const MUSTERI_URUN: number[][] = [[1, 3], [0, 3, 4], [5, 0], [1, 3, 2], [2], [4, 0]];

const TEZGAHLAR = [
  { kod: "TZG-01", ad: "CNC lathe 1", kat: "CNC Otomat", model: "OT-20", durum: "AKTIF" },
  { kod: "TZG-02", ad: "CNC lathe 2", kat: "CNC Otomat", model: "OT-20", durum: "AKTIF" },
  { kod: "TZG-03", ad: "CNC lathe 3", kat: "CNC Otomat", model: "OT-32", durum: "AKTIF" },
  { kod: "TZG-04", ad: "CNC lathe 4", kat: "CNC Otomat", model: "OT-32", durum: "ARIZALI" },
  { kod: "TZG-05", ad: "Indexing lathe", kat: "İndeks Otomat", model: "IX-6", durum: "AKTIF" },
  { kod: "TZG-06", ad: "Deburring and washing", kat: "Yardımcı Ekipman", model: "YK-1", durum: "BEKLEMEDE" },
];

const PERSONEL = [
  { ad: "Martin Cole", unvan: "CNC operator" },
  { ad: "Brian Walsh", unvan: "CNC operator" },
  { ad: "Henry Dunn", unvan: "Foreman" },
  { ad: "Zoe Sharp", unvan: "Quality control" },
  { ad: "Erin Archer", unvan: "Production planning" },
  { ad: "Selma Knox", unvan: "Accounting" },
];

type Senaryo = {
  gun: number;
  mus: number;
  durum: "TESLIM" | "KISMI_TESLIM" | "SEVK_BEKLIYOR" | "KALITE" | "URETIMDE" | "ALINDI" | "IPTAL";
  odeme?: "TAM" | "KISMI" | "YOK";
  gec?: boolean;
  ilerleme?: number;
  red?: boolean;
};
const SENARYO: Senaryo[] = [
  { gun: 150, mus: 0, durum: "TESLIM", odeme: "TAM" },
  { gun: 141, mus: 1, durum: "TESLIM", odeme: "TAM" },
  { gun: 127, mus: 3, durum: "TESLIM", odeme: "TAM" },
  { gun: 119, mus: 2, durum: "IPTAL" },
  { gun: 111, mus: 0, durum: "TESLIM", odeme: "TAM", gec: true, red: true },
  { gun: 97, mus: 5, durum: "TESLIM", odeme: "TAM" },
  { gun: 86, mus: 1, durum: "TESLIM", odeme: "TAM" },
  { gun: 76, mus: 3, durum: "TESLIM", odeme: "KISMI" },
  { gun: 64, mus: 2, durum: "TESLIM", odeme: "YOK", gec: true },
  { gun: 56, mus: 1, durum: "TESLIM", odeme: "TAM" },
  { gun: 42, mus: 5, durum: "TESLIM", odeme: "YOK" },
  { gun: 33, mus: 3, durum: "KISMI_TESLIM", odeme: "YOK" },
  { gun: 24, mus: 1, durum: "SEVK_BEKLIYOR" },
  { gun: 17, mus: 0, durum: "KALITE" },
  { gun: 11, mus: 5, durum: "URETIMDE", ilerleme: 2 },
  { gun: 6, mus: 1, durum: "URETIMDE", ilerleme: 0 },
  { gun: 2, mus: 3, durum: "ALINDI" },
];

const HEDEF = Math.max(SENARYO.length, Number(process.env.DEMO_SIZE ?? 200) || 200);
{
  const on = ["Aspen", "Birch", "Cedar", "Dune", "Ember", "Fjord", "Granite", "Harbor", "Iris", "Juniper", "Kestrel", "Lumen", "Meadow", "North", "Orchard", "Pioneer", "Quartz", "River", "Summit", "Timber", "Union", "Valley", "Willow"];
  const sektorler = ["Hydraulics", "Auto Parts", "Valves", "Medical", "Appliances", "Electrical", "Aerospace", "Farm Machinery", "Pneumatics", "Furniture Fittings"];
  const ad = ["Adam", "Bella", "Caleb", "Dana", "Ethan", "Fiona", "Gavin", "Helen", "Ivan", "Julia", "Kevin", "Laura", "Mason", "Nora", "Oscar", "Paula", "Ryan", "Sofia", "Thomas", "Wendy"];
  const soyad = ["Adler", "Baker", "Cross", "Dale", "Frost", "Grant", "Hale", "Irwin", "Kent", "Marsh", "Nolan", "Price", "Reyes", "Ward"];
  const musHedef = Math.max(MUSTERILER.length, Math.round(HEDEF));
  for (let i = MUSTERILER.length; i < musHedef; i++) {
    const sektor = sec(sektorler);
    MUSTERILER.push({
      ad: `${on[i % on.length]} ${sektor} ${i + 1} (Sample)`,
      sektor,
      yetkili: `${sec(ad)} ${sec(soyad)}`,
      segment: sec(["A", "B", "B", "C"]),
      vade: sec([30, 45, 60, 90]),
      ...(rnd() < 0.12 ? { durum: "POTANSIYEL" } : {}),
    });
    const urunler = [...new Set([arasi(0, URUNLER.length - 1), arasi(0, URUNLER.length - 1), arasi(0, URUNLER.length - 1)])];
    MUSTERI_URUN.push(urunler);
  }
}
const AKTIF_MUSTERI = MUSTERILER.map((m, i) => ({ m, i })).filter(({ m }) => !("durum" in m) || m.durum !== "POTANSIYEL").map(({ i }) => i);
const SENARYO_TUM: Senaryo[] = (() => {
  const ek: Senaryo[] = [];
  const sayi = HEDEF - SENARYO.length;
  for (let k = 0; k < sayi; k++) {
    const gunOnce = Math.round(158 - (k * 138) / Math.max(1, sayi));
    const z = rnd();
    const iptal = z < 0.05;
    const odeme: Senaryo["odeme"] = gunOnce > 100 ? (rnd() < 0.92 ? "TAM" : "KISMI") : sec(["TAM", "TAM", "TAM", "KISMI", "YOK"]);
    ek.push(
      iptal
        ? { gun: gunOnce, mus: sec(AKTIF_MUSTERI), durum: "IPTAL" }
        : { gun: gunOnce, mus: sec(AKTIF_MUSTERI), durum: "TESLIM", odeme, ...(rnd() < 0.1 ? { gec: true } : {}), ...(rnd() < 0.03 ? { red: true } : {}) },
    );
  }
  return [...ek, ...SENARYO].sort((a, b) => b.gun - a.gun);
})();

async function kur() {
  const kim = "Demo Demo";

  await prisma.user.upsert({
    where: { email: "demo" },
    update: { passwordHash: hashPassword(SIFRE), active: true, deletedAt: null },
    create: { email: "demo", fullName: kim, role: "ADMIN", passwordHash: hashPassword(SIFRE), active: true },
  });
  for (const r of ROLES) {
    await prisma.roleConfig.upsert({
      where: { roleKey: r.value },
      update: { label: r.label },
      create: { roleKey: r.value, label: r.label, permissions: [], isSystem: true },
    });
  }

  await prisma.companySettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      companyName: "SAMPLE MANUFACTURING CO. (DEMO)",
      contactName: "Demo",
      address: "1 Demo Street, Sample Industrial Park",
      taxOffice: "Örnek VD",
      taxNumber: "0000000000",
      email: "demo@example.com",
    },
  });
  await prisma.costCalculationSettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });
  const banka = await prisma.companyBankAccount.create({
    data: {
      bankName: "Sample Bank (demo)",
      branchName: "HQ",
      accountName: "SAMPLE MANUFACTURING CO.",
      iban: "TR00 0000 0000 0000 0000 0000 00",
      isDefault: true,
    },
  });

  const musteriler = [];
  for (const [i, m] of MUSTERILER.entries()) {
    musteriler.push(
      await prisma.customer.create({
        data: {
          code: `DEMO-MUS-${String(i + 1).padStart(3, "0")}`,
          companyName: m.ad,
          sector: m.sektor,
          contactName: m.yetkili,
          phone: `0212 000 00 ${String(i + 11)}`,
          email: `purchasing@customer${i + 1}.example.com`,
          taxNumber: `000000${String(i + 1).padStart(4, "0")}`,
          taxOffice: "Örnek VD",
          address: `${i + 3} ${i + 1}th Avenue, Sample Industrial Park`,
          status: m.durum ?? "AKTIF",
          segment: m.segment,
          paymentTermDays: m.vade,
          notes: "Fictional demo account.",
          isDemo: true,
          createdAt: gun(170),
        },
      }),
    );
  }
  const tedarikciler: Supplier[] = [];
  for (const [i, t] of TEDARIKCILER.entries()) {
    tedarikciler.push(
      await prisma.supplier.create({
        data: {
          code: `DEMO-TED-${String(i + 1).padStart(3, "0")}`,
          companyName: t.ad,
          contactName: t.yetkili,
          phone: `0216 000 00 ${String(i + 21)}`,
          email: `sales@supplier${i + 1}.example.com`,
          address: `Block ${i + 1}, Sample Trade Estate`,
          status: "AKTIF",
          segment: t.segment,
          paymentTermDays: t.vade,
          isDemo: true,
          createdAt: gun(170),
        },
      }),
    );
  }

  const hamlar: Material[] = [];
  for (const h of HAMMADDELER) {
    hamlar.push(
      await prisma.material.create({
        data: {
          code: h.kod, name: h.ad, category: "HAMMADDE", unit: "kg", criticalLevel: h.kritik,
          rawMaterial: h.tip, barLengthMm: 3000, isDemo: true, createdAt: gun(170),
        },
      }),
    );
  }
  const urunler: Material[] = [];
  for (const u of URUNLER) {
    urunler.push(
      await prisma.material.create({
        data: { code: u.kod, name: u.ad, category: "URUN", unit: "adet", isDemo: true, createdAt: gun(170) },
      }),
    );
  }
  const sarf = await prisma.material.create({
    data: { code: "SAR-0001", name: "Cutting oil", category: "SARF", unit: "litre", criticalLevel: 120, isDemo: true },
  });
  const takim = await prisma.material.create({
    data: { code: "KES-0001", name: "Turning insert DCMT 11T304", category: "KESICI_TAKIM", unit: "adet", criticalLevel: 20, isDemo: true },
  });

  const stok = new Map<string, number>();
  async function hareket(p: {
    malzeme: { id: string; unit: string }; tip: "GIRIS" | "CIKIS"; miktar: number; tarih: Date; not: string;
    fiyat?: number; tedarikciId?: string; musteriId?: string; siparisId?: string; ref?: string; irsaliyeId?: string;
  }) {
    await prisma.stockMovement.create({
      data: {
        materialId: p.malzeme.id, type: p.tip, quantity: p.miktar, unit: p.malzeme.unit, date: p.tarih,
        unitPrice: p.fiyat, note: p.not, supplierId: p.tedarikciId, customerId: p.musteriId, orderId: p.siparisId,
        referenceType: p.ref, deliveryNoteId: p.irsaliyeId, isDemo: true, createdAt: p.tarih,
      },
    });
    stok.set(p.malzeme.id, (stok.get(p.malzeme.id) ?? 0) + (p.tip === "GIRIS" ? p.miktar : -p.miktar));
  }
  for (const [i, h] of HAMMADDELER.entries()) {
    await hareket({ malzeme: hamlar[i], tip: "GIRIS", miktar: h.acilis, tarih: gun(160), not: "Opening stock (demo)", fiyat: h.fiyat });
  }
  await hareket({ malzeme: sarf, tip: "GIRIS", miktar: 300, tarih: gun(160), not: "Opening stock (demo)", fiyat: 95 });
  await hareket({ malzeme: takim, tip: "GIRIS", miktar: 60, tarih: gun(160), not: "Opening stock (demo)", fiyat: 210 });

  const tezgahlar = [];
  for (const t of TEZGAHLAR) {
    tezgahlar.push(
      await prisma.machine.create({
        data: { code: t.kod, name: t.ad, category: t.kat, brand: "Sample Brand", model: t.model, status: t.durum, isDemo: true },
      }),
    );
  }
  const personel = [];
  for (const [i, p] of PERSONEL.entries()) {
    personel.push(
      await prisma.employee.create({
        data: {
          code: `PER-${String(i + 1).padStart(3, "0")}`, fullName: p.ad, title: p.unvan,
          startDate: gun(400 + i * 90), phone: `0500 000 00 ${String(i + 31)}`, active: true, isDemo: true,
        },
      }),
    );
  }
  const operatorler = [personel[0], personel[1], personel[2]];
  const kaliteci = personel[3].fullName;

  let satisNo = 0, alisNo = 0, qcNo = 0, irsNo = 0, recNo = 0;
  async function tahsilat(fatura: { id: string; invoiceNo: string; customerId: string | null; supplierId: string | null; orderId: string | null }, tutar: number, tarih: Date, satis: boolean, yontem = "BANKA") {
    const odeme = await prisma.invoicePayment.create({
      data: { invoiceId: fatura.id, amount: r2(tutar), method: yontem, bankAccountId: yontem === "BANKA" ? banka.id : null, date: tarih },
    });
    await prisma.financialMovement.create({
      data: {
        direction: satis ? "GELIR" : "GIDER", method: yontem, category: "FATURA_ODEME", amount: r2(tutar), currency: "TRY",
        description: `${satis ? "Fatura Tahsilatı" : "Fatura Ödemesi"}: ${fatura.invoiceNo}`, date: tarih,
        customerId: fatura.customerId, supplierId: fatura.supplierId, orderId: fatura.orderId,
        bankAccountId: yontem === "BANKA" ? banka.id : null, invoiceId: fatura.id, invoicePaymentId: odeme.id,
        settled: true, settledDate: tarih, isDemo: true, createdAt: tarih,
      },
    });
  }

  type AlisKalem = { ad: string; miktar: number; birim: string; fiyat: number; malzeme?: { id: string; unit: string } };
  const alisKuyrugu: { tedarikci: number; tarih: Date; kalemler: AlisKalem[] }[] = [];
  async function alis(tedarikci: number, tarih: Date, kalemler: AlisKalem[]) {
    if (gecmisMi(tarih)) alisKuyrugu.push({ tedarikci, tarih, kalemler });
  }
  async function alisKes({ tedarikci, tarih, kalemler }: (typeof alisKuyrugu)[number]) {
    alisNo++;
    const ara = r2(kalemler.reduce((s, k) => s + k.miktar * k.fiyat, 0));
    const kdv = r2(ara * KDV / 100);
    const ted = tedarikciler[tedarikci];
    const vade = ekle(tarih, TEDARIKCILER[tedarikci].vade);
    const fatura = await prisma.invoice.create({
      data: {
        invoiceNo: `AF-${YIL}-${String(alisNo).padStart(4, "0")}`, type: "ALIS", supplierId: ted.id,
        issueDate: tarih, dueDate: vade, subtotal: ara, taxRate: KDV, taxAmount: kdv, totalAmount: r2(ara + kdv),
        currency: "TRY", status: "KESILDI", paymentStatus: "ODENMEDI", isDemo: true, createdAt: tarih,
        items: { create: kalemler.map((k) => ({ description: k.ad, quantity: k.miktar, unit: k.birim, unitPrice: k.fiyat, amount: r2(k.miktar * k.fiyat) })) },
      },
    });
    for (const k of kalemler) {
      if (k.malzeme) await hareket({ malzeme: k.malzeme, tip: "GIRIS", miktar: k.miktar, tarih, not: `Purchase invoice ${fatura.invoiceNo}`, fiyat: k.fiyat, tedarikciId: ted.id });
    }
    const odemeGunu = ekle(vade, arasi(0, 10));
    if (gecmisMi(odemeGunu)) {
      await tahsilat(fatura, ara + kdv, odemeGunu, false);
      await prisma.invoice.update({ where: { id: fatura.id }, data: { paymentStatus: "ODENDI" } });
    }
  }
  const sarfKat = Math.max(1, Math.ceil(SENARYO_TUM.length / SENARYO.length / 2));
  for (let ay = 5; ay >= 0; ay--) {
    const g = ay * 30 + 12;
    if (ay % 2 === 1 || sarfKat > 1) {
      await alis(2, gun(g - 5), [
        { ad: "Turning insert DCMT 11T304", miktar: 40 * sarfKat, birim: "adet", fiyat: 210, malzeme: takim },
        { ad: "Cutting oil", miktar: 120 * sarfKat, birim: "litre", fiyat: 95, malzeme: sarf },
      ]);
    }
    await alis(3, gun(g - 8), [{ ad: "Nickel plating (outsourced)", miktar: arasi(3, 8) * 1000, birim: "adet", fiyat: 1.6 }]);
  }

  for (let ay = 5; ay >= 0; ay--) {
    const kira = gun(ay * 30 + 3);
    const enerji = gun(ay * 30 + 8);
    for (const [tarih, kat, tutar, ack] of [
      [kira, "Kira", 45000, "Workshop rent"],
      [enerji, "Enerji", arasi(18, 26) * 1000, "Electricity bill"],
    ] as [Date, string, number, string][]) {
      if (!gecmisMi(tarih)) continue;
      await prisma.financialMovement.create({
        data: {
          direction: "GIDER", method: "BANKA", category: kat, amount: tutar, currency: "TRY",
          description: `${ack} (demo)`, date: tarih, bankAccountId: banka.id, settled: true, settledDate: tarih,
          isDemo: true, createdAt: tarih,
        },
      });
    }
  }

  let tekNo = 0;
  const kabulTeklifler: { id: string; no: string }[] = [];
  let siparisSira = 0;
  for (const s of SENARYO_TUM) {
    siparisSira++;
    const d0 = gun(s.gun, 9);
    const mus = musteriler[s.mus];
    const vadeGun = MUSTERILER[s.mus].vade;
    const termin = ekle(d0, arasi(21, 30));

    const urunSec = MUSTERI_URUN[s.mus];
    const kalemSay = Math.min(urunSec.length, arasi(1, 2));
    const kalemler = urunSec.slice(0, kalemSay).map((ui) => {
      const u = URUNLER[ui];
      const adet = sec(u.fiyat > 50 ? [1000, 1500, 2000, 3000] : [5000, 8000, 10000, 15000, 20000]);
      return { ui, u, adet, fiyat: u.fiyat };
    });
    const toplam = r2(kalemler.reduce((t, k) => t + k.adet * k.fiyat, 0));

    let teklif: { id: string; no: string } | null = null;
    if (siparisSira % 3 !== 0) {
      tekNo++;
      const no = `TEK-${YIL}-${String(tekNo).padStart(4, "0")}`;
      const q = await prisma.quote.create({
        data: {
          quoteNo: no, customerId: mus.id, status: s.durum === "IPTAL" ? "KABUL" : "KABUL", totalAmount: toplam,
          paymentTermDays: vadeGun, validUntil: ekle(d0, 10), leadTimeDays: 25, isDemo: true, createdByName: kim,
          createdAt: ekle(d0, -arasi(5, 12)),
          items: {
            create: kalemler.map((k, i) => ({
              lineNo: i + 1, description: k.u.ad, productCode: k.u.kod, materialId: urunler[k.ui].id, quantity: k.adet,
              materialType: HAMMADDELER[k.u.ham].tip, processingTime: k.u.sn, partLength: k.u.boy,
              netMachinedWeightGr: Math.round(k.u.kg * 1000 * 0.7), materialKgPrice: HAMMADDELER[k.u.ham].fiyat,
              unitCost: r2(k.fiyat * 0.72), unitPrice: k.fiyat,
            })),
          },
        },
      });
      teklif = { id: q.id, no };
      kabulTeklifler.push(teklif);
    }

    const orderNo = `SIP-${YIL}-${String(siparisSira).padStart(4, "0")}`;
    const siparis = await prisma.order.create({
      data: {
        orderNo, partyType: "MUSTERI", customerId: mus.id, status: "ALINDI", currency: "TRY", totalAmount: toplam,
        dueDate: termin, leadTimeDays: Math.round((termin.getTime() - d0.getTime()) / 864e5), isDemo: true,
        createdByName: kim, createdAt: d0, quoteId: teklif?.id, quoteNo: teklif?.no,
        customerAgreementNo: `PO-${arasi(10000, 99999)}`,
        ...(s.durum === "IPTAL" ? { status: "IPTAL", cancellationReason: "Customer postponed the project (demo)." } : {}),
        items: {
          create: kalemler.map((k, i) => ({
            lineNo: (i + 1) * 10, description: k.u.ad, productCode: k.u.kod, materialId: urunler[k.ui].id,
            quantity: k.adet, unitPrice: k.fiyat,
          })),
        },
      },
      include: { items: { orderBy: { lineNo: "asc" } } },
    });
    if (teklif) await prisma.quote.update({ where: { id: teklif.id }, data: { orderNo } });
    if (s.durum === "IPTAL") continue;

    if (s.durum !== "ALINDI") {
      const ihtiyac = new Map<number, number>();
      for (const k of kalemler) ihtiyac.set(k.u.ham, (ihtiyac.get(k.u.ham) ?? 0) + k.adet * 1.04 * k.u.kg * 1.08);
      for (const ted of [0, 1]) {
        const satir = [...ihtiyac].filter(([h]) => HAMMADDELER[h].ted === ted).map(([h, kg]) => ({
          ad: HAMMADDELER[h].ad, miktar: Math.ceil(kg / 50) * 50, birim: "kg", fiyat: HAMMADDELER[h].fiyat, malzeme: hamlar[h],
        }));
        if (satir.length) await alis(ted, ekle(d0, 1), satir);
      }
    }

    const bitti = s.durum !== "URETIMDE" && s.durum !== "ALINDI";
    let uretimSonu = ekle(d0, arasi(9, 13));
    if (s.gec) uretimSonu = ekle(termin, arasi(2, 6));
    const kaliteSonuclari: { item: (typeof siparis.items)[number]; cikan: number; tarih: Date }[] = [];

    for (const [i, item] of siparis.items.entries()) {
      const k = kalemler[i];
      const fire = [Math.ceil(k.adet * (0.008 + rnd() * 0.008)), Math.ceil(k.adet * (0.002 + rnd() * 0.004)), Math.ceil(k.adet * rnd() * 0.002)];
      const fazla = arasi(0, 20);
      const giren = k.adet + fire[0] + fire[1] + fire[2] + fazla;
      const basla = ekle(d0, 2);
      const bom = s.durum === "ALINDI" ? null : await prisma.bom.create({
        data: {
          code: `REC-${String(++recNo).padStart(3, "0")}`, productName: k.u.ad, outputQty: 1, outputMaterialId: urunler[k.ui].id,
          orderId: siparis.id, description: `${HAMMADDELER[k.u.ham].ad} — ${k.u.kg} kg per part + 8% cutting allowance`, isDemo: true, createdAt: ekle(d0, 1),
          components: { create: [{ materialId: hamlar[k.u.ham].id, quantityPer: r2(k.u.kg * 1.08 * 1000) / 1000 }] },
        },
      });
      const wo = await prisma.workOrder.create({
        data: {
          workOrderNo: `IS-${YIL}-${String(siparisSira * 10 + i).padStart(4, "0")}`, orderId: siparis.id, orderItemId: item.id,
          status: "BEKLIYOR", plannedStart: basla, plannedEnd: ekle(basla, 10), createdAt: d0, bomId: bom?.id,
        },
      });
      const adimlar = [
        { ad: "CNC turning", tezgah: tezgahlar[[0, 1, 2][(siparisSira + i) % 3]], dk: Math.round((giren * k.u.sn) / 60) },
        { ad: "Indexing / threading", tezgah: tezgahlar[4], dk: Math.round((giren * k.u.sn * 0.4) / 60) },
        { ad: "Deburring and washing", tezgah: tezgahlar[5], dk: Math.round(giren / 40) + 30 },
      ];
      let akan = giren;
      const tamamAdim = bitti ? 3 : s.durum === "URETIMDE" ? s.ilerleme ?? 0 : -1;
      let cikan = 0;
      let toplamFire = 0;
      for (const [si, a] of adimlar.entries()) {
        const tamam = si < tamamAdim;
        const suruyor = si === tamamAdim;
        const uretilen = tamam ? akan - fire[si] : suruyor ? Math.round((akan - fire[si]) * (0.3 + rnd() * 0.3)) : 0;
        const adimFire = tamam ? fire[si] : suruyor ? Math.round(fire[si] * 0.4) : 0;
        await prisma.routingStep.create({
          data: {
            workOrderId: wo.id, sequence: si + 1, name: a.ad, machineId: a.tezgah.id,
            employeeId: operatorler[(siparisSira + si) % 3].id, estimatedMinutes: a.dk,
            actualMinutes: tamam ? Math.round(a.dk * (0.92 + rnd() * 0.2)) : suruyor ? Math.round(a.dk * 0.45) : null,
            plannedStart: ekle(basla, si * 3), plannedEnd: ekle(basla, si * 3 + 3),
            status: tamam ? "TAMAMLANDI" : suruyor ? "URETIMDE" : "BEKLIYOR",
            producedQty: uretilen, scrapQty: adimFire, createdAt: d0,
          },
        });
        toplamFire += adimFire;
        if (tamam) akan -= fire[si];
        if (si === adimlar.length - 1) cikan = uretilen;
      }
      await prisma.workOrder.update({
        where: { id: wo.id },
        data: {
          status: bitti ? "TAMAMLANDI" : s.durum === "URETIMDE" ? "URETIMDE" : "BEKLIYOR",
          producedQty: cikan, scrapQty: toplamFire,
        },
      });
      if (s.durum === "URETIMDE") await prisma.orderItem.update({ where: { id: item.id }, data: { status: "URETIMDE" } });
      if (!bitti) continue;

      const h = k.u.ham;
      const kg = r2(giren * k.u.kg * 1.08);
      await hareket({ malzeme: hamlar[h], tip: "CIKIS", miktar: kg, tarih: uretimSonu, not: `Issued to production: ${wo.workOrderNo}`, siparisId: siparis.id });
      await hareket({ malzeme: sarf, tip: "CIKIS", miktar: Math.round(giren / 1000) + 3, tarih: uretimSonu, not: `Production supplies: ${wo.workOrderNo}` });
      await hareket({ malzeme: takim, tip: "CIKIS", miktar: arasi(2, 5), tarih: uretimSonu, not: `Tool change: ${wo.workOrderNo}` });

      if (s.durum === "KALITE") continue;

      const kTarih = ekle(uretimSonu, 1);
      if (s.red && i === 0) {
        qcNo++;
        await prisma.qualityCheck.create({
          data: {
            qualityNo: `QC-${YIL}-${String(qcNo).padStart(4, "0")}`, orderId: siparis.id, orderItemId: item.id, workOrderId: wo.id,
            result: "RED", approvedQty: 0, scrapCount: 120, defectType: "OLCU", inspector: kaliteci,
            measurement: "Outer diameter 0.04 mm out of tolerance", note: "First batch rejected, reworked after adjustment.",
            date: ekle(kTarih, -1), isDemo: true,
          },
        });
      }
      qcNo++;
      const qc = await prisma.qualityCheck.create({
        data: {
          qualityNo: `QC-${YIL}-${String(qcNo).padStart(4, "0")}`, orderId: siparis.id, orderItemId: item.id, workOrderId: wo.id,
          result: "GECTI", approvedQty: cikan, scrapCount: toplamFire, inspector: kaliteci, date: kTarih, isDemo: true,
        },
      });
      await hareket({
        malzeme: urunler[k.ui], tip: "GIRIS", miktar: cikan, tarih: kTarih, siparisId: siparis.id, ref: "KALITE",
        not: `Quality record ${qc.qualityNo} approved, receipt from production`,
      });
      await prisma.orderItem.update({ where: { id: item.id }, data: { qcApprovedQty: cikan, status: cikan >= item.quantity ? "SEVK_HAZIR" : "KISMI_HAZIR" } });
      kaliteSonuclari.push({ item, cikan, tarih: kTarih });
    }

    if (s.durum === "URETIMDE" || s.durum === "ALINDI" || s.durum === "KALITE") {
      await prisma.order.update({ where: { id: siparis.id }, data: { status: s.durum } });
      continue;
    }
    if (s.durum === "SEVK_BEKLIYOR") {
      await prisma.order.update({ where: { id: siparis.id }, data: { status: "SEVK_BEKLIYOR" } });
      continue;
    }

    const sevkTarih = ekle(kaliteSonuclari[0].tarih, 1);
    const kismi = s.durum === "KISMI_TESLIM";
    irsNo++;
    const satirlar = siparis.items.map((it, i) => ({ it, miktar: kismi ? Math.round(it.quantity * 0.6) : it.quantity, fiyat: kalemler[i].fiyat }));
    const irsaliye = await prisma.deliveryNote.create({
      data: {
        deliveryNo: `IRS-${YIL}-${String(irsNo).padStart(3, "0")}`, orderId: siparis.id, status: "ONAYLANDI",
        recipientName: MUSTERILER[s.mus].yetkili, deliveryAddress: mus.address, deliveredAt: sevkTarih, isDemo: true, createdAt: sevkTarih,
        items: { create: satirlar.map((r, i) => ({ lineNo: (i + 1) * 10, orderItemId: r.it.id, description: r.it.description, quantityDelivered: r.miktar, unit: "adet" })) },
      },
    });
    for (const [i, r] of satirlar.entries()) {
      await hareket({
        malzeme: urunler[kalemler[i].ui], tip: "CIKIS", miktar: r.miktar, tarih: sevkTarih, not: `Delivery note ${irsaliye.deliveryNo}`,
        siparisId: siparis.id, musteriId: mus.id, ref: "TESLIMAT", irsaliyeId: irsaliye.id,
      });
      await prisma.orderItem.update({ where: { id: r.it.id }, data: { quantityDelivered: r.miktar, status: kismi ? "KISMI_TESLIM" : "TAM_TESLIM" } });
    }

    satisNo++;
    const ara = r2(satirlar.reduce((t, r) => t + r.miktar * r.fiyat, 0));
    const kdv = r2(ara * KDV / 100);
    const genel = r2(ara + kdv);
    const fVade = ekle(sevkTarih, vadeGun);
    const fatura = await prisma.invoice.create({
      data: {
        invoiceNo: `FTR-${YIL}-${String(satisNo).padStart(4, "0")}`, type: "SATIS", customerId: mus.id, orderId: siparis.id,
        issueDate: sevkTarih, dueDate: fVade, subtotal: ara, taxRate: KDV, taxAmount: kdv, totalAmount: genel,
        currency: "TRY", status: "KESILDI", paymentStatus: "ODENMEDI", isDemo: true, createdAt: sevkTarih,
        items: { create: satirlar.map((r) => ({ description: r.it.description, quantity: r.miktar, unit: "adet", unitPrice: r.fiyat, amount: r2(r.miktar * r.fiyat), orderItemId: r.it.id })) },
      },
    });
    await prisma.deliveryNote.update({ where: { id: irsaliye.id }, data: { invoiceId: fatura.id } });

    let finDurum = "FATURALANDI";
    let odemeDurum = "ODENMEDI";
    const odemeGunu = ekle(fVade, arasi(-4, 8));
    if (s.odeme === "TAM" && gecmisMi(odemeGunu)) {
      await tahsilat(fatura, genel, odemeGunu, true, siparisSira % 5 === 0 ? "NAKIT" : "BANKA");
      finDurum = "ODENDI";
      odemeDurum = "ODENDI";
    } else if (s.odeme === "KISMI") {
      const t = ekle(fVade, -arasi(0, 5));
      if (gecmisMi(t)) {
        await tahsilat(fatura, r2(genel * 0.5), t, true);
        odemeDurum = "KISMEN_ODENDI";
      }
    }
    await prisma.invoice.update({ where: { id: fatura.id }, data: { paymentStatus: odemeDurum } });
    await prisma.order.update({
      where: { id: siparis.id },
      data: { status: kismi ? "KISMI_TESLIM" : "TESLIM", deliveredDate: kismi ? null : sevkTarih, financialStatus: finDurum, deliveryNo: irsaliye.deliveryNo },
    });
  }

  const acikTeklifler = [
    { mus: 4, durum: "GONDERILDI", urun: 2, adet: 3000, gun: 6 },
    { mus: 0, durum: "REVIZE", urun: 1, adet: 10000, gun: 9 },
    { mus: 5, durum: "TASLAK", urun: 4, adet: 6000, gun: 1 },
    { mus: 2, durum: "RED", urun: 5, adet: 1200, gun: 70, neden: "Price was above the competing offer." },
    { mus: 4, durum: "RED", urun: 2, adet: 2000, gun: 45, neden: "Requested lead time could not be met." },
  ];
  const kayipNedeni = ["Price was above the competing offer.", "Requested lead time could not be met.", "Customer postponed the project.", "Material requirement could not be met."];
  while (tekNo + acikTeklifler.length < HEDEF) {
    const durum = sec(["GONDERILDI", "GONDERILDI", "REVIZE", "TASLAK", "RED", "RED"]);
    const urun = arasi(0, URUNLER.length - 1);
    acikTeklifler.push({
      mus: arasi(0, MUSTERILER.length - 1),
      durum,
      urun,
      adet: URUNLER[urun].fiyat > 50 ? sec([1000, 1500, 2000]) : sec([5000, 8000, 10000]),
      gun: durum === "RED" ? arasi(20, 150) : arasi(1, 20),
      ...(durum === "RED" ? { neden: sec(kayipNedeni) } : {}),
    });
  }
  for (const t of acikTeklifler) {
    tekNo++;
    const u = URUNLER[t.urun];
    const tarih = gun(t.gun);
    await prisma.quote.create({
      data: {
        quoteNo: `TEK-${YIL}-${String(tekNo).padStart(4, "0")}`, customerId: musteriler[t.mus].id, status: t.durum as never,
        totalAmount: r2(t.adet * u.fiyat), paymentTermDays: MUSTERILER[t.mus].vade, validUntil: ekle(tarih, 15), leadTimeDays: 25,
        lostReason: t.neden, isDemo: true, createdByName: kim, createdAt: tarih,
        items: {
          create: [{
            lineNo: 1, description: u.ad, productCode: u.kod, materialId: urunler[t.urun].id, quantity: t.adet,
            materialType: HAMMADDELER[u.ham].tip, processingTime: u.sn, partLength: u.boy,
            netMachinedWeightGr: Math.round(u.kg * 1000 * 0.7), materialKgPrice: HAMMADDELER[u.ham].fiyat,
            unitCost: r2(u.fiyat * 0.72), unitPrice: u.fiyat,
          }],
        },
      },
    });
  }

  alisKuyrugu.sort((a, b) => a.tarih.getTime() - b.tarih.getTime());
  for (const a of alisKuyrugu) await alisKes(a);

  const satislar = await prisma.invoice.findMany({ where: { type: "SATIS" }, orderBy: { issueDate: "asc" }, select: { id: true, invoiceNo: true } });
  for (const f of satislar) await prisma.invoice.update({ where: { id: f.id }, data: { invoiceNo: `GECICI-${f.id}` } });
  for (const [i, f] of satislar.entries()) {
    const yeni = `FTR-${YIL}-${String(i + 1).padStart(4, "0")}`;
    await prisma.invoice.update({ where: { id: f.id }, data: { invoiceNo: yeni } });
    await prisma.financialMovement.updateMany({ where: { invoiceId: f.id }, data: { description: `Fatura Tahsilatı: ${yeni}` } });
  }

  for (const [id, miktar] of stok) {
    await prisma.material.update({ where: { id }, data: { currentStock: r2(miktar) } });
  }

  const gelir = await prisma.financialMovement.aggregate({ where: { isDemo: true, direction: "GELIR" }, _sum: { amount: true } });
  const gider = await prisma.financialMovement.aggregate({ where: { isDemo: true, direction: "GIDER" }, _sum: { amount: true } });
  console.log(`Orders ${SENARYO_TUM.length} · customers ${MUSTERILER.length} · quotes ${tekNo} · sales invoices ${satisNo} · purchase invoices ${alisNo} · quality records ${qcNo}`);
  console.log(`Income ${Number(gelir._sum.amount ?? 0).toLocaleString("tr-TR")} TRY · Expense ${Number(gider._sum.amount ?? 0).toLocaleString("tr-TR")} TRY`);
  for (const m of [...hamlar, sarf, takim]) {
    console.log(`  ${m.code} ${m.name}: ${r2(stok.get(m.id) ?? 0)} ${m.unit} (critical ${m.criticalLevel})`);
  }
}

async function main() {
  const db = await koruma();
  if ((await prisma.order.count()) > 0) {
    console.log(`${db}: demo data is already there. To start over, use a new empty demo database.`);
    return;
  }
  await kur();
  console.log(`${db}: demo is ready. Sign in with first name "Demo", last name "Demo", password "${SIFRE}".`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
