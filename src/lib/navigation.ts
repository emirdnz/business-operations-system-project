import type { LucideIcon } from "lucide-react";
import {
  Users,
  Factory,
  Truck,
  Boxes,
  Banknote,
  FolderArchive,
  UserCog,
  BarChart3,
  Settings,
  LayoutDashboard,
  Radar,
  Calculator,
} from "lucide-react";
import { MODULES, getModuleBySlug, type AppModule } from "@/lib/modules";

export type HubId =
  | "satis"
  | "uretim"
  | "canli-izleme"
  | "lojistik"
  | "stok"
  | "finans"
  | "muhasebe"
  | "varlik"
  | "ik"
  | "raporlar"
  | "sistem";

export interface HubModuleLink {
  slug: string;
  path: string;
  title: string;
  menuTitle: string;
  description: string;
  tooltip: string;
}

export interface HubConfig {
  id: HubId;
  title: string;
  shortTitle: string;
  description: string;
  icon: LucideIcon;
  moduleSlugs: string[];
}

const SLUG_TO_HUB: Record<string, HubId> = {
  crm: "satis",
  "web-entegrasyonu": "satis",
  teklif: "satis",
  siparis: "satis",
  "sikayet-iade": "satis",
  "uretim-takip": "uretim",
  "mrp-bom": "uretim",
  "is-emri": "uretim",
  "kapasite-takvimi": "uretim",
  kalite: "uretim",
  "canli-izleme": "canli-izleme",
  "canli-izleme-tezgahlar": "canli-izleme",
  teslimat: "lojistik",
  stok: "stok",
  "stok-hareketler": "stok",
  "kesici-takim": "stok",
  "satin-alma": "stok",
  finans: "finans",
  "finans/hizli-fis": "finans",
  fatura: "finans",
  "cek-senet": "finans",
  "sgk-vergi": "finans",
  "luca-kopru": "finans",
  muhasebe: "muhasebe",
  "muhasebe/fisler": "muhasebe",
  "muhasebe/hesap-plani": "muhasebe",
  "muhasebe/mizan": "muhasebe",
  "muhasebe/cari-esleme": "muhasebe",
  belge: "varlik",
  demirbas: "varlik",
  "makine-bakim": "varlik",
  personel: "ik",
  "personel-puantaj": "ik",
  "vardiya-izin": "ik",
  "maas-avans": "ik",
  dashboard: "raporlar",
  raporlama: "raporlar",
  "patron-ekrani": "raporlar",
  rbac: "sistem",
  ayarlar: "sistem",
  yedekleme: "sistem",
  "maliyet-hesaplama": "sistem",
  "log-izleme": "sistem",
};

export const HUBS: HubConfig[] = [
  {
    id: "satis",
    title: "Müşteri & Satış",
    shortTitle: "Satış",
    description: "CRM, teklif, sipariş ve online kanal yönetimi.",
    icon: Users,
    moduleSlugs: ["crm", "teklif", "siparis", "web-entegrasyonu", "sikayet-iade"],
  },
  {
    id: "uretim",
    title: "Üretim",
    shortTitle: "Üretim",
    description: "İş emri, kalite kontrol ve üretim planlama.",
    icon: Factory,
    moduleSlugs: [
      "uretim-takip",
      "is-emri",
      "kalite",
      "mrp-bom",
      "kapasite-takvimi",
    ],
  },
  {
    id: "canli-izleme",
    title: "Canlı İzleme",
    shortTitle: "Canlı İzleme",
    description: "Endüstri 4.0: CNC tezgahlarından anlık veri ve durum izleme.",
    icon: Radar,
    moduleSlugs: ["canli-izleme", "canli-izleme-tezgahlar"],
  },
  {
    id: "lojistik",
    title: "Lojistik",
    shortTitle: "Lojistik",
    description: "Sevkiyat, teslimat ve kargo takibi.",
    icon: Truck,
    moduleSlugs: ["teslimat"],
  },
  {
    id: "stok",
    title: "Stok & Satınalma",
    shortTitle: "Stok",
    description: "Hammadde, hareketler, kesici takım ve satın alma.",
    icon: Boxes,
    moduleSlugs: ["stok", "kesici-takim", "satin-alma"],
  },
  {
    id: "finans",
    title: "Finans",
    shortTitle: "Finans",
    description: "Nakit, fatura, çek/senet ve muhasebe köprüsü.",
    icon: Banknote,
    moduleSlugs: ["finans", "finans/hizli-fis", "fatura", "cek-senet", "sgk-vergi", "luca-kopru"],
  },
  {
    id: "muhasebe",
    title: "Muhasebe",
    shortTitle: "Muhasebe",
    description: "Fiş, hesap planı, mizan ve cari hesap eşleme.",
    icon: Calculator,
    moduleSlugs: [
      "muhasebe/fisler",
      "muhasebe/hesap-plani",
      "muhasebe/mizan",
      "muhasebe/cari-esleme",
    ],
  },
  {
    id: "varlik",
    title: "Teknik & Varlık",
    shortTitle: "Varlık",
    description: "Teknik arşiv, demirbaş ve makine bakım.",
    icon: FolderArchive,
    moduleSlugs: ["belge", "demirbas", "makine-bakim"],
  },
  {
    id: "ik",
    title: "İnsan Kaynakları",
    shortTitle: "İK",
    description: "Personel, puantaj ve bordro.",
    icon: UserCog,
    moduleSlugs: ["personel"],
  },
  {
    id: "raporlar",
    title: "Raporlar",
    shortTitle: "Raporlar",
    description: "Finansal ve operasyonel analitik raporlar.",
    icon: BarChart3,
    moduleSlugs: ["dashboard", "raporlama", "patron-ekrani"],
  },
  {
    id: "sistem",
    title: "Sistem & Ayarlar",
    shortTitle: "Sistem",
    description: "Ayarlar, yetkiler ve güvenlik.",
    icon: Settings,
    moduleSlugs: ["rbac", "ayarlar", "yedekleme", "maliyet-hesaplama", "log-izleme"],
  },
];

const HUB_MAP = new Map(HUBS.map((h) => [h.id, h]));

const ROLE_HUB_IDS: Record<string, HubId[]> = {
  ADMIN: ["satis", "uretim", "canli-izleme", "lojistik", "stok", "finans", "muhasebe", "varlik", "ik", "raporlar", "sistem"],
  YONETIM: ["satis", "uretim", "canli-izleme", "lojistik", "stok", "finans", "muhasebe", "varlik", "ik", "raporlar", "sistem"],
  MUHASEBE: ["finans", "muhasebe", "satis", "ik", "varlik", "raporlar"],
  URETIM_SEFI: ["uretim", "canli-izleme", "lojistik", "stok", "varlik", "satis"],
  DEPO: ["stok", "uretim", "lojistik"],
  SATIS: ["satis", "uretim", "lojistik"],
  OPERATOR: ["uretim", "canli-izleme", "stok", "finans"],
  IZLEYICI: ["satis", "uretim", "canli-izleme", "lojistik", "stok", "finans", "muhasebe", "varlik", "ik", "raporlar", "sistem"],
  PORTAL: [],
};

const ROLE_HUB_MODULE_FILTER: Record<string, Partial<Record<HubId, string[]>>> = {
  MUHASEBE: {
    finans: ["finans", "finans/hizli-fis", "fatura", "luca-kopru", "cek-senet", "sgk-vergi"],
    muhasebe: [
      "muhasebe/fisler",
      "muhasebe/hesap-plani",
      "muhasebe/mizan",
      "muhasebe/cari-esleme",
    ],
    satis: ["crm", "siparis"],
    ik: ["personel", "maas-avans"],
    varlik: ["demirbas"],
    raporlar: ["dashboard", "patron-ekrani"],
  },
  YONETIM: {
    sistem: ["maliyet-hesaplama"],
  },
  DEPO: { uretim: ["is-emri"] },
  SATIS: { uretim: ["uretim-takip"], lojistik: ["teslimat"] },
  OPERATOR: {
    uretim: ["is-emri", "kalite"],
    stok: ["kesici-takim"],
    finans: ["finans/hizli-fis"],
  },
};

const MODULE_ACCESS_ROLES: Record<string, readonly string[]> = {
  crm: ["ADMIN", "YONETIM", "URETIM_SEFI", "DEPO", "MUHASEBE"],
  teklif: ["ADMIN", "YONETIM"],
  fatura: ["ADMIN", "YONETIM", "MUHASEBE"],
  finans: ["ADMIN", "YONETIM", "MUHASEBE"],
  "finans/hizli-fis": ["ADMIN", "YONETIM", "MUHASEBE", "OPERATOR", "URETIM_SEFI"],
  "luca-kopru": ["ADMIN", "YONETIM", "MUHASEBE"],
  "maas-avans": ["ADMIN", "YONETIM", "MUHASEBE"],
  "personel-puantaj": ["ADMIN", "YONETIM"],
  dashboard: ["ADMIN", "YONETIM", "MUHASEBE"],
  raporlama: ["ADMIN", "YONETIM"],
  "patron-ekrani": ["ADMIN", "YONETIM", "MUHASEBE"],
  rbac: ["ADMIN"],
  ayarlar: ["ADMIN"],
  yedekleme: ["ADMIN"],
  "maliyet-hesaplama": ["ADMIN", "YONETIM"],
  demirbas: ["ADMIN", "YONETIM", "MUHASEBE", "URETIM_SEFI"],
  "kesici-takim": ["ADMIN", "YONETIM", "URETIM_SEFI", "DEPO", "OPERATOR"],
  muhasebe: ["ADMIN", "YONETIM", "MUHASEBE"],
  "muhasebe/fisler": ["ADMIN", "YONETIM", "MUHASEBE"],
  "muhasebe/hesap-plani": ["ADMIN", "YONETIM", "MUHASEBE"],
  "muhasebe/mizan": ["ADMIN", "YONETIM", "MUHASEBE"],
  "muhasebe/cari-esleme": ["ADMIN", "YONETIM", "MUHASEBE"],
};

const MENU_SHORT: Record<string, string> = {
  crm: "Müşteri (CRM)",
  "web-entegrasyonu": "Online Sipariş",
  teklif: "Teklif",
  siparis: "Sipariş",
  "uretim-takip": "Üretim Takip",
  "is-emri": "İş Emri",
  kalite: "Kalite",
  teslimat: "Teslimat",
  "mrp-bom": "MRP & BOM",
  "kapasite-takvimi": "Kapasite Takvimi",
  "canli-izleme": "Kameralar",
  "canli-izleme-tezgahlar": "Tezgahlar (IoT)",
  "sikayet-iade": "Şikâyet & İade",
  stok: "Stok Kartları",
  "stok-hareketler": "Stok Hareketleri",
  "kesici-takim": "Kesici Takım",
  "satin-alma": "Satın Alma",
  finans: "Nakit & Cari",
  "finans/hizli-fis": "Hızlı Fiş",
  fatura: "Fatura",
  "cek-senet": "Çek & Senet",
  "sgk-vergi": "SGK & Vergi",
  "luca-kopru": "Luca Köprü",
  "muhasebe/fisler": "Fiş İşlemleri",
  "muhasebe/hesap-plani": "Hesap Planı",
  "muhasebe/mizan": "Mizan",
  "muhasebe/cari-esleme": "Cari Hesap Eşleme",
  muhasebe: "Muhasebe",
  belge: "Teknik Arşiv",
  demirbas: "Demirbaş",
  "makine-bakim": "Makine & Bakım",
  personel: "Personel",
  "personel-puantaj": "Puantaj & Vardiya",
  "vardiya-izin": "Vardiya & İzin",
  "maas-avans": "Bordro & Avans",
  dashboard: "KPI Paneli",
  raporlama: "Raporlar",
  "patron-ekrani": "Patron Ekranı",
  rbac: "Yetkiler",
  ayarlar: "Ayarlar",
  yedekleme: "Yedekleme",
  "maliyet-hesaplama": "Maliyet Ayarları",
};

const VIRTUAL_LINKS: Record<
  string,
  { title: string; description: string; tooltip: string; path: string }
> = {
  "stok-hareketler": {
    title: "Stok Hareketleri",
    description: "Giriş, çıkış ve transfer hareketlerinin listesi.",
    tooltip: "Stok giriş, çıkış ve transfer hareketlerini lot bazında izleyin.",
    path: "/modul/stok/hareketler",
  },
  "personel-puantaj": {
    title: "Puantaj & Vardiya",
    description: "Günlük vardiya girişi ve son kayıtlar.",
    tooltip: "Personel vardiya ataması ve puantaj.",
    path: "/modul/personel/puantaj",
  },
  "patron-ekrani": {
    title: "Patron Ekranı",
    description: "Vade yaşlandırma ve sipariş bazlı net kâr paneli.",
    tooltip: "Nakit vade yaşlandırma ve sipariş kârlılığı — yönetim muhasebesi.",
    path: "/modul/raporlama/patron-ekrani",
  },
};

function menuTitleFor(slug: string, fallback: string): string {
  return MENU_SHORT[slug] ?? fallback;
}

function modulePath(slug: string): string {
  if (VIRTUAL_LINKS[slug]) return VIRTUAL_LINKS[slug].path;
  if (slug === "stok") return "/modul/stok";
  if (slug === "canli-izleme-tezgahlar") return "/modul/canli-izleme/tezgahlar";
  return `/modul/${slug}`;
}

function roleHasHub(role: string, hubId: HubId): boolean {
  const ids = ROLE_HUB_IDS[role];
  if (!ids) return false;
  return ids.includes(hubId);
}

export function canAccessNavModule(role: string, slug: string): boolean {
  if (!role || role === "PORTAL") return false;

  const hubId = SLUG_TO_HUB[slug];
  if (!hubId || !roleHasHub(role, hubId)) return false;

  if (role === "IZLEYICI") return true;

  const hubFilter = ROLE_HUB_MODULE_FILTER[role]?.[hubId];
  if (hubFilter) {
    const gateSlug =
      slug === "stok-hareketler"
        ? "stok"
        : slug === "personel-puantaj"
          ? "personel"
          : slug;
    if (!hubFilter.includes(gateSlug) && !hubFilter.includes(slug)) return false;
  }

  const allowed = MODULE_ACCESS_ROLES[slug];
  if (allowed && !allowed.includes(role)) return false;

  return true;
}

function buildLink(slug: string): HubModuleLink | null {
  const virtual = VIRTUAL_LINKS[slug];
  if (virtual) {
    return {
      slug,
      path: virtual.path,
      title: virtual.title,
      menuTitle: menuTitleFor(slug, virtual.title),
      description: virtual.description,
      tooltip: virtual.tooltip,
    };
  }

  const mod = getModuleBySlug(slug);
  if (!mod) return null;

  return {
    slug: mod.slug,
    path: modulePath(mod.slug),
    title: mod.title,
    menuTitle: menuTitleFor(mod.slug, mod.title),
    description: mod.description,
    tooltip: mod.tooltip,
  };
}

function resolveHubModules(hub: HubConfig, role: string): HubModuleLink[] {
  if (!roleHasHub(role, hub.id)) return [];

  const filter = ROLE_HUB_MODULE_FILTER[role]?.[hub.id];
  const baseSlugs = filter ?? hub.moduleSlugs;

  const candidateSlugs: string[] = [...baseSlugs];

  if (hub.id === "stok" && canAccessNavModule(role, "stok")) {
    const stokIdx = candidateSlugs.indexOf("stok");
    const insertAt = stokIdx >= 0 ? stokIdx + 1 : 1;
    if (!candidateSlugs.includes("stok-hareketler")) {
      candidateSlugs.splice(insertAt, 0, "stok-hareketler");
    }
  }

  const links: HubModuleLink[] = [];
  const seen = new Set<string>();

  for (const slug of candidateSlugs) {
    if (seen.has(slug)) continue;
    if (!canAccessNavModule(role, slug)) continue;
    const link = buildLink(slug);
    if (!link) continue;
    seen.add(slug);
    links.push(link);
  }

  return links;
}

export function getHubById(id: HubId): HubConfig | undefined {
  return HUB_MAP.get(id);
}

export function getHubForSlug(slug: string): HubId | undefined {
  if (slug === "hareketler") return "stok";
  return SLUG_TO_HUB[slug];
}

export function getHubForPath(pathname: string): HubId | undefined {
  if (pathname.startsWith("/hub/")) {
    const id = pathname.split("/")[2] as HubId;
    return HUB_MAP.has(id) ? id : undefined;
  }
  if (pathname.startsWith("/modul/")) {
    const parts = pathname.split("/");
    const slug = parts[2];
    if (slug === "stok" && parts[3] === "hareketler") return "stok";
    if (slug === "raporlama" && parts[3] === "patron-ekrani") return "raporlar";
    if (slug === "personel" && parts[3] === "puantaj") return "ik";
    if (slug === "canli-izleme") return "canli-izleme";
    return getHubForSlug(slug);
  }
  return undefined;
}

export function getModuleSlugFromPath(pathname: string | null | undefined): string | null {
  if (!pathname?.startsWith("/modul/")) return null;
  const parts = pathname.split("/").filter(Boolean);
  const slug = parts[1];
  if (!slug) return null;
  if (slug === "stok" && parts[2] === "hareketler") return "stok-hareketler";
  if (slug === "raporlama" && parts[2] === "patron-ekrani") return "patron-ekrani";
  if (slug === "personel" && parts[2] === "puantaj") return "personel-puantaj";
  if (slug === "finans" && parts[2] === "hizli-fis") return "finans/hizli-fis";
  if (slug === "muhasebe" && parts[2] === "fisler") return "muhasebe/fisler";
  if (slug === "muhasebe" && parts[2] === "hesap-plani") return "muhasebe/hesap-plani";
  if (slug === "muhasebe" && parts[2] === "mizan") return "muhasebe/mizan";
  if (slug === "muhasebe" && parts[2] === "cari-esleme") return "muhasebe/cari-esleme";
  if (slug === "canli-izleme" && parts[2] === "tezgahlar") return "canli-izleme-tezgahlar";
  if (slug === "personel") return "personel";
  return slug;
}

export function getNavHubsForRole(role: string): HubConfig[] {
  const ids = ROLE_HUB_IDS[role] ?? [];
  return ids
    .map((id) => HUB_MAP.get(id)!)
    .filter(Boolean)
    .filter((hub) => resolveHubModules(hub, role).length > 0);
}

export function getHubModules(hubId: HubId, role: string): HubModuleLink[] {
  const hub = getHubById(hubId);
  if (!hub) return [];
  return resolveHubModules(hub, role);
}

export function getSidebarNavGroups(role: string): { hub: HubConfig; modules: HubModuleLink[] }[] {
  if (!role || role === "PORTAL") return [];
  return getNavHubsForRole(role)
    .map((hub) => ({ hub, modules: resolveHubModules(hub, role) }))
    .filter((g) => g.modules.length > 0);
}

export function getSearchableModulesForRole(role: string): AppModule[] {
  const hubs = getNavHubsForRole(role);
  const slugs = new Set<string>();
  for (const hub of hubs) {
    for (const link of resolveHubModules(hub, role)) {
      if (VIRTUAL_LINKS[link.slug]) continue;
      slugs.add(link.slug);
    }
  }
  return MODULES.filter((m) => slugs.has(m.slug));
}

export function getDefaultHubPath(hubId: HubId, role: string): string {
  const modules = getHubModules(hubId, role);
  if (modules.length === 0) return `/hub/${hubId}`;
  if (hubId === "finans") {
    const nakit = modules.find((m) => m.slug === "finans");
    if (nakit) return nakit.path;
  }
  return modules[0].path;
}

export const HOME_NAV = {
  href: "/",
  title: "Genel Bakış",
  icon: LayoutDashboard,
  tooltip: "İşletmenin genel durumunu, sipariş ve üretim özetlerini anlık olarak takip edin.",
};
