export type Locale = "tr" | "en";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "erp-lang";

export function isLocale(value: unknown): value is Locale {
  return value === "tr" || value === "en";
}

const tr = {
  "app.subtitle": "İş Yönetim Sistemi",
  "shell.openMenu": "Menüyü aç",

  "sidebar.closeMenu": "Menüyü kapat",
  "sidebar.close": "Kapat",
  "sidebar.searchPlaceholder": "Menüde ara (örn. fatura)...",
  "sidebar.home": "Genel Bakış",
  "sidebar.homeInfo": "Genel bakış bilgisi",
  "sidebar.modules": "Modüller",
  "sidebar.noMenuForRole": "Bu rol için görüntülenecek menü yok.",
  "sidebar.search": "Arama",
  "sidebar.notFound": "Menüde bulunamadı. Farklı bir kelime deneyin.",
  "sidebar.moduleInfo": "Modül bilgisi",
  "sidebar.noSession": "Oturum bilgisi yok",
  "sidebar.logout": "Çıkış yap",
  "sidebar.changePassword": "Şifremi değiştir",

  "settings.back": "Genel Bakış",
  "settings.module": "Modül 19",
  "settings.badge": "SİSTEM & AYARLAR",
  "settings.title": "Firma Ayarları",
  "settings.subtitle": "Firma profil bilgileri, banka hesapları, unvan, adres ve vergi bilgileri.",
  "settings.productionTitle": "Üretim Planlama",
  "settings.productionText": "Vardiya şablonları, fabrika takvimi, tatil günleri ve kapasite motoru ayarları.",
  "settings.productionLink": "Fabrika Takvimi Ayarları →",

  "language.title": "Dil / Language",
  "language.text": "Ekranların dili. Seçim çıkışa kadar geçerli; her giriş Türkçe başlar.",
} as const;

export type MessageKey = keyof typeof tr;

const en: Record<MessageKey, string> = {
  "app.subtitle": "Business Management System",
  "shell.openMenu": "Open menu",

  "sidebar.closeMenu": "Close menu",
  "sidebar.close": "Close",
  "sidebar.searchPlaceholder": "Search the menu (e.g. invoice)...",
  "sidebar.home": "Overview",
  "sidebar.homeInfo": "About the overview",
  "sidebar.modules": "Modules",
  "sidebar.noMenuForRole": "No menu for this role.",
  "sidebar.search": "Search",
  "sidebar.notFound": "Nothing found in the menu. Try another word.",
  "sidebar.moduleInfo": "About this module",
  "sidebar.noSession": "Not signed in",
  "sidebar.logout": "Sign out",
  "sidebar.changePassword": "Change my password",

  "settings.back": "Overview",
  "settings.module": "Module 19",
  "settings.badge": "SYSTEM & SETTINGS",
  "settings.title": "Company Settings",
  "settings.subtitle": "Company profile, bank accounts, title, address and tax details.",
  "settings.productionTitle": "Production Planning",
  "settings.productionText": "Shift templates, factory calendar, holidays and capacity engine settings.",
  "settings.productionLink": "Factory Calendar Settings →",

  "language.title": "Dil / Language",
  "language.text": "Language of the screens. Applies until you log out; every login starts in Turkish.",
};

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { tr, en };

export function translate(locale: Locale, key: MessageKey): string {
  return MESSAGES[locale][key] ?? tr[key];
}

export const LOCALE_NAMES: Record<Locale, string> = { tr: "Türkçe", en: "English" };

const HUB_EN: Record<string, string> = {
  satis: "Sales",
  uretim: "Production",
  "canli-izleme": "Live Monitoring",
  lojistik: "Logistics",
  stok: "Stock",
  finans: "Finance",
  muhasebe: "Accounting",
  varlik: "Assets",
  ik: "HR",
  raporlar: "Reports",
  sistem: "System",
};

const MODULE_EN: Record<string, { menu: string; title: string }> = {
  crm: { menu: "Customers (CRM)", title: "Customers & Suppliers (CRM)" },
  "web-entegrasyonu": { menu: "Online Orders", title: "Online Order Management" },
  teklif: { menu: "Quotes", title: "Quotes & Sales Pipeline" },
  siparis: { menu: "Orders", title: "Orders & Operations" },
  "uretim-takip": { menu: "Production Tracking", title: "Order & Production Tracking" },
  "mrp-bom": { menu: "MRP & BOM", title: "Material Requirements (MRP) & Bill of Materials (BOM)" },
  "is-emri": { menu: "Work Orders", title: "Work Orders & Routing" },
  "kapasite-takvimi": { menu: "Capacity Calendar", title: "Capacity Calendar" },
  kalite: { menu: "Quality", title: "Quality Control & Scrap" },
  "sikayet-iade": { menu: "Complaints & Returns", title: "Customer Complaints & Returns" },
  teslimat: { menu: "Deliveries", title: "Delivery & Logistics" },
  belge: { menu: "Technical Archive", title: "Technical Drawing Archive" },
  demirbas: { menu: "Fixed Assets", title: "Inventory & Fixed Assets" },
  "makine-bakim": { menu: "Machines & Maintenance", title: "Machine Park & Maintenance" },
  stok: { menu: "Stock Cards", title: "Raw Materials & Stock" },
  "stok-hareketler": { menu: "Stock Movements", title: "Stock Movements" },
  "kesici-takim": { menu: "Cutting Tools", title: "Cutting Tools & Consumables" },
  "satin-alma": { menu: "Purchasing", title: "Purchase Requests" },
  finans: { menu: "Cash & Accounts", title: "Finance & Account Tracking" },
  "finans/hizli-fis": { menu: "Quick Receipt", title: "Quick Receipt / Expense Entry" },
  fatura: { menu: "Invoices", title: "Invoices & Account Tracking" },
  "cek-senet": { menu: "Cheques & Notes", title: "Cheques & Promissory Notes" },
  "sgk-vergi": { menu: "Social Security & Tax", title: "Social Security & Tax Calendar" },
  "luca-kopru": { menu: "Luca Bridge", title: "Luca Excel Bridge" },
  muhasebe: { menu: "Accounting", title: "Accounting Modules" },
  "muhasebe/fisler": { menu: "Vouchers", title: "Voucher Operations" },
  "muhasebe/hesap-plani": { menu: "Chart of Accounts", title: "Chart of Accounts" },
  "muhasebe/mizan": { menu: "Trial Balance", title: "Trial Balance" },
  "muhasebe/cari-esleme": { menu: "Account Matching", title: "Account Matching" },
  personel: { menu: "Staff", title: "Staff Information" },
  "personel-puantaj": { menu: "Timesheet & Shifts", title: "Timesheet & Shifts" },
  "vardiya-izin": { menu: "Shifts & Leave", title: "Shift & Leave Tracking" },
  "maas-avans": { menu: "Payroll & Advances", title: "Salary Advances & Overtime" },
  dashboard: { menu: "KPI Dashboard", title: "KPI & Dashboard" },
  raporlama: { menu: "Reports", title: "Reports & Analytics" },
  "patron-ekrani": { menu: "Owner's Screen", title: "Owner's Screen" },
  "canli-izleme": { menu: "Cameras", title: "Cameras" },
  "canli-izleme-tezgahlar": { menu: "Machines (IoT)", title: "Machines (IoT)" },
  rbac: { menu: "Permissions", title: "Roles & Permissions (RBAC)" },
  ayarlar: { menu: "Settings", title: "System & Settings" },
  yedekleme: { menu: "Backup", title: "Backup & Recovery" },
  "maliyet-hesaplama": { menu: "Cost Settings", title: "Cost Calculation Settings" },
  "log-izleme": { menu: "Log Monitoring", title: "Log Monitoring" },
};

const ROLE_EN: Record<string, string> = {
  ADMIN: "Administrator",
  YONETIM: "Management",
  MUHASEBE: "Accounting",
  URETIM_SEFI: "Production Manager",
  DEPO: "Warehouse",
  SATIS: "Sales",
  OPERATOR: "Operator",
  IZLEYICI: "Viewer",
  PORTAL: "Customer Portal",
};

export function hubName(locale: Locale, hubId: string, turkish: string): string {
  return locale === "en" ? (HUB_EN[hubId] ?? turkish) : turkish;
}

export function moduleNames(
  locale: Locale,
  slug: string,
  turkish: { menuTitle: string; title: string },
): { menuTitle: string; title: string } {
  if (locale !== "en") return turkish;
  const en = MODULE_EN[slug];
  return en ? { menuTitle: en.menu, title: en.title } : turkish;
}

export function roleName(locale: Locale, role: string, turkish: string): string {
  return locale === "en" ? (ROLE_EN[role] ?? turkish) : turkish;
}

export function englishTexts(): string[] {
  return [
    ...Object.values(en),
    ...Object.values(HUB_EN),
    ...Object.values(MODULE_EN).flatMap((m) => [m.menu, m.title]),
    ...Object.values(ROLE_EN),
  ];
}
