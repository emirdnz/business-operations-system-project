export interface ReportFilters {
  from?: string;
  to?: string;
  status?: string;
  q?: string;
}

export interface SiparisRow {
  SiparişNo: string;
  MüşteriTedarikçi: string;
  Öncelik: string;
  Tutar: number;
  ParaBirimi: string;
  OluşturmaTarihi: string;
  Termin: string;
  Durum: string;
  DurumKodu: string;
}

export interface TeklifRow {
  TeklifNo: string;
  Cari: string;
  Durum: string;
  DurumKodu: string;
  Tutar: number;
  ParaBirimi: string;
  VadeGün: number;
  GeçerlilikTarihi: string;
  OluşturmaTarihi: string;
}

export interface FinansRow {
  Tarih: string;
  Yön: string;
  YönKodu: string;
  Tutar: number;
  ParaBirimi: string;
  Yöntem: string;
  Kategori: string;
  Açıklama: string;
}

export interface UretimRow {
  İşEmriNo: string;
  SiparişNo: string;
  Durum: string;
  DurumKodu: string;
  PlanlananBaşlangıç: string;
  PlanlananBitiş: string;
  TamamlananAdım: number;
  ToplamAdım: number;
}

export interface FaturaRow {
  FaturaNo: string;
  Tip: string;
  Cari: string;
  Tutar: number;
  KDV: number;
  ParaBirimi: string;
  Durum: string;
  DurumKodu: string;
  Odeme: string;
  Tarih: string;
  Vade: string;
}

export interface CariRow {
  Kodu: string;
  Unvan: string;
  Tip: string;
  İletişim: string;
  Telefon: string;
  EPosta: string;
  Durum: string;
  Segment: string;
}

export interface StokRow {
  Malzeme: string;
  Kategori: string;
  Tip: string;
  Miktar: number;
  Birim: string;
  LotNo: string;
  Tarih: string;
  Referans: string;
}

export interface SatinalmaRow {
  SiparişNo: string;
  Tedarikçi: string;
  Durum: string;
  DurumKodu: string;
  Tutar: number;
  ParaBirimi: string;
  OluşturmaTarihi: string;
  Termin: string;
}

export interface KaliteRow {
  KaliteNo: string;
  İşEmriSipariş: string;
  Sonuç: string;
  Fire: number;
  HataTürü: string;
  Kontrolör: string;
  Tarih: string;
}

export interface PersonelRow {
  Kod: string;
  AdSoyad: string;
  Unvan: string;
  Telefon: string;
  Durum: string;
  Başlangıç: string;
}

export type ReportRow = 
  | SiparisRow 
  | TeklifRow 
  | FinansRow 
  | UretimRow 
  | FaturaRow 
  | CariRow 
  | StokRow 
  | SatinalmaRow 
  | KaliteRow 
  | PersonelRow;

export interface ReportSummary {
  label: string;
  value: string;
}

export interface ReportResult<T extends ReportRow = ReportRow> {
  rows: T[];
  summaries: ReportSummary[];
  title: string;
  filterLabel: string;
  hideBankAccounts?: boolean;
}

export type ReportId = "siparis" | "teklif" | "finans" | "uretim" | "fatura" | "cari" | "stok" | "satinalma" | "kalite" | "personel";

export const REPORT_LABELS: Record<ReportId, string> = {
  siparis: "Sipariş Raporu",
  teklif: "Teklif Raporu",
  finans: "Finans Raporu",
  uretim: "Üretim Raporu",
  fatura: "Fatura Raporu",
  cari: "Cari Hesap Raporu",
  stok: "Stok Hareketleri",
  satinalma: "Satın Alma Raporu",
  kalite: "Kalite Raporu",
  personel: "Personel Raporu",
};
