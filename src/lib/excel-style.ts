import type { Worksheet } from "exceljs";

export function ortalaTumHucreler(ws: Worksheet): void {
  const satirYuksekligi = 15;

  ws.eachRow({ includeEmpty: false }, (row) => {
    let enCokSatir = 1;

    row.eachCell({ includeEmpty: false }, (cell) => {
      const birlesikAltHucre = cell.isMerged && cell.master !== cell;
      if (birlesikAltHucre) return;
      const birlesikAna = cell.isMerged;

      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: !birlesikAna,
      };

      if (birlesikAna) return;
      const v = cell.value;
      if (typeof v !== "string" || v.length === 0) return;
      const genislik = Math.max(ws.getColumn(cell.col).width ?? 10, 6);
      const satir = v
        .split("\n")
        .reduce((t, parca) => t + Math.max(1, Math.ceil(parca.length / (genislik * 0.9))), 0);
      if (satir > enCokSatir) enCokSatir = satir;
    });

    if (enCokSatir > 1) {
      const mevcut = row.height ?? satirYuksekligi + 5;
      row.height = Math.max(mevcut, enCokSatir * satirYuksekligi + 4);
    }
  });
}
