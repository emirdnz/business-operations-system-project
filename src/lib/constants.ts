export interface Option {
  value: string;
  label: string;
  badge: string;
}

function find(options: Option[], value: string): Option {
  return (
    options.find((o) => o.value === value) ?? {
      value,
      label: value,
      badge: "bg-slate-100 text-slate-600",
    }
  );
}

export const CUSTOMER_STATUS: Option[] = [
  { value: "AKTIF", label: "Aktif", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" },
  { value: "PASIF", label: "Pasif", badge: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-400" },
  { value: "POTANSIYEL", label: "Potansiyel", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400" },
];
export const customerStatus = (v: string) => find(CUSTOMER_STATUS, v);

export const CUSTOMER_SEGMENT: Option[] = [
  { value: "A", label: "A (Düzenli sipariş veren)", badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" },
  { value: "B", label: "B (1+ ay sipariş vermeyen)", badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" },
  { value: "C", label: "C (2+ ay sipariş vermeyen)", badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" },
  { value: "P", label: "P (Potansiyel müşteri)", badge: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20" },
  { value: "K", label: "K (Kaybedilen müşteri)", badge: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20" },
];
export const customerSegment = (v: string) => find(CUSTOMER_SEGMENT, v);

export const SUPPLIER_SEGMENT: Option[] = [
  { value: "A", label: "A (Sorunsuz mal, teslimat)", badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" },
  { value: "B", label: "B (Ara sıra sorunlu / hafif gecikmeli)", badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" },
  { value: "C", label: "C (Sürekli problem yaratan)", badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" },
  { value: "G", label: "G (Genel Gider / Abonelik)", badge: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20" },
];
export const supplierSegment = (v: string) => find(SUPPLIER_SEGMENT, v);

export const ORDER_STATUS: Option[] = [
  { value: "ALINDI", label: "Alındı", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400 border border-transparent dark:border-sky-500/20" },
  { value: "URETIMDE", label: "Üretimde", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-transparent dark:border-amber-500/20" },
  { value: "KALITE", label: "Kalite Kontrol", badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400 border border-transparent dark:border-indigo-500/20" },
  { value: "FATURA_BEKLIYOR", label: "Fatura Bekliyor", badge: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/10 dark:text-fuchsia-400 border border-transparent dark:border-fuchsia-500/20" },
  { value: "SEVK_BEKLIYOR", label: "Sevk Bekliyor", badge: "bg-teal-100 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400 border border-transparent dark:border-teal-500/20" },
  { value: "KISMI_TESLIM", label: "Kısmi Teslim", badge: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-400 border border-transparent dark:border-cyan-500/20" },
  { value: "TAMAMLANDI", label: "Tamamlandı", badge: "bg-violet-100 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400 border border-transparent dark:border-violet-500/20" },
  { value: "TESLIM", label: "Teslim Edildi", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-transparent dark:border-emerald-500/20" },
  { value: "IPTAL", label: "İptal", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-transparent dark:border-rose-500/20" },
];
export const orderStatus = (v: string) => find(ORDER_STATUS, v);

export const ORDER_FIN_STATUS: Option[] = [
  { value: "BEKLIYOR", label: "Ödeme Bekliyor", badge: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  { value: "FATURALANDI", label: "Faturalandı", badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400" },
  { value: "ODENDI", label: "Ödendi", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400" },
];
export const orderFinStatus = (v: string) => find(ORDER_FIN_STATUS, v);

export const ORDER_SOURCE: Option[] = [
  { value: "PORTAL", label: "Web Portal", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400 border border-transparent dark:border-sky-500/20" },
  { value: "EPOSTA", label: "E-posta", badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400 border border-transparent dark:border-indigo-500/20" },
  { value: "WHATSAPP", label: "WhatsApp", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-transparent dark:border-emerald-500/20" },
  { value: "MANUEL", label: "Manuel", badge: "bg-white text-slate-700 border border-slate-200 shadow-sm dark:bg-slate-500/10 dark:text-slate-400 dark:border-slate-500/20 dark:shadow-none" },
];
export const orderSource = (v: string) => find(ORDER_SOURCE, v);

export const ORDER_PRIORITY: Option[] = [
  { value: "NORMAL", label: "Normal", badge: "bg-white text-slate-700 border border-slate-200 shadow-sm dark:bg-slate-500/10 dark:text-slate-400 dark:border-slate-500/20 dark:shadow-none" },
  { value: "ACIL", label: "Acil", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-transparent dark:border-rose-500/20" },
];
export const orderPriority = (v: string) => find(ORDER_PRIORITY, v);

export const ROLES: Option[] = [
  { value: "ADMIN", label: "Sistem Yöneticisi", badge: "bg-slate-800 text-zinc-100" },
  { value: "YONETIM", label: "Yönetim", badge: "bg-sky-100 text-sky-700" },
  { value: "MUHASEBE", label: "Muhasebe", badge: "bg-blue-100 text-blue-700" },
  { value: "URETIM_SEFI", label: "Üretim Şefi", badge: "bg-violet-100 text-violet-700" },
  { value: "OPERATOR", label: "Operatör", badge: "bg-amber-100 text-amber-700" },
  { value: "DEPO", label: "Depo Sorumlusu", badge: "bg-emerald-100 text-emerald-700" },
  { value: "SATIS", label: "Satış", badge: "bg-indigo-100 text-indigo-700" },
  { value: "PORTAL", label: "Müşteri Portali", badge: "bg-slate-100 text-slate-600" },
  { value: "IZLEYICI", label: "İzleyici (Sadece Okuma)", badge: "bg-gray-100 text-gray-700" },
];
export const roleOption = (v: string) => find(ROLES, v);

export const CURRENCY_CODES = ["TRY", "USD", "EUR", "GBP", "CHF"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
export const CURRENCIES: string[] = [...CURRENCY_CODES];

export const MATERIAL_CATEGORY: Option[] = [
  { value: "HAMMADDE", label: "Hammadde", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  { value: "URUN", label: "Ürün", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { value: "YARI_MAMUL", label: "Yarı Mamul", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  { value: "SARF", label: "Sarf Malzeme", badge: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-zinc-300" },
  { value: "KESICI_TAKIM", label: "Kesici Takım", badge: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
];
export const materialCategory = (v: string) => find(MATERIAL_CATEGORY, v);

export const MATERIAL_UNITS = ["kg", "ton", "adet", "metre", "litre"];

export const MOVEMENT_TYPE: Option[] = [
  { value: "GIRIS", label: "Giriş", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { value: "CIKIS", label: "Çıkış", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
];
export const movementType = (v: string) => find(MOVEMENT_TYPE, v);

export const WORKORDER_STATUS: Option[] = [
  { value: "BEKLIYOR", label: "Bekliyor", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400 border border-transparent dark:border-sky-500/20" },
  { value: "URETIMDE", label: "Üretimde", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-transparent dark:border-amber-500/20" },
  { value: "TAMAMLANDI", label: "Tamamlandı", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-transparent dark:border-emerald-500/20" },
  { value: "IPTAL", label: "İptal", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-transparent dark:border-rose-500/20" },
];
export const workOrderStatus = (v: string) => find(WORKORDER_STATUS, v);

export const STEP_STATUS: Option[] = [
  { value: "BEKLIYOR", label: "Bekliyor", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400 border border-transparent dark:border-sky-500/20" },
  { value: "URETIMDE", label: "Üretimde", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-transparent dark:border-amber-500/20" },
  { value: "ONAY_BEKLIYOR", label: "Onay Bekliyor", badge: "bg-orange-100 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400 border border-transparent dark:border-orange-500/20" },
  { value: "TAMAMLANDI", label: "Tamamlandı", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-transparent dark:border-emerald-500/20" },
];
export const stepStatus = (v: string) => find(STEP_STATUS, v);

export const DEFAULT_ROUTING = ["Torna", "Freze", "Kalite Kontrol", "Paketleme"];

export const SCRAP_REASONS: Option[] = [
  { value: "ELMAS_TAKIM_KIRILDI", label: "Makine elmas / kesici takım kırıldı", badge: "bg-rose-100 text-rose-700" },
  { value: "TEDARIKCI_MALZEME_HATASI", label: "Tedarikçiden gelen malzeme bozuk/hatalı", badge: "bg-amber-100 text-amber-700" },
  { value: "MAKINE_HATASI", label: "Makine kaynaklı zayiat", badge: "bg-orange-100 text-orange-700" },
  { value: "OPERATOR_HATASI", label: "Operatör / ayar kaynaklı zayiat", badge: "bg-yellow-100 text-yellow-700" },
  { value: "DIGER", label: "Diğer", badge: "bg-slate-100 text-slate-600" },
];
export const scrapReason = (v: string) => find(SCRAP_REASONS, v);

export const REWORK_CAUSES: Option[] = [
  { value: "MAKINE", label: "Makine kaynaklı (sapma, ayar, arıza)", badge: "bg-orange-100 text-orange-700" },
  { value: "INSAN", label: "Operatör / personel kaynaklı", badge: "bg-yellow-100 text-yellow-700" },
  { value: "HAMMADDE", label: "Hammadde kaynaklı (bozuk/hatalı malzeme)", badge: "bg-amber-100 text-amber-700" },
  { value: "DIGER", label: "Diğer", badge: "bg-slate-100 text-slate-600" },
];
export const reworkCause = (v: string) => find(REWORK_CAUSES, v);

export const WORK_ORDER_DELAY_REASONS: Option[] = [
  { value: "HAMMADDE_YOK", label: "Malzeme gelmedi / eksik", badge: "bg-amber-100 text-amber-700" },
  { value: "MUSTERI_ERTELEDI", label: "Müşteri erteledi", badge: "bg-sky-100 text-sky-700" },
  { value: "ARIZA", label: "Tezgâh arızası", badge: "bg-rose-100 text-rose-700" },
  { value: "KAPASITE", label: "Kapasite / sıra yoğunluğu", badge: "bg-amber-100 text-amber-700" },
  { value: "KALITE", label: "Kalite sorunu / tekrar işleme", badge: "bg-rose-100 text-rose-700" },
  { value: "USTA_YOK", label: "Usta / personel yokluğu", badge: "bg-amber-100 text-amber-700" },
  { value: "TAKIM_KIRILDI", label: "Takım kırılması / sarf eksik", badge: "bg-amber-100 text-amber-700" },
  { value: "DIGER", label: "Diğer", badge: "bg-slate-100 text-slate-600" },
];
export const workOrderDelayReason = (v: string) => find(WORK_ORDER_DELAY_REASONS, v);

export const FIN_DIRECTION: Option[] = [
  { value: "GELIR", label: "Gelir / Tahsilat", badge: "bg-emerald-100 text-emerald-700" },
  { value: "GIDER", label: "Gider / Ödeme", badge: "bg-rose-100 text-rose-700" },
];
export const finDirection = (v: string) => find(FIN_DIRECTION, v);

export const FIN_METHOD: Option[] = [
  { value: "VADELI", label: "Vadeli", badge: "bg-indigo-100 text-indigo-700" },
  { value: "NAKIT", label: "Nakit", badge: "bg-emerald-100 text-emerald-700" },
  { value: "CEK", label: "Çek", badge: "bg-amber-100 text-amber-700" },
  { value: "BANKA", label: "Banka", badge: "bg-sky-100 text-sky-700" },
  { value: "KART", label: "Kart", badge: "bg-violet-100 text-violet-700" },
];
const FIN_METHOD_LABELS: Option[] = [
  ...FIN_METHOD,
  { value: "SENET", label: "Senet", badge: "bg-orange-100 text-orange-700" },
  { value: "CIRO_CEK", label: "Çek cirosu", badge: "bg-indigo-100 text-indigo-700" },
  { value: "CIRO_SENET", label: "Senet cirosu", badge: "bg-indigo-100 text-indigo-700" },
];
export const finMethod = (v: string) => find(FIN_METHOD_LABELS, v);

export const MACHINE_STATUS: Option[] = [
  { value: "AKTIF", label: "Aktif", badge: "bg-emerald-100 text-emerald-700" },
  { value: "PASIF", label: "Pasif", badge: "bg-slate-100 text-slate-600" },
  { value: "ARIZALI", label: "Arızalı", badge: "bg-rose-100 text-rose-700" },
  { value: "BAKIMDA", label: "Bakımda", badge: "bg-sky-100 text-sky-700" },
  { value: "BEKLEMEDE", label: "Beklemede", badge: "bg-amber-100 text-amber-700" },
];
export const machineStatus = (v: string) => find(MACHINE_STATUS, v);

export const MACHINE_CATEGORY: Option[] = [
  { value: "CNC Otomat", label: "CNC Otomat", badge: "bg-indigo-100 text-indigo-700" },
  { value: "İndeks Otomat", label: "İndeks Otomat", badge: "bg-sky-100 text-sky-700" },
  { value: "CNC Kontrol Ünite", label: "Kontrol Ünitesi", badge: "bg-violet-100 text-violet-700" },
  { value: "CNC Sürücü", label: "Sürücü", badge: "bg-slate-100 text-slate-600" },
  { value: "Yardımcı Ekipman", label: "Yardımcı Ekipman", badge: "bg-amber-100 text-amber-700" },
];
export const machineCategory = (v: string) => find(MACHINE_CATEGORY, v);

export const MACHINE_OWNERSHIP: Option[] = [
  { value: "KENDI", label: "Kendi", badge: "bg-emerald-100 text-emerald-700" },
  { value: "KIRALIK", label: "Kiralık", badge: "bg-amber-100 text-amber-700" },
];
export const machineOwnership = (v: string) => find(MACHINE_OWNERSHIP, v);

export const MACHINE_CONDITION: Option[] = [
  { value: "IYI", label: "İyi", badge: "bg-emerald-100 text-emerald-700" },
  { value: "ORTA", label: "Orta", badge: "bg-amber-100 text-amber-700" },
  { value: "KOTU", label: "Kötü", badge: "bg-rose-100 text-rose-700" },
];
export const machineCondition = (v: string) => find(MACHINE_CONDITION, v);

export const MAINTENANCE_PERIOD: Option[] = [
  { value: "GUNLUK", label: "Günlük", badge: "bg-slate-100 text-slate-600" },
  { value: "HAFTALIK", label: "Haftalık", badge: "bg-slate-100 text-slate-600" },
  { value: "AYLIK", label: "Aylık", badge: "bg-slate-100 text-slate-600" },
  { value: "3AYLIK", label: "3 Aylık", badge: "bg-sky-100 text-sky-700" },
  { value: "6AYLIK", label: "6 Aylık", badge: "bg-indigo-100 text-indigo-700" },
  { value: "YILLIK", label: "Yıllık", badge: "bg-violet-100 text-violet-700" },
];
export const maintenancePeriod = (v: string) => find(MAINTENANCE_PERIOD, v);

export const MAINTENANCE_TYPE: Option[] = [
  { value: "PLANLI", label: "Planlı Bakım", badge: "bg-sky-100 text-sky-700" },
  { value: "ARIZA", label: "Arıza", badge: "bg-rose-100 text-rose-700" },
];
export const maintenanceType = (v: string) => find(MAINTENANCE_TYPE, v);

export const QC_RESULT: Option[] = [
  { value: "GECTI", label: "Geçti", badge: "bg-emerald-100 text-emerald-700" },
  { value: "REVIZE", label: "Revize", badge: "bg-amber-100 text-amber-700" },
  { value: "RED", label: "Red", badge: "bg-rose-100 text-rose-700" },
];
export const qcResult = (v: string) => find(QC_RESULT, v);

export const DEFECT_TYPE: Option[] = [
  { value: "OLCU", label: "Ölçü Dışı", badge: "bg-rose-100 text-rose-700" },
  { value: "YUZEY", label: "Yüzey / Çapak", badge: "bg-amber-100 text-amber-700" },
  { value: "CATLAK", label: "Çatlak / Kırık", badge: "bg-rose-100 text-rose-700" },
  { value: "MALZEME", label: "Malzeme Hatası", badge: "bg-orange-100 text-orange-700" },
  { value: "MONTAJ", label: "Montaj / Diş", badge: "bg-violet-100 text-violet-700" },
  { value: "DIGER", label: "Diğer", badge: "bg-slate-100 text-slate-600" },
];
export const defectType = (v: string) => find(DEFECT_TYPE, v);

export const QUOTE_STATUS: Option[] = [
  { value: "TASLAK", label: "Taslak", badge: "bg-white text-slate-700 border border-slate-300 shadow-sm dark:bg-slate-500/10 dark:text-slate-400 dark:border-slate-500/20 dark:shadow-none" },
  { value: "GONDERILDI", label: "Gönderildi", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400 border border-transparent dark:border-sky-500/20" },
  { value: "REVIZE", label: "Revize / Pazarlık", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-transparent dark:border-amber-500/20" },
  { value: "KABUL", label: "Onaylandı", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-transparent dark:border-emerald-500/20" },
  { value: "RED", label: "Kaybedildi", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-transparent dark:border-rose-500/20" },
];
export const quoteStatus = (v: string) => find(QUOTE_STATUS, v);

export const DOC_TYPE: Option[] = [
  { value: "DXF", label: "DXF", badge: "bg-sky-100 text-sky-700" },
  { value: "DWG", label: "DWG", badge: "bg-indigo-100 text-indigo-700" },
  { value: "STEP", label: "STEP", badge: "bg-violet-100 text-violet-700" },
  { value: "SLDPRT", label: "SolidWorks", badge: "bg-rose-100 text-rose-700" },
  { value: "PDF", label: "PDF", badge: "bg-amber-100 text-amber-700" },
  { value: "DIGER", label: "Diğer", badge: "bg-slate-100 text-slate-600" },
];
export const docType = (v: string) => find(DOC_TYPE, v);

export const NOTIF_CHANNEL: Option[] = [
  { value: "UYGULAMA", label: "Uygulama", badge: "bg-sky-100 text-sky-700" },
  { value: "EPOSTA", label: "E-posta", badge: "bg-indigo-100 text-indigo-700" },
  { value: "SMS", label: "SMS", badge: "bg-amber-100 text-amber-700" },
  { value: "WHATSAPP", label: "WhatsApp", badge: "bg-emerald-100 text-emerald-700" },
];
export const notifChannel = (v: string) => find(NOTIF_CHANNEL, v);

export const NOTIF_TYPE: Option[] = [
  { value: "STOK", label: "Kritik Stok", badge: "bg-rose-100 text-rose-700" },
  { value: "SIPARIS", label: "Sipariş", badge: "bg-sky-100 text-sky-700" },
  { value: "TERMIN", label: "Termin / Vade", badge: "bg-amber-100 text-amber-700" },
  { value: "BAKIM", label: "Bakım / Arıza", badge: "bg-orange-100 text-orange-700" },
  { value: "GENEL", label: "Genel", badge: "bg-slate-100 text-slate-600" },
];
export const notifType = (v: string) => find(NOTIF_TYPE, v);

export const INVOICE_STATUS: Option[] = [
  { value: "TASLAK", label: "Taslak", badge: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300" },
  { value: "KESILDI", label: "Kesildi", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300" },
  { value: "IPTAL", label: "İptal", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" },
];
export const invoiceStatus = (v: string) => find(INVOICE_STATUS, v);

export const INVOICE_PAYMENT_STATUS: Option[] = [
  { value: "ODENMEDI", label: "Ödenmedi", badge: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300" },
  { value: "KISMEN_ODENDI", label: "Kısmen Ödendi", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" },
  { value: "ODENDI", label: "Ödendi", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" },
];
export const invoicePaymentStatus = (v: string) => find(INVOICE_PAYMENT_STATUS, v);

export const INVOICE_TYPE: Option[] = [
  { value: "SATIS", label: "Satış Faturası", badge: "bg-emerald-100 text-emerald-700" },
  { value: "ALIS", label: "Alış Faturası", badge: "bg-sky-100 text-sky-700" },
];
export const invoiceType = (v: string) => find(INVOICE_TYPE, v);

export const EXPENSE_PAYMENT_METHOD: Option[] = [
  { value: "NAKIT", label: "Nakit", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" },
  { value: "KART", label: "Kredi/Banka Kartı", badge: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-400" },
  { value: "BANKA", label: "Banka Transferi", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-400" },
];
export const expensePaymentMethod = (v: string) => find(EXPENSE_PAYMENT_METHOD, v);

export const EXPENSE_RECEIPT_TYPE: Option[] = [
  { value: "FIS", label: "Perakende Satış Fişi", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400" },
  { value: "FATURA", label: "Fatura (Resmi)", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" },
  { value: "MAKBUZ", label: "Makbuz", badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-400" },
  { value: "YOK", label: "Belge Yok", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400" },
];
export const expenseReceiptType = (v: string) => find(EXPENSE_RECEIPT_TYPE, v);

export const EXPENSE_REIMBURSEMENT_STATUS: Option[] = [
  { value: "GEREKMEZ", label: "İade Gerekmez (Şirket öder)", badge: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-400" },
  { value: "BEKLIYOR", label: "Personele İade Bekliyor", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400" },
  { value: "ODENDI", label: "Personele Ödendi", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" },
];
export const expenseReimbursementStatus = (v: string) => find(EXPENSE_REIMBURSEMENT_STATUS, v);

export const EXPENSE_STATUS: Option[] = [
  { value: "ONAY_BEKLIYOR", label: "Onay Bekliyor", badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400" },
  { value: "ONAYLANDI", label: "Onaylandı", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" },
  { value: "REDDEDILDI", label: "Reddedildi", badge: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400" },
];
export const expenseStatus = (v: string) => find(EXPENSE_STATUS, v);

export const EXPENSE_CATEGORY_CODES = [
  "AKARYAKIT_ULASIM",
  "HIRDAVAT_ATOLYE_SARF",
  "YEMEK_MUTFAK",
  "KARGO_NAKLIYE",
  "TAMIR_BAKIM",
  "OFIS_KIRTASIYE",
  "DIS_HIZMET",
] as const;
export type ExpenseCategoryCode = (typeof EXPENSE_CATEGORY_CODES)[number];
