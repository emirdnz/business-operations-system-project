import type { SessionUser } from "@/lib/auth";
import { demoFilter, sharedScope } from "@/lib/demo-scope";
import { prisma } from "@/lib/prisma";

type Topic = "customer" | "supplier" | "order" | "quote" | "material" | "workorder" | "employee" | "machine";

type HistoryMsg = { role: string; text: string };

const TOPIC_PATTERNS: { topic: Topic; re: RegExp }[] = [
  { topic: "customer", re: /m[uü][şs]teri|cari\b|crm/i },
  { topic: "supplier", re: /tedarik/i },
  { topic: "order", re: /sipari[sş]/i },
  { topic: "quote", re: /teklif/i },
  { topic: "material", re: /stok|malzeme|hammadde|lot/i },
  { topic: "workorder", re: /i[sş]\s*emri|work\s*order/i },
  { topic: "employee", re: /personel|operat[oö]r|çal[ıi][şs]an/i },
  { topic: "machine", re: /makine|cnc|torna|freze/i },
];

function inferTopic(text: string): Topic | null {
  const lower = text.toLocaleLowerCase("tr-TR");
  for (const { topic, re } of TOPIC_PATTERNS) {
    if (re.test(lower)) return topic;
  }
  return null;
}

function inferTopicFromHistory(history: HistoryMsg[]): Topic | null {
  for (const h of [...history].reverse().slice(0, 8)) {
    const t = inferTopic(h.text);
    if (t) return t;
  }
  return null;
}

export function isDataQuestion(message: string): boolean {
  const lower = message.toLocaleLowerCase("tr-TR");
  return (
    /ka[çc]|say[ıi]|adet|toplam|ne kadar|ka[çc] tane|var m[ıi]|stat|özet|durum|rapor|genel bak|listele/i.test(
      lower,
    ) || /^(peki|ve\b|detay)/i.test(lower.trim())
  );
}

function isFollowUp(lower: string): boolean {
  return /peki|ka[çc] tane|toplam ka[çc]|ne kadar var|say[ıi]s[ıi] ne|detay|var peki/i.test(lower);
}

async function customerStats(where: { isDemo: boolean; deletedAt: Date | null }) {
  const [total, active, potential] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.count({ where: { ...where, status: "AKTIF" } }),
    prisma.customer.count({ where: { ...where, status: "POTANSIYEL" } }),
  ]);
  return { total, active, potential };
}

async function supplierStats(where: { isDemo: boolean; deletedAt: Date | null }) {
  return { total: await prisma.supplier.count({ where }) };
}

async function orderStats(where: { isDemo: boolean; deletedAt: Date | null }) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const monthWhere = { ...where, createdAt: { gte: start, lte: end } };

  const [total, active, monthActive, delivered, overdue] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.count({ where: { ...where, status: { notIn: ["TESLIM", "IPTAL"] } } }),
    prisma.order.count({
      where: { ...monthWhere, status: { in: ["ALINDI", "URETIMDE", "TAMAMLANDI"] } },
    }),
    prisma.order.count({ where: { ...monthWhere, status: "TESLIM" } }),
    prisma.order.count({
      where: { ...where, dueDate: { lt: now }, status: { notIn: ["TESLIM", "IPTAL"] } },
    }),
  ]);
  return { total, active, monthActive, delivered, overdue };
}

async function quoteStats(isDemo: boolean) {
  const where = { isDemo, deletedAt: null as Date | null };
  const [total, open, won, lost] = await Promise.all([
    prisma.quote.count({ where }),
    prisma.quote.count({ where: { ...where, status: { in: ["TASLAK", "GONDERILDI", "REVIZE"] } } }),
    prisma.quote.count({ where: { ...where, status: "KABUL" } }),
    prisma.quote.count({ where: { ...where, status: "RED" } }),
  ]);
  return { total, open, won, lost };
}

async function materialStats(shared: { isDemo: boolean }) {
  const materials = await prisma.material.findMany({
    where: { ...shared, deletedAt: null },
    select: { currentStock: true, criticalLevel: true },
  });
  return {
    total: materials.length,
    critical: materials.filter((m) => m.currentStock <= m.criticalLevel).length,
  };
}

async function workOrderStats(isDemo: boolean) {
  const orderFilter = { isDemo, deletedAt: null as Date | null };
  const [total, active] = await Promise.all([
    prisma.workOrder.count({ where: { order: orderFilter } }),
    prisma.workOrder.count({
      where: { order: orderFilter, status: { in: ["BEKLIYOR", "URETIMDE"] } },
    }),
  ]);
  return { total, active };
}

async function employeeStats(shared: { isDemo: boolean }) {
  return { total: await prisma.employee.count({ where: shared }) };
}

async function machineStats(shared: { isDemo: boolean }) {
  const machines = await prisma.machine.findMany({ where: shared, select: { status: true } });
  const active = machines.filter((m) => m.status === "CALISIYOR").length;
  return { total: machines.length, active, inactive: machines.length - active };
}

function scopeLabel(isDemo: boolean) {
  return isDemo ? " (demo veriniz)" : " (canlı veriniz)";
}

async function buildOverview(isDemo: boolean, shared: { isDemo: boolean }) {
  const where = { isDemo, deletedAt: null as Date | null };
  const [customers, orders, quotes] = await Promise.all([
    customerStats(where),
    orderStats(where),
    quoteStats(isDemo),
  ]);
  const label = scopeLabel(isDemo);
  return (
    `Genel özet${label}:\n` +
    `• Müşteri: ${customers.total} kayıt (${customers.active} aktif, ${customers.potential} potansiyel)\n` +
    `• Sipariş: ${orders.active} açık; bu ay ${orders.monthActive} aktif, ${orders.delivered} teslim\n` +
    `• Teklif: ${quotes.open} açık, ${quotes.won} kabul, ${quotes.lost} red\n\n` +
    `Detay: «kaç müşterimiz var», «kaç sipariş var»`
  );
}

async function replyForTopic(topic: Topic, isDemo: boolean, shared: { isDemo: boolean }) {
  const where = { isDemo, deletedAt: null as Date | null };
  const label = scopeLabel(isDemo);

  switch (topic) {
    case "customer": {
      const s = await customerStats(where);
      return `CRM'de${label} toplam ${s.total} müşteri var: ${s.active} aktif, ${s.potential} potansiyel. Detay: /modul/crm`;
    }
    case "supplier": {
       
      console.log(`Demo check:`, { _shared: shared });
      const s = await supplierStats(where);
      return `Toplam ${s.total} tedarikçi kaydı${label}. CRM → Tedarikçiler: /modul/crm`;
    }
    case "order": {
      const s = await orderStats(where);
      return (
        `Sipariş${label}: toplam ${s.total} kayıt, ${s.active} açık. ` +
        `Bu ay ${s.monthActive} aktif, ${s.delivered} teslim` +
        `${s.overdue > 0 ? `, ${s.overdue} vadesi geçmiş` : ""}. Detay: /modul/siparis`
      );
    }
    case "quote": {
      const s = await quoteStats(isDemo);
      return (
        `Teklif${label}: toplam ${s.total}, ${s.open} açık, ${s.won} kabul, ${s.lost} red. Modül: /modul/teklif`
      );
    }
    case "material": {
      const s = await materialStats(shared);
      return `Stok${label}: ${s.total} malzeme kalemi, ${s.critical} tanesi kritik seviyede. Modül: /modul/stok`;
    }
    case "workorder": {
      const s = await workOrderStats(isDemo);
      return `İş emri${label}: ${s.total} kayıt, ${s.active} tanesi bekliyor/üretimde. Modül: /modul/is-emri`;
    }
    case "employee": {
      const s = await employeeStats(shared);
      return `Personel${label}: ${s.total} kayıtlı çalışan. Modül: /modul/personel`;
    }
    case "machine": {
      const s = await machineStats(shared);
      return `Makine parkı${label}: ${s.total} makine — ${s.active} çalışıyor, ${s.inactive} duruyor. Modül: /modul/makine-bakim`;
    }
  }
}

export async function zeynepDataReply(
  session: SessionUser,
  message: string,
  history: HistoryMsg[] = [],
): Promise<{ matched: boolean; reply: string }> {
  const lower = message.toLocaleLowerCase("tr-TR");
  if (!isDataQuestion(lower)) return { matched: false, reply: "" };

  const { isDemo } = demoFilter(session);
  const shared = sharedScope(session);

  if (/(özet|genel bak|durum|rapor|istatistik)/i.test(lower) && !inferTopic(lower)) {
    return { matched: true, reply: await buildOverview(isDemo, shared) };
  }

  let topic = inferTopic(lower);
  if (!topic && isFollowUp(lower)) topic = inferTopicFromHistory(history);

  if (!topic) {
    return {
      matched: true,
      reply:
        "Sayım yapabilirim — neyi sorduğunuzu belirtin: müşteri, sipariş, teklif, stok, iş emri, personel veya makine. Örn: «kaç müşterimiz var»",
    };
  }

  return { matched: true, reply: await replyForTopic(topic, isDemo, shared) };
}
