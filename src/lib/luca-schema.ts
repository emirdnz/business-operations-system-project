export interface ColumnDef {
  key: string;
  header: string;
  width?: number;
}

export const EXPORT_TYPES = {
  customers: {
    label: "Müşteriler",
    sheet: "Musteriler",
    columns: [
      { key: "code", header: "Kod", width: 12 },
      { key: "companyName", header: "Firma Adı", width: 32 },
      { key: "sector", header: "Sektör", width: 18 },
      { key: "contactName", header: "Yetkili", width: 20 },
      { key: "phone", header: "Telefon", width: 16 },
      { key: "email", header: "E-posta", width: 26 },
      { key: "taxNumber", header: "Vergi No", width: 16 },
      { key: "status", header: "Durum", width: 14 },
      { key: "segment", header: "Segment", width: 10 },
      { key: "paymentTermDays", header: "Vade (gün)", width: 12 },
    ] as ColumnDef[],
  },
  suppliers: {
    label: "Tedarikçiler",
    sheet: "Tedarikciler",
    columns: [
      { key: "code", header: "Kod", width: 12 },
      { key: "companyName", header: "Firma Adı", width: 32 },
      { key: "contactName", header: "Yetkili", width: 20 },
      { key: "phone", header: "Telefon", width: 16 },
      { key: "email", header: "E-posta", width: 26 },
      { key: "taxOffice", header: "Vergi Dairesi", width: 18 },
      { key: "taxNumber", header: "Vergi No", width: 16 },
      { key: "muhasebeKodu", header: "Muhasebe Kodu", width: 14 },
      { key: "address", header: "Adres", width: 36 },
    ] as ColumnDef[],
  },
  materials: {
    label: "Stok",
    sheet: "Stok",
    columns: [
      { key: "code", header: "Kod", width: 12 },
      { key: "name", header: "Malzeme Adı", width: 30 },
      { key: "category", header: "Kategori", width: 16 },
      { key: "unit", header: "Birim", width: 10 },
      { key: "currentStock", header: "Mevcut Stok", width: 14 },
      { key: "criticalLevel", header: "Kritik Seviye", width: 14 },
    ] as ColumnDef[],
  },
  orders: {
    label: "Siparişler",
    sheet: "Siparisler",
    columns: [
      { key: "orderNo", header: "Sipariş No", width: 16 },
      { key: "customer", header: "Müşteri", width: 30 },
      { key: "status", header: "Durum", width: 16 },
      { key: "source", header: "Kaynak", width: 14 },
      { key: "totalAmount", header: "Tutar", width: 14 },
      { key: "currency", header: "Para Birimi", width: 12 },
      { key: "dueDate", header: "Termin", width: 14 },
      { key: "paymentTermDays", header: "Vade (gün)", width: 12 },
      { key: "vadeDate", header: "Vade Tarihi", width: 14 },
    ] as ColumnDef[],
  },
  invoices: {
    label: "Faturalar",
    sheet: "Faturalar",
    columns: [
      { key: "invoiceNo", header: "Fatura No", width: 16 },
      { key: "type", header: "Tip", width: 10 },
      { key: "partyCode", header: "Cari Kod", width: 14 },
      { key: "partyName", header: "Cari Adı", width: 30 },
      { key: "issueDate", header: "Tarih", width: 14 },
      { key: "dueDate", header: "Vade", width: 14 },
      { key: "description", header: "İş Tanımı", width: 30 },
      { key: "quantity", header: "Miktar", width: 12 },
      { key: "unitPrice", header: "Birim Fiyat", width: 14 },
      { key: "amount", header: "Tutar", width: 14 },
      { key: "taxAmount", header: "KDV Tutarı", width: 14 },
      { key: "totalAmount", header: "Genel Toplam", width: 14 },
    ] as ColumnDef[],
  },
} as const;

export type ExportType = keyof typeof EXPORT_TYPES;

export const IMPORT_TYPES: ExportType[] = ["customers", "suppliers", "materials"];
