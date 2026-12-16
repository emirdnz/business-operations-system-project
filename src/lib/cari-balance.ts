import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { moneyNum, type MoneyInput } from "@/lib/money";
import { derivePaymentStatus, paymentStatusLabel } from "@/lib/invoice-payment";
import { cariEtkisi } from "@/lib/cari-etki";
import { cariIsareti, MUSTERI_FATURA_TIPLERI, TEDARIKCI_FATURA_TIPLERI } from "@/lib/fatura-yonu";

export const OPEN_INVOICE_WHERE: Prisma.InvoiceWhereInput = {
  status: "KESILDI",
  paymentStatus: { in: ["ODENMEDI", "KISMEN_ODENDI"] },
};

export const UNPAID_INVOICE_WHERE: Prisma.InvoiceWhereInput = {
  status: { in: ["TASLAK", "KESILDI"] },
  paymentStatus: { in: ["ODENMEDI", "KISMEN_ODENDI"] },
};

export type CariPartyBalance = {
  partyId: string;
  partyName: string;
  invoicedTotal: number;
  paidTotal: number;
  balance: number;
  byCurrency: Record<string, number>;
  invoicedByCurrency: Record<string, number>;
  paidByCurrency: Record<string, number>;
  openInvoiceCount: number;
};

function ekle(kova: Record<string, number>, currency: string, tutar: number): void {
  const c = currency || "TRY";
  kova[c] = (kova[c] ?? 0) + tutar;
}

function kovaTemizle(kova: Record<string, number>): Record<string, number> {
  for (const k of Object.keys(kova)) {
    if (Math.abs(kova[k]) < 0.01) delete kova[k];
  }
  return kova;
}

function bosSatir(partyId: string, partyName: string): CariPartyBalance {
  return {
    partyId,
    partyName,
    invoicedTotal: 0,
    paidTotal: 0,
    balance: 0,
    byCurrency: {},
    invoicedByCurrency: {},
    paidByCurrency: {},
    openInvoiceCount: 0,
  };
}

function invoiceRemaining(totalAmount: MoneyInput, payments: { amount: MoneyInput }[]): number {
  const paid = payments.reduce((s, p) => s + moneyNum(p.amount), 0);
  return Math.max(0, moneyNum(totalAmount) - paid);
}

export async function getCustomerCariBalances(isDemo: boolean): Promise<CariPartyBalance[]> {
  const invoices = await prisma.invoice.findMany({
    where: {
      isDemo,
      deletedAt: null,
      type: { in: MUSTERI_FATURA_TIPLERI },
      ...OPEN_INVOICE_WHERE,
      customerId: { not: null },
    },
    include: {
      payments: { where: { deletedAt: null } },
      customer: { select: { companyName: true } },
    },
  });

  const byCustomer = new Map<string, CariPartyBalance>();

  for (const inv of invoices) {
    if (!inv.customerId || !inv.customer) continue;
    const remaining = invoiceRemaining(inv.totalAmount, inv.payments);
    if (remaining < 0.01) continue;

    const row = byCustomer.get(inv.customerId) ?? bosSatir(inv.customerId, inv.customer.companyName);

    const isaret = cariIsareti(inv.type);
    const odenen = inv.payments.reduce((s, p) => s + moneyNum(p.amount), 0);
    row.invoicedTotal += isaret * moneyNum(inv.totalAmount);
    row.paidTotal += isaret * odenen;
    row.balance += isaret * remaining;
    ekle(row.byCurrency, inv.currency, isaret * remaining);
    ekle(row.invoicedByCurrency, inv.currency, isaret * moneyNum(inv.totalAmount));
    ekle(row.paidByCurrency, inv.currency, isaret * odenen);
    row.openInvoiceCount += 1;
    byCustomer.set(inv.customerId, row);
  }

  const standaloneMovements = await prisma.financialMovement.findMany({
    where: {
      isDemo,
      deletedAt: null,
      customerId: { not: null },
      invoiceId: null,
    },
  });

  for (const m of standaloneMovements) {
    if (!m.customerId) continue;
    const etki = cariEtkisi(m, "CUSTOMER");
    if (etki === 0) continue;

    const row = byCustomer.get(m.customerId) ?? bosSatir(m.customerId, "Bilinmeyen Müşteri");
    row.balance += etki;
    ekle(row.byCurrency, m.currency, etki);
    if (m.method !== "VADELI") {
      row.paidTotal -= etki;
      ekle(row.paidByCurrency, m.currency, -etki);
    }
    byCustomer.set(m.customerId, row);
  }

  const missingNames = [...byCustomer.values()].filter(r => r.partyName === "Bilinmeyen Müşteri").map(r => r.partyId);
  if (missingNames.length > 0) {
    const custs = await prisma.customer.findMany({ where: { id: { in: missingNames } }, select: { id: true, companyName: true } });
    for (const c of custs) {
      const r = byCustomer.get(c.id);
      if (r) r.partyName = c.companyName;
    }
  }

  return [...byCustomer.values()]
    .map((b) => {
      kovaTemizle(b.byCurrency);
      kovaTemizle(b.invoicedByCurrency);
      kovaTemizle(b.paidByCurrency);
      return b;
    })
    .filter((b) => Object.keys(b.byCurrency).length > 0 || b.openInvoiceCount > 0)
    .sort((a, b) => b.balance - a.balance);
}

export async function getSupplierCariBalances(isDemo: boolean): Promise<CariPartyBalance[]> {
  const invoices = await prisma.invoice.findMany({
    where: {
      isDemo,
      deletedAt: null,
      type: { in: TEDARIKCI_FATURA_TIPLERI },
      ...OPEN_INVOICE_WHERE,
      supplierId: { not: null },
    },
    include: {
      payments: { where: { deletedAt: null } },
      supplier: { select: { companyName: true } },
    },
  });

  const bySupplier = new Map<string, CariPartyBalance>();

  for (const inv of invoices) {
    if (!inv.supplierId || !inv.supplier) continue;
    const remaining = invoiceRemaining(inv.totalAmount, inv.payments);
    if (remaining < 0.01) continue;

    const row = bySupplier.get(inv.supplierId) ?? bosSatir(inv.supplierId, inv.supplier.companyName);

    const isaret = cariIsareti(inv.type);
    const odenen = inv.payments.reduce((s, p) => s + moneyNum(p.amount), 0);
    row.invoicedTotal += isaret * moneyNum(inv.totalAmount);
    row.paidTotal += isaret * odenen;
    row.balance += isaret * remaining;
    ekle(row.byCurrency, inv.currency, isaret * remaining);
    ekle(row.invoicedByCurrency, inv.currency, isaret * moneyNum(inv.totalAmount));
    ekle(row.paidByCurrency, inv.currency, isaret * odenen);
    row.openInvoiceCount += 1;
    bySupplier.set(inv.supplierId, row);
  }

  const standaloneMovements = await prisma.financialMovement.findMany({
    where: {
      isDemo,
      deletedAt: null,
      supplierId: { not: null },
      invoiceId: null,
    },
  });

  for (const m of standaloneMovements) {
    if (!m.supplierId) continue;
    const etki = cariEtkisi(m, "SUPPLIER");
    if (etki === 0) continue;

    const row = bySupplier.get(m.supplierId) ?? bosSatir(m.supplierId, "Bilinmeyen Tedarikçi");
    row.balance += etki;
    ekle(row.byCurrency, m.currency, etki);
    if (m.method !== "VADELI") {
      row.paidTotal -= etki;
      ekle(row.paidByCurrency, m.currency, -etki);
    }
    bySupplier.set(m.supplierId, row);
  }

  const missingNames = [...bySupplier.values()].filter(r => r.partyName === "Bilinmeyen Tedarikçi").map(r => r.partyId);
  if (missingNames.length > 0) {
    const sups = await prisma.supplier.findMany({ where: { id: { in: missingNames } }, select: { id: true, companyName: true } });
    for (const s of sups) {
      const r = bySupplier.get(s.id);
      if (r) r.partyName = s.companyName;
    }
  }

  return [...bySupplier.values()]
    .map((b) => {
      kovaTemizle(b.byCurrency);
      kovaTemizle(b.invoicedByCurrency);
      kovaTemizle(b.paidByCurrency);
      return b;
    })
    .filter((b) => Object.keys(b.byCurrency).length > 0 || b.openInvoiceCount > 0)
    .sort((a, b) => b.balance - a.balance);
}

export async function getCariSummary(isDemo: boolean) {
  const [customers, suppliers] = await Promise.all([
    getCustomerCariBalances(isDemo),
    getSupplierCariBalances(isDemo),
  ]);

  const totalReceivable = customers.reduce((s, c) => s + c.balance, 0);
  const totalPayable = suppliers.reduce((s, c) => s + c.balance, 0);

  const receivableByCurrency: Record<string, number> = {};
  const payableByCurrency: Record<string, number> = {};
  for (const c of customers) {
    for (const [cur, tutar] of Object.entries(c.byCurrency)) ekle(receivableByCurrency, cur, tutar);
  }
  for (const s of suppliers) {
    for (const [cur, tutar] of Object.entries(s.byCurrency)) ekle(payableByCurrency, cur, tutar);
  }

  const netByCurrency: Record<string, number> = {};
  for (const cur of new Set([...Object.keys(receivableByCurrency), ...Object.keys(payableByCurrency)])) {
    netByCurrency[cur] = (receivableByCurrency[cur] ?? 0) - (payableByCurrency[cur] ?? 0);
  }

  return {
    customers,
    suppliers,
    totalReceivable,
    totalPayable,
    netPosition: totalReceivable - totalPayable,
    receivableByCurrency: kovaTemizle(receivableByCurrency),
    payableByCurrency: kovaTemizle(payableByCurrency),
    netByCurrency: kovaTemizle(netByCurrency),
  };
}

export type PartyCariDetail = {
  openInvoiceTotal: number;
  openInvoicePaid: number;
  openInvoiceCount: number;
  draftInvoiceCount: number;
  standaloneEffect: number;
  balance: number;
  byCurrency: Record<string, number>;
  openByCurrency: Record<string, number>;
  paidByCurrency: Record<string, number>;
};

export async function getPartyCariDetail(
  partyId: string,
  kind: "CUSTOMER" | "SUPPLIER",
  isDemo: boolean,
): Promise<PartyCariDetail> {
  const invoiceType = { in: kind === "CUSTOMER" ? MUSTERI_FATURA_TIPLERI : TEDARIKCI_FATURA_TIPLERI };
  const partyWhere = kind === "CUSTOMER" ? { customerId: partyId } : { supplierId: partyId };

  const [openInvoices, draftInvoiceCount, movements] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        isDemo,
        deletedAt: null,
        type: invoiceType,
        ...OPEN_INVOICE_WHERE,
        ...partyWhere,
      },
      include: { payments: { where: { deletedAt: null } } },
    }),
    prisma.invoice.count({
      where: { isDemo, deletedAt: null, type: invoiceType, status: "TASLAK", ...partyWhere },
    }),
    prisma.financialMovement.findMany({
      where: { isDemo, deletedAt: null, invoiceId: null, ...partyWhere },
    }),
  ]);

  let openInvoiceTotal = 0;
  let openInvoicePaid = 0;
  let balance = 0;
  const byCurrency: Record<string, number> = {};
  const openByCurrency: Record<string, number> = {};
  const paidByCurrency: Record<string, number> = {};

  for (const inv of openInvoices) {
    const remaining = invoiceRemaining(inv.totalAmount, inv.payments);
    if (remaining < 0.01) continue;
    const isaret = cariIsareti(inv.type);
    const odenen = inv.payments.reduce((s, p) => s + moneyNum(p.amount), 0);
    openInvoiceTotal += isaret * moneyNum(inv.totalAmount);
    openInvoicePaid += isaret * odenen;
    balance += isaret * remaining;
    ekle(byCurrency, inv.currency, isaret * remaining);
    ekle(openByCurrency, inv.currency, isaret * moneyNum(inv.totalAmount));
    ekle(paidByCurrency, inv.currency, isaret * odenen);
  }

  let standaloneEffect = 0;
  for (const m of movements) {
    const etki = cariEtkisi(m, kind);
    standaloneEffect += etki;
    ekle(byCurrency, m.currency, etki);
  }

  balance += standaloneEffect;

  return {
    openInvoiceTotal,
    openInvoicePaid,
    openInvoiceCount: openInvoices.length,
    draftInvoiceCount,
    standaloneEffect,
    balance,
    byCurrency: kovaTemizle(byCurrency),
    openByCurrency: kovaTemizle(openByCurrency),
    paidByCurrency: kovaTemizle(paidByCurrency),
  };
}

export type ReconciliationIssue = {
  severity: "HATA" | "UYARI";
  code: string;
  message: string;
  invoiceId?: string;
  invoiceNo?: string;
};

export async function getCariReconciliation(isDemo: boolean): Promise<ReconciliationIssue[]> {
  const issues: ReconciliationIssue[] = [];

  const invoices = await prisma.invoice.findMany({
    where: { isDemo, deletedAt: null, status: "KESILDI" },
    include: {
      payments: { where: { deletedAt: null }, include: { financialMovement: true } },
    },
  });

  for (const inv of invoices) {
    const total = moneyNum(inv.totalAmount);
    const paid = inv.payments.reduce((s, p) => s + moneyNum(p.amount), 0);

    if (!inv.customerId && !inv.supplierId) {
      issues.push({
        severity: "HATA",
        code: "CARI_YOK",
        message: `${inv.invoiceNo}: faturada cari (müşteri/tedarikçi) bağlantısı yok — bakiyeye işlenemiyor.`,
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
      });
    }

    for (const p of inv.payments) {
      if (!p.financialMovement) {
        issues.push({
          severity: "HATA",
          code: "ODEME_HAREKETSIZ",
          message: `${inv.invoiceNo}: ${moneyNum(p.amount).toLocaleString("tr-TR")} TL ödemenin finans hareketi kaydı yok — kasa/banka bakiyesi eksik kalır.`,
          invoiceId: inv.id,
          invoiceNo: inv.invoiceNo,
        });
      } else if (Math.abs(moneyNum(p.financialMovement.amount) - moneyNum(p.amount)) > 0.01) {
        issues.push({
          severity: "HATA",
          code: "ODEME_TUTAR_FARKI",
          message: `${inv.invoiceNo}: ödeme (${moneyNum(p.amount).toLocaleString("tr-TR")}) ile finans hareketi (${moneyNum(p.financialMovement.amount).toLocaleString("tr-TR")}) tutarları farklı.`,
          invoiceId: inv.id,
          invoiceNo: inv.invoiceNo,
        });
      }
    }

    if (paid - total > 0.01) {
      issues.push({
        severity: "UYARI",
        code: "FAZLA_ODEME",
        message: `${inv.invoiceNo}: ödeme toplamı (${paid.toLocaleString("tr-TR")}) fatura tutarını (${total.toLocaleString("tr-TR")}) aşıyor.`,
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
      });
    }

    const expectedStatus = derivePaymentStatus(paid, total);
    if (inv.paymentStatus !== expectedStatus) {
      issues.push({
        severity: "UYARI",
        code: "STATU_CELISKISI",
        message: `${inv.invoiceNo}: ödeme durumu "${paymentStatusLabel(inv.paymentStatus)}" görünüyor ama ${paid.toLocaleString("tr-TR")} / ${total.toLocaleString("tr-TR")} TL tahsilata göre "${paymentStatusLabel(expectedStatus)}" olmalı.`,
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
      });
    }
  }

  const orphanMovements = await prisma.financialMovement.findMany({
    where: {
      isDemo,
      deletedAt: null,
      invoiceId: { not: null },
      invoice: { deletedAt: { not: null } },
    },
    select: { id: true, amount: true, description: true },
  });
  for (const m of orphanMovements) {
    issues.push({
      severity: "UYARI",
      code: "SILINMIS_FATURA_HAREKETI",
      message: `Silinmiş faturaya bağlı finans hareketi duruyor: ${m.description ?? m.id} (${moneyNum(m.amount).toLocaleString("tr-TR")} TL).`,
    });
  }

  return issues;
}
