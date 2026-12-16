import { esc, buildPrintHtml } from "@/lib/print-kernel";
import { getCompanySettings } from "@/lib/settings-service";

type MizanSatiri = {
  hesapKodu: string;
  adi: string;
  seviye: number;
  borc: number;
  alacak: number;
  bakiyeBorc: number;
  bakiyeAlacak: number;
};

type GenelToplam = {
  borc: number;
  alacak: number;
  bakiyeBorc: number;
  bakiyeAlacak: number;
};

function tl(n: number): string {
  if (!n) return "";
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function gun(d: Date): string {
  return new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

export async function buildMizanPrintHtml(
  satirlar: MizanSatiri[],
  genelToplam: GenelToplam,
  baslangic: Date,
  bitis: Date,
  isDemo: boolean,
): Promise<string> {
  const companySettings = await getCompanySettings(isDemo);
  const yil = bitis.getFullYear();

  const metaHtml = `
    <div>
      <div class="label">Dönem</div>
      <div class="value">01/01/${yil} - 31/12/${yil}</div>
    </div>
    <div>
      <div class="label">Tarih Aralığı</div>
      <div class="value">${gun(baslangic)} - ${gun(bitis)}</div>
    </div>
  `;

  const satirHtml = satirlar
    .map((m) => {
      const ana = m.seviye === 0;
      const girinti = m.seviye * 10;
      return `
      <tr class="${ana ? "ana-hesap" : ""}">
        <td class="kod" style="padding-left:${4 + girinti}px">${esc(m.hesapKodu)}</td>
        <td>${esc(m.adi)}</td>
        <td class="pb">${ana ? "" : "TL"}</td>
        <td class="num">${tl(m.borc)}</td>
        <td class="num">${tl(m.alacak)}</td>
        <td class="num">${tl(m.bakiyeBorc)}</td>
        <td class="num">${tl(m.bakiyeAlacak)}</td>
      </tr>`;
    })
    .join("");

  const contentHtml = `
    <table class="mizan">
      <thead>
        <tr>
          <th style="width:14%">HESAP KODU</th>
          <th>HESAP ADI</th>
          <th style="width:4%">PB</th>
          <th style="width:13%" class="num">BORÇ</th>
          <th style="width:13%" class="num">ALACAK</th>
          <th style="width:13%" class="num">BORÇ BAKİYESİ</th>
          <th style="width:13%" class="num">ALACAK BAKİYESİ</th>
        </tr>
      </thead>
      <tbody>
        ${satirHtml || `<tr><td colspan="7" style="text-align:center;padding:24px">Bu aralıkta hareket yok.</td></tr>`}
      </tbody>
      <tfoot>
        <tr class="genel-toplam">
          <td colspan="3">GENEL TOPLAM :</td>
          <td class="num">${tl(genelToplam.borc)}</td>
          <td class="num">${tl(genelToplam.alacak)}</td>
          <td class="num">${tl(genelToplam.bakiyeBorc)}</td>
          <td class="num">${tl(genelToplam.bakiyeAlacak)}</td>
        </tr>
      </tfoot>
    </table>

    <style>
      table.mizan { font-size: 10px; }
      table.mizan th { background: #f1f5f9; font-size: 9px; letter-spacing: .5px; padding: 5px 4px; }
      table.mizan td { padding: 3px 4px; border-bottom: 1px solid #e2e8f0; }
      table.mizan .kod { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; white-space: nowrap; }
      table.mizan .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
      table.mizan .pb { text-align: center; color: #64748b; }
      table.mizan tr.ana-hesap { background: #f8fafc; }
      table.mizan tr.ana-hesap td { font-weight: 700; }
      table.mizan tr.genel-toplam td { border-top: 2px solid #0f172a; border-bottom: none; font-weight: 800; font-size: 11px; padding-top: 6px; }
      /* Uzun mizanlarda başlık her sayfada tekrarlansın */
      table.mizan thead { display: table-header-group; }
      table.mizan tr { page-break-inside: avoid; }
    </style>
  `;

  return buildPrintHtml({
    title: `Mizan - ${gun(baslangic)} / ${gun(bitis)}`,
    docTitle: "MİZAN",
    docNo: `${gun(baslangic)} - ${gun(bitis)}`,
    companySettings,
    metaHtml,
    contentHtml,
  });
}
