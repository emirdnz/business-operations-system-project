import type { jsPDF } from "jspdf";

export type FitResult = { w: number; h: number; dx: number; dy: number };

export const LOGO_SCALES = [
  { value: 70, label: "Küçük" },
  { value: 85, label: "Orta" },
  { value: 100, label: "Büyük" },
] as const;

export const DEFAULT_LOGO_SCALE = 100;

export function normalizeLogoScale(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_LOGO_SCALE;
  return Math.min(100, Math.max(50, Math.round(n)));
}

export function fitInBox(
  imgW: number,
  imgH: number,
  boxW: number,
  boxH: number,
  align: "left" | "center" = "center",
  scale: number = DEFAULT_LOGO_SCALE,
): FitResult {
  if (!(imgW > 0) || !(imgH > 0) || !(boxW > 0) || !(boxH > 0)) {
    return { w: boxW, h: boxH, dx: 0, dy: 0 };
  }
  const s = Math.min(boxW / imgW, boxH / imgH) * (normalizeLogoScale(scale) / 100);
  const w = imgW * s;
  const h = imgH * s;
  return { w, h, dx: align === "left" ? 0 : (boxW - w) / 2, dy: (boxH - h) / 2 };
}

export function addLogoFitted(
  doc: jsPDF,
  data: string,
  format: string,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  align: "left" | "center" = "center",
  scale: number = DEFAULT_LOGO_SCALE,
): FitResult {
  let imgW = boxW;
  let imgH = boxH;
  try {
    const p = doc.getImageProperties(data);
    if (p?.width > 0 && p?.height > 0) {
      imgW = p.width;
      imgH = p.height;
    }
  } catch {
  }
  const f = fitInBox(imgW, imgH, boxW, boxH, align, scale);
  doc.addImage(data, format, x + f.dx, y + f.dy, f.w, f.h);
  return f;
}

export function placeExcelLogo(
  wb: import("exceljs").Workbook,
  ws: import("exceljs").Worksheet,
  logo: { base64: string; extension: "png" | "jpeg"; width: number; height: number },
  colWidths: number[],
  rowHeightsPt: number[],
  pad = 8,
  scale: number = DEFAULT_LOGO_SCALE,
): void {
  const colPx = colWidths.map((w) => Math.round(w * 7 + 5));
  const rowPx = rowHeightsPt.map((h) => (h * 96) / 72);
  const boxW = colPx.reduce((s, v) => s + v, 0);
  const boxH = rowPx.reduce((s, v) => s + v, 0);
  const f = fitInBox(logo.width, logo.height, boxW - pad * 2, boxH - pad * 2, "center", scale);
  let x = pad + f.dx;
  let y = pad + f.dy;
  let col = 0;
  while (col < colPx.length - 1 && x >= colPx[col]) {
    x -= colPx[col];
    col++;
  }
  let row = 0;
  while (row < rowPx.length - 1 && y >= rowPx[row]) {
    y -= rowPx[row];
    row++;
  }
  const EMU = 9525;
  const imageId = wb.addImage({ base64: logo.base64, extension: logo.extension });
  ws.addImage(imageId, {
    tl: { nativeCol: col, nativeColOff: Math.round(x * EMU), nativeRow: row, nativeRowOff: Math.round(y * EMU) } as unknown as import("exceljs").Anchor,
    ext: { width: Math.round(f.w), height: Math.round(f.h) },
    editAs: "oneCell",
  });
}

export function imageSizeFromDataUrl(dataUrl: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined" || !dataUrl) return resolve(null);
    const img = new Image();
    img.onload = () =>
      resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? { width: img.naturalWidth, height: img.naturalHeight } : null);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function placeExcelLogoFromDataUrl(
  wb: import("exceljs").Workbook,
  ws: import("exceljs").Worksheet,
  logo: { dataUrl?: string | null; rawBase64?: string | null } | null | undefined,
  colWidths: number[],
  rowHeightsPt: number[],
  scale: number = DEFAULT_LOGO_SCALE,
): Promise<void> {
  if (!logo?.rawBase64 || !logo.dataUrl) return;
  const size = await imageSizeFromDataUrl(logo.dataUrl);
  if (!size) return;
  try {
    placeExcelLogo(
      wb,
      ws,
      { base64: logo.rawBase64, extension: /^data:image\/jpe?g/i.test(logo.dataUrl) ? "jpeg" : "png", ...size },
      colWidths,
      rowHeightsPt,
      8,
      scale,
    );
  } catch (e) {
    console.error("Excel logo placement failed:", e);
  }
}
