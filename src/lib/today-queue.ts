import { prisma } from "@/lib/prisma";
import { demoFilter, sharedScope, financialScopeWhere } from "@/lib/demo-scope";
import { moneyNum } from "@/lib/money";
import { orderStatus, workOrderDelayReason } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";
import { UNPAID_INVOICE_WHERE } from "@/lib/cari-balance";

export type TaskTone = "urgent" | "warning" | "info" | "neutral";

export interface TodayTask {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  badge?: string;
  tone?: TaskTone;
  meta?: string;
  details?: { label: string; value: string }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function fullDate(d: Date) {
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function dayDiff(from: Date, to: Date) {
  return Math.floor((new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / DAY_MS);
}

function dueLine(due: Date, now: Date, remainingLabel = "Termine kalan") {
  const d = dayDiff(due, now);
  return d > 0 ? { label: "Gecikme", value: `${d} gün` } : { label: remainingLabel, value: d === 0 ? "Bugün" : `${-d} gün` };
}

function whenLine(label: string, d: Date, now: Date) {
  const ago = dayDiff(d, now);
  return { label, value: `${fullDate(d)}${ago > 0 ? ` · ${ago} gün önce` : ago === 0 ? " · bugün" : ""}` };
}

function invoiceDetails(inv: { issueDate: Date; dueDate: Date; totalAmount: unknown; currency: string }, now: Date) {
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(inv.dueDate).setHours(0, 0, 0, 0)) / DAY_MS);
  const amount = Number(inv.totalAmount);
  return [
    { label: "Kesim tarihi", value: fullDate(inv.issueDate) },
    { label: "Vade tarihi", value: fullDate(inv.dueDate) },
    days > 0
      ? { label: "Gecikme", value: `${days} gün` }
      : { label: "Vadeye kalan", value: days === 0 ? "Bugün" : `${-days} gün` },
    {
      label: "Tutar",
      value: new Intl.NumberFormat("tr-TR", { style: "currency", currency: inv.currency || "TRY", maximumFractionDigits: 0 }).format(amount),
    },
  ];
}

export interface TodaySection {
  id: string;
  title: string;
  hint: string;
  hubHref?: string;
  emptyMessage: string;
  tasks: TodayTask[];
}

function fmtDate(d: Date) {
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

async function overdueInvoices(finWhere: ReturnType<typeof financialScopeWhere>, limit = 5): Promise<TodayTask[]> {
  const now = new Date();
  const rows = await prisma.invoice.findMany({
    where: {
      ...finWhere,
      type: "SATIS",
      dueDate: { lt: now },
      ...UNPAID_INVOICE_WHERE,
    },
    include: { customer: { select: { companyName: true } } },
    orderBy: { dueDate: "asc" },
    take: limit,
  });
  return rows.map((inv) => ({
    id: `inv-${inv.id}`,
    title: inv.invoiceNo || "Fatura",
    subtitle: inv.customer?.companyName ?? "Müşteri",
    href: `/modul/fatura/${inv.id}`,
    badge: "Vadesi geçti",
    tone: "urgent" as const,
    meta: inv.dueDate ? fmtDate(inv.dueDate) : undefined,
    details: invoiceDetails(inv, now),
  }));
}

async function dueSoonInvoices(finWhere: ReturnType<typeof financialScopeWhere>, limit = 5): Promise<TodayTask[]> {
  const now = new Date();
  const week = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const rows = await prisma.invoice.findMany({
    where: {
      ...finWhere,
      type: "SATIS",
      dueDate: { gte: now, lte: week },
      ...UNPAID_INVOICE_WHERE,
    },
    include: { customer: { select: { companyName: true } } },
    orderBy: { dueDate: "asc" },
    take: limit,
  });
  return rows.map((inv) => ({
    id: `inv-soon-${inv.id}`,
    title: inv.invoiceNo || "Fatura",
    subtitle: inv.customer?.companyName ?? "Müşteri",
    href: `/modul/fatura/${inv.id}`,
    badge: "Bu hafta",
    tone: "warning" as const,
    meta: inv.dueDate ? fmtDate(inv.dueDate) : undefined,
    details: invoiceDetails(inv, now),
  }));
}

async function criticalStockTasks(shared: ReturnType<typeof sharedScope>, limit = 6): Promise<TodayTask[]> {
  const materials = await prisma.material.findMany({
    where: { ...shared, deletedAt: null },
    select: { id: true, code: true, name: true, currentStock: true, criticalLevel: true },
    orderBy: { currentStock: "asc" },
    take: 40,
  });
  return materials
    .filter((m) => m.criticalLevel > 0 && m.currentStock <= m.criticalLevel)
    .slice(0, limit)
    .map((m) => ({
      id: `mat-${m.id}`,
      title: m.name,
      subtitle: m.code,
      href: `/modul/stok/${m.id}`,
      badge: "Kritik",
      tone: "urgent" as const,
      meta: `Stok: ${m.currentStock} / min ${m.criticalLevel}`,
      details: [
        { label: "Mevcut stok", value: String(m.currentStock) },
        { label: "Kritik seviye", value: String(m.criticalLevel) },
      ],
    }));
}

async function pendingPurchaseTasks(shared: ReturnType<typeof sharedScope>, limit = 5): Promise<TodayTask[]> {
  const rows = await prisma.purchaseRequest.findMany({
    where: { ...shared, status: "Onay Bekliyor" },
    include: { material: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  const now = new Date();
  return rows.map((r) => ({
    id: `pr-${r.id}`,
    title: r.material?.name ?? r.itemName ?? "Satın alma talebi",
    subtitle: r.requestNo ?? undefined,
    href: "/modul/satin-alma",
    badge: "Onay bekliyor",
    tone: "warning" as const,
    meta: r.createdAt ? fmtDate(r.createdAt) : undefined,
    details: [
      { label: "Talep no", value: r.requestNo ?? "—" },
      ...(r.createdAt ? [whenLine("Talep tarihi", r.createdAt, now)] : []),
      { label: "Durum", value: "Yönetici onayı bekliyor" },
    ],
  }));
}

async function openQuoteTasks(shared: ReturnType<typeof sharedScope>, limit = 5): Promise<TodayTask[]> {
  const rows = await prisma.quote.findMany({
    where: { ...shared, status: { in: ["TASLAK", "GONDERILDI", "REVIZE"] } },
    include: { customer: { select: { companyName: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const now = new Date();
  const STATE: Record<string, { badge: string; text: string }> = {
    TASLAK: { badge: "Gönderilmedi", text: "Taslak — müşteriye henüz gönderilmedi" },
    GONDERILDI: { badge: "Cevap bekliyor", text: "Müşteriye gönderildi, cevap bekleniyor" },
    REVIZE: { badge: "Pazarlıkta", text: "Revize / pazarlık sürüyor" },
  };
  return rows.map((q) => {
    const state = STATE[q.status] ?? { badge: q.status, text: q.status };
    return {
      id: `qt-${q.id}`,
      title: q.quoteNo || "Teklif",
      subtitle: q.customer?.companyName ?? undefined,
      href: "/modul/teklif",
      badge: state.badge,
      tone: "info" as const,
      meta: fmtTRY(moneyNum(q.totalAmount)),
      details: [
        { label: "Durum", value: state.text },
        whenLine("Hazırlandı", q.createdAt, now),
        ...(q.validUntil
          ? [{ label: "Geçerlilik", value: dayDiff(q.validUntil, now) > 0 ? "Süresi doldu" : fullDate(q.validUntil) }]
          : []),
        { label: "Tutar", value: new Intl.NumberFormat("tr-TR", { style: "currency", currency: q.currency || "TRY", maximumFractionDigits: 0 }).format(moneyNum(q.totalAmount)) },
      ],
    };
  });
}

async function newOrderTasks(scope: { isDemo: boolean }, limit = 5): Promise<TodayTask[]> {
  const rows = await prisma.order.findMany({
    where: { isDemo: scope.isDemo, deletedAt: null, status: "ALINDI" },
    include: { customer: { select: { companyName: true } } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  const now = new Date();
  return rows.map((o) => ({
    id: `ord-${o.id}`,
    title: o.orderNo,
    subtitle: o.customer?.companyName ?? undefined,
    href: "/modul/siparis",
    badge: "Üretime al",
    tone: "warning" as const,
    meta: o.dueDate ? `Termin: ${fmtDate(o.dueDate)}` : undefined,
    details: [
      { label: "Durum", value: "Alındı — iş emri açılmadı" },
      whenLine("Sipariş geldi", o.createdAt, now),
      ...(o.dueDate ? [{ label: "Termin", value: fullDate(o.dueDate) }, dueLine(o.dueDate, now)] : []),
    ],
  }));
}

async function workOrderTasks(scope: { isDemo: boolean }, limit = 6): Promise<TodayTask[]> {
  const now = new Date();
  const rows = await prisma.workOrder.findMany({
    where: {
      deletedAt: null,
      order: { isDemo: scope.isDemo, deletedAt: null },
      status: { in: ["BEKLIYOR", "URETIMDE"] },
    },
    include: {
      order: { include: { customer: { select: { companyName: true } } } },
      steps: { where: { delayReason: { not: null } }, orderBy: { sequence: "desc" }, take: 1, select: { name: true, delayReason: true } },
    },
    orderBy: [{ plannedEnd: "asc" }, { createdAt: "asc" }],
    take: limit,
  });
  return rows.map((wo) => {
    const overdue = wo.plannedEnd && wo.plannedEnd < now && wo.status !== "TAMAMLANDI";
    const stepDelay = wo.steps[0];
    const reasonLine = wo.delayReason
      ? { label: "Gecikme sebebi", value: workOrderDelayReason(wo.delayReason).label }
      : stepDelay?.delayReason
        ? { label: "Gecikme sebebi", value: `${workOrderDelayReason(stepDelay.delayReason).label} (${stepDelay.name} adımı)` }
        : { label: "Gecikme sebebi", value: "Girilmemiş" };
    const note = wo.delayNote?.trim() || wo.notes?.trim();
    return {
      id: `wo-${wo.id}`,
      title: wo.workOrderNo,
      subtitle: wo.order?.customer?.companyName ?? undefined,
      href: `/modul/is-emri/${wo.id}`,
      badge: overdue ? "Gecikti" : wo.status === "URETIMDE" ? "Üretimde" : "Bekliyor",
      tone: overdue ? "urgent" : wo.status === "URETIMDE" ? "info" : "neutral",
      meta: wo.plannedEnd ? `Plan: ${fmtDate(wo.plannedEnd)}` : undefined,
      details: [
        { label: "Sipariş", value: wo.order?.orderNo ?? "—" },
        { label: "Durum", value: wo.status === "URETIMDE" ? "Üretimde" : "Başlamadı, sırada" },
        ...(wo.plannedEnd ? [{ label: "Planlanan bitiş", value: fullDate(wo.plannedEnd) }, dueLine(wo.plannedEnd, now, "Plana kalan")] : []),
        ...(overdue || wo.delayReason ? [reasonLine] : []),
        { label: "Açıklama", value: note || "Girilmemiş" },
        ...(wo.delayUpdatedAt ? [whenLine("Güncellendi", wo.delayUpdatedAt, now)] : []),
      ],
    };
  });
}

async function crmReminderTasks(scope: { isDemo: boolean }, limit = 5): Promise<TodayTask[]> {
  const now = new Date();
  const horizon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const rows = await prisma.customerActivity.findMany({
    where: {
      reminderDate: { gte: now, lte: horizon },
      customer: { isDemo: scope.isDemo, deletedAt: null },
    },
    include: { customer: { select: { id: true, companyName: true } } },
    orderBy: { reminderDate: "asc" },
    take: limit,
  });
  return rows.map((a) => ({
    id: `crm-${a.id}`,
    title: a.title,
    subtitle: a.customer?.companyName ?? undefined,
    href: `/modul/crm/${a.customerId}`,
    badge: "Hatırlatma",
    tone: "info" as const,
    meta: a.reminderDate ? fmtDate(a.reminderDate) : undefined,
  }));
}

async function brokenMachineTasks(shared: ReturnType<typeof sharedScope>, limit = 4): Promise<TodayTask[]> {
  const now = new Date();
  const rows = await prisma.machine.findMany({
    where: { ...shared, status: "ARIZALI" },
    take: limit,
    orderBy: { code: "asc" },
    include: {
      maintenance: { where: { deletedAt: null }, orderBy: { date: "desc" }, take: 1 },
    },
  });
  return rows.map((m) => {
    const rec = m.maintenance[0];
    return {
      id: `mac-${m.id}`,
      title: m.name,
      subtitle: m.code,
      href: "/modul/makine-bakim",
      badge: "Arızalı",
      tone: "urgent" as const,
      details: rec
        ? [
            whenLine("Son kayıt", rec.date, now),
            { label: "Kayıt türü", value: rec.type === "PLANLI" ? "Planlı bakım" : rec.type === "ARIZA" ? "Arıza" : rec.type },
            { label: "Açıklama", value: rec.description?.trim() || "Yazılmamış" },
            { label: "Teknisyen / servis", value: rec.technician?.trim() || "Atanmamış" },
            ...(m.notes?.trim() ? [{ label: "Makine notu", value: m.notes.trim() }] : []),
          ]
        : [
            { label: "Durum", value: "Arızalı" },
            { label: "Arıza kaydı", value: "Girilmemiş — Makine & Bakım'dan açın" },
            ...(m.notes?.trim() ? [{ label: "Makine notu", value: m.notes.trim() }] : []),
          ],
    };
  });
}

async function unbilledDeliveryTasks(scope: { isDemo: boolean }, limit = 5): Promise<TodayTask[]> {
  const rows = await prisma.deliveryNote.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: "ONAYLANDI",
      invoiceId: null,
    },
    include: {
      order: { include: { customer: { select: { companyName: true } } } },
    },
    orderBy: { deliveredAt: "desc" },
    take: limit,
  });
  const now = new Date();
  return rows.map((n) => ({
    id: `dn-${n.id}`,
    title: n.deliveryNo,
    subtitle: n.order.customer?.companyName ?? n.order.orderNo,
    href: "/modul/fatura",
    badge: "Faturala",
    tone: "warning" as const,
    meta: n.deliveredAt ? fmtDate(n.deliveredAt) : undefined,
    details: [
      { label: "Sipariş", value: n.order.orderNo },
      ...(n.deliveredAt ? [whenLine("Teslim edildi", n.deliveredAt, now)] : []),
      { label: "Durum", value: "İrsaliye onaylı, fatura kesilmedi" },
    ],
  }));
}

async function activeOrderTasks(scope: { isDemo: boolean }, limit = 5): Promise<TodayTask[]> {
  const rows = await prisma.order.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: { in: ["ALINDI", "URETIMDE", "KALITE", "SEVK_BEKLIYOR", "KISMI_TESLIM", "FATURA_BEKLIYOR"] },
    },
    include: { customer: { select: { companyName: true } } },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    take: limit,
  });
  const now = new Date();
  return rows.map((o) => {
    const late = o.dueDate ? dayDiff(o.dueDate, now) > 0 : false;
    return {
      id: `ord-active-${o.id}`,
      title: o.orderNo,
      subtitle: o.customer?.companyName ?? undefined,
      href: "/modul/siparis",
      badge: late ? "Termin geçti" : orderStatus(o.status).label,
      tone: late ? ("urgent" as const) : o.status === "ALINDI" ? ("warning" as const) : ("info" as const),
      meta: o.dueDate ? `Termin: ${fmtDate(o.dueDate)}` : undefined,
      details: [
        { label: "Durum", value: orderStatus(o.status).label },
        whenLine("Sipariş geldi", o.createdAt, now),
        ...(o.dueDate ? [{ label: "Termin", value: fullDate(o.dueDate) }, dueLine(o.dueDate, now)] : []),
      ],
    };
  });
}

function mergeSections(...sections: TodaySection[]): TodaySection[] {
  return sections.filter((s) => s.tasks.length > 0 || Boolean(s.emptyMessage));
}

export async function getTodayQueue(session: SessionUser): Promise<{
  headline: string;
  subline: string;
  sections: TodaySection[];
}> {
  const role = session.role;
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const finWhere = financialScopeWhere(session);
  const now = new Date();
  const dateLabel = now.toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (role === "DEPO") {
    const [critical, purchases, workOrders] = await Promise.all([
      criticalStockTasks(shared),
      pendingPurchaseTasks(shared),
      workOrderTasks(scope, 4),
    ]);
    return {
      headline: "Bugün — Depo",
      subline: dateLabel,
      sections: mergeSections(
        {
          id: "critical",
          title: "Kritik stok — müdahale et",
          hint: "Minimum seviyenin altındaki malzemeler",
          hubHref: "/hub/stok",
          emptyMessage: "Kritik stok yok.",
          tasks: critical,
        },
        {
          id: "purchases",
          title: "Bekleyen satın alma",
          hint: "Onay veya sipariş bekleyen talepler",
          hubHref: "/hub/stok",
          emptyMessage: "Bekleyen talep yok.",
          tasks: purchases,
        },
        {
          id: "workorders",
          title: "Malzeme bekleyen iş emirleri",
          hint: "Üretim için stok çıkışı gerekebilir",
          hubHref: "/hub/uretim",
          emptyMessage: "Bekleyen iş emri yok.",
          tasks: workOrders,
        }
      ),
    };
  }

  if (role === "MUHASEBE") {
    const [overdue, dueSoon, billing] = await Promise.all([
      overdueInvoices(finWhere),
      dueSoonInvoices(finWhere),
      unbilledDeliveryTasks(scope, 5),
    ]);
    return {
      headline: "Bugün — Finans",
      subline: dateLabel,
      sections: mergeSections(
        {
          id: "overdue",
          title: "Vadesi geçen faturalar",
          hint: "Tahsilat veya takip gerektirir",
          hubHref: "/hub/finans",
          emptyMessage: "Vadesi geçen fatura yok.",
          tasks: overdue,
        },
        {
          id: "due-soon",
          title: "Bu hafta vadesi gelenler",
          hint: "Önümüzdeki 7 gün",
          hubHref: "/hub/finans",
          emptyMessage: "Bu hafta vadeli fatura yok.",
          tasks: dueSoon,
        },
        {
          id: "billing",
          title: "Faturalanacak irsaliyeler",
          hint: "Onaylı sevkler",
          hubHref: "/modul/fatura",
          emptyMessage: "Faturalanmayı bekleyen irsaliye yok.",
          tasks: billing,
        }
      ),
    };
  }

  if (role === "SATIS") {
    const [quotes, crm, orders] = await Promise.all([
      openQuoteTasks(shared),
      crmReminderTasks(scope),
      newOrderTasks(scope, 3),
    ]);
    return {
      headline: "Bugün — Satış",
      subline: dateLabel,
      sections: mergeSections(
        {
          id: "quotes",
          title: "Cevap bekleyen teklifler",
          hint: "Müşteriye dönüş veya takip",
          hubHref: "/hub/satis",
          emptyMessage: "Açık teklif yok.",
          tasks: quotes,
        },
        {
          id: "crm",
          title: "Yaklaşan müşteri hatırlatmaları",
          hint: "CRM etkinlikleri",
          hubHref: "/hub/satis",
          emptyMessage: "Yakın hatırlatma yok.",
          tasks: crm,
        },
        {
          id: "orders",
          title: "Yeni siparişler",
          hint: "Henüz üretime alınmamış",
          hubHref: "/hub/satis",
          emptyMessage: "Bekleyen yeni sipariş yok.",
          tasks: orders,
        }
      ),
    };
  }

  if (role === "URETIM_SEFI" || role === "OPERATOR") {
    const limit = role === "OPERATOR" ? 8 : 6;
    const [workOrders, machines, critical] = await Promise.all([
      workOrderTasks(scope, limit),
      role === "OPERATOR" ? Promise.resolve([]) : brokenMachineTasks(shared),
      role === "OPERATOR" ? Promise.resolve([]) : criticalStockTasks(shared, 3),
    ]);
    return {
      headline: role === "OPERATOR" ? "Bugün — Saha" : "Bugün — Üretim",
      subline: dateLabel,
      sections: mergeSections(
        {
          id: "workorders",
          title: role === "OPERATOR" ? "Sıradaki işlerin" : "Aktif ve bekleyen iş emirleri",
          hint: "Tezgah ve operasyon planı",
          hubHref: "/hub/uretim",
          emptyMessage: "İş emri yok.",
          tasks: workOrders,
        },
        {
          id: "machines",
          title: "Arızalı makineler",
          hint: "Bakım planı gerekebilir",
          hubHref: "/hub/varlik",
          emptyMessage: "",
          tasks: machines,
        },
        {
          id: "critical",
          title: "Üretimi etkileyen kritik stok",
          hint: "Malzeme eksikliği riski",
          hubHref: "/hub/stok",
          emptyMessage: "",
          tasks: critical,
        }
      ),
    };
  }

  if (role === "IZLEYICI") {
    const [overdue, workOrders, quotes] = await Promise.all([
      overdueInvoices(finWhere, 3),
      workOrderTasks(scope, 4),
      openQuoteTasks(shared, 3),
    ]);
    return {
      headline: "Genel Bakış — Özet",
      subline: dateLabel,
      sections: mergeSections(
        {
          id: "finance",
          title: "Finans uyarıları",
          hint: "Salt okunur görünüm",
          hubHref: "/hub/finans",
          emptyMessage: "Finans uyarısı yok.",
          tasks: overdue,
        },
        {
          id: "production",
          title: "Üretim durumu",
          hint: "Devam eden iş emirleri",
          hubHref: "/hub/uretim",
          emptyMessage: "Aktif iş emri yok.",
          tasks: workOrders,
        },
        {
          id: "sales",
          title: "Satış pipeline",
          hint: "Açık teklifler",
          hubHref: "/hub/satis",
          emptyMessage: "Açık teklif yok.",
          tasks: quotes,
        }
      ),
    };
  }

  const [overdue, workOrders, quotes, critical, purchases, machines, newOrders, billing] = await Promise.all([
    overdueInvoices(finWhere, 4),
    workOrderTasks(scope, 4),
    openQuoteTasks(shared, 3),
    criticalStockTasks(shared, 4),
    pendingPurchaseTasks(shared, 3),
    brokenMachineTasks(shared, 3),
    activeOrderTasks(scope, 5),
    unbilledDeliveryTasks(scope, 4),
  ]);

  const urgent: TodayTask[] = [
    ...overdue.slice(0, 2),
    ...critical.slice(0, 2),
    ...machines,
  ].slice(0, 6);

  return {
    headline: "Genel Bakış",
    subline: dateLabel,
    sections: mergeSections(
      {
        id: "urgent",
        title: "Önce bunlara bak",
        hint: "Gecikme, kritik stok veya arıza",
        emptyMessage: "Acil iş yok — iyi haber.",
        tasks: urgent,
      },
      {
        id: "production",
        title: "Üretim kuyruğu",
        hint: "İş emirleri ve terminler",
        hubHref: "/hub/uretim",
        emptyMessage: "Bekleyen üretim işi yok.",
        tasks: workOrders,
      },
      {
        id: "sales",
        title: "Satış & sipariş",
        hint: "Teklif ve aktif siparişler",
        hubHref: "/hub/satis",
        emptyMessage: "Satış bekleyen iş yok.",
        tasks: [...quotes, ...newOrders].slice(0, 6),
      },
      {
        id: "billing",
        title: "Faturalanacak irsaliyeler",
        hint: "Onaylı, faturasız sevkler",
        hubHref: "/modul/fatura",
        emptyMessage: "Faturalanmayı bekleyen irsaliye yok.",
        tasks: billing,
      },
      {
        id: "supply",
        title: "Stok & satın alma",
        hint: "Tedarik ve depo",
        hubHref: "/hub/stok",
        emptyMessage: "Stok/satın alma bekleyen iş yok.",
        tasks: [...critical, ...purchases].slice(0, 5),
      }
    ),
  };
}

export function getTodayGreeting(fullName: string): string {
  const hour = new Date().getHours();
  const first = fullName.split(" ")[0] || fullName;
  if (hour < 12) return `Günaydın, ${first}`;
  if (hour < 18) return `İyi günler, ${first}`;
  return `İyi akşamlar, ${first}`;
}
