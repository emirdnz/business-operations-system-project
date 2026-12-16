"use client";

import React, { useState, useTransition, useCallback, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Plus, X, AlertTriangle, Gauge, Trash2, History } from "lucide-react";
import { ORDER_SOURCE, ORDER_PRIORITY } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import {
  type QuoteDraft,
  newDraftId,
  readDraft,
  writeDraft,
  deleteDraft,
  fmtDraftTime,
} from "./quote-drafts";
import {
  MATERIAL_TYPES,
  quoteCostBreakdown,
  quoteLineTotal,
  isPriceBelowCost,
} from "@/lib/quote-calc";
import { createQuote, updateQuote, getQuote } from "./actions";
import FxRateLoader from "./FxRateLoader";
import type { SearchableProduct } from "@/components/SearchableProductInput";
import { cariPartyKey, type CariPartyOption } from "@/lib/quote-party";
import { type DealContactValue } from "@/components/DealContactsPicker";
import {
  DEFAULT_COST_PARAMS,
  barPlan,
  type CostCalculationParams,
} from "@/lib/cost-settings-shared";
import { ERP_FIELD, ERP_BTN_SECONDARY } from "@/lib/ui-classes";
import { resolvePartyProductCode, type CustomerPartOption } from "@/components/StockCombobox";

import { type Row } from "@/app/modul/teklif/components/types";
import PartyPicker from "@/app/modul/teklif/components/PartyPicker";
import CostPanel, {
  type QuoteExpenses,
  type MaterialNeedRow,
} from "@/app/modul/teklif/components/CostPanel";
import LineEditor from "@/app/modul/teklif/components/LineEditor";
import NumInput from "@/components/NumInput";
import NoteTagsInput from "@/components/NoteTagsInput";

const EMPTY_EXPENSES: QuoteExpenses = {
  freightCostTry: 0,
  insuranceCostTry: 0,
  customsCostTry: 0,
};

const emptyRow = (params: CostCalculationParams = DEFAULT_COST_PARAMS, lineNo: number = 10): Row => ({
  lineNo,
  description: "",
  productCode: "",
  partyProductCode: "",
  materialId: "",
  quantity: 1,
  materialType: "",
  processingTime: 0,
  partLength: 0,
  cuttingAllowanceMm: params.cuttingAllowanceMm,
  materialChart: 0,
  materialKgPrice: 0,
  scrapKgPrice: params.defaultScrapKgPrice,
  netMachinedWeightGr: 0,
  platingCost: params.defaultPlatingCost,
  technicalDrawing: null,
  unitPrice: 0,
});

export default function NewQuoteForm({
  creatorName = null,
  parties,
  initialCostSettings,
  productStocks = [],
  customerParts = [],
}: {
  creatorName?: string | null;
  parties: CariPartyOption[];
  initialCostSettings: CostCalculationParams;
  productStocks?: SearchableProduct[];
  customerParts?: CustomerPartOption[];
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const editId = searchParams.get("edit");
  const draftParam = searchParams.get("taslak");

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftInfo, setDraftInfo] = useState<{ savedAt: string; drawingsDropped?: boolean } | null>(null);
  const [draftWarn, setDraftWarn] = useState<"noDrawings" | "fail" | null>(null);
  const restoredFromDraftRef = useRef(false);
  const pendingDraftRef = useRef<QuoteDraft | null>(null);
  const draftOriginRef = useRef<{ createdAt: string; createdByName: string | null }>({
    createdAt: "",
    createdByName: null,
  });
  useEffect(() => setMounted(true), []);
  const [partyKey, setPartyKey] = useState<string>("");
  const [selectedParty, setSelectedParty] = useState<CariPartyOption | null>(null);
  const [currency, setCurrency] = useState("TRY");
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);
  const [costSettings, setCostSettings] = useState<CostCalculationParams>(initialCostSettings);
  const [taxRate, setTaxRate] = useState<number>(initialCostSettings.defaultTaxRate);
  const [paymentTermDays, setPaymentTermDays] = useState<number>(0);
  const [source, setSource] = useState("MANUEL");
  const [sourceProofText, setSourceProofText] = useState("");
  const [officialDocumentExpected, setOfficialDocumentExpected] = useState(false);
  const [priority, setPriority] = useState("NORMAL");
  const [dealContacts, setDealContacts] = useState<DealContactValue[]>([]);
  const [validUntil, setValidUntil] = useState<string>("");
  const [leadTimeDays, setLeadTimeDays] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");
  const [noteTags, setNoteTags] = useState<string[]>([]);
  const [expenses, setExpenses] = useState<QuoteExpenses>(EMPTY_EXPENSES);
  const [rows, setRows] = useState<Row[]>([emptyRow(initialCostSettings, 10)]);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSafeDownload = async (base64Data: string, filenameBase: string) => {
    try {
      let extension = "png"; 
      
      if (base64Data.startsWith("data:")) {
        const mimeType = base64Data.split(';')[0].split(':')[1];
        if (mimeType === "application/pdf") extension = "pdf";
        else if (mimeType === "image/jpeg") extension = "jpg";
        else if (mimeType === "image/png") extension = "png";
      }

      const res = await fetch(base64Data);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filenameBase}.${extension}`;
      
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("İndirme hatası:", error);
    }
  };

  const onRate = useCallback((r: number | null) => setExchangeRate(r), []);

  useEffect(() => {
    if (!open) return;
    fetch("/api/cost-settings")
      .then((r) => r.json())
      .then((data: CostCalculationParams) => {
        setCostSettings(data);
        if (!editId && !restoredFromDraftRef.current) setTaxRate(data.defaultTaxRate);
      })
      .catch(() => {});
  }, [open, editId]);

  useEffect(() => {
    if (editId) {
      startTransition(async () => {
        const quote = await getQuote(editId);
        if (quote) {
          const key = quote.partyType === "TEDARIKCI" && quote.supplierId
            ? cariPartyKey("TEDARIKCI", quote.supplierId)
            : quote.customerId
              ? cariPartyKey("MUSTERI", quote.customerId)
              : "";
          const party = parties.find((p) => cariPartyKey(p.partyType, p.id) === key) ?? null;
          setPartyKey(key);
          setSelectedParty(party);
          setDealContacts(
            (quote.dealContacts ?? []).map((dc: any) => ({
              customerContactId: dc.customerContactId ?? undefined,
              freeTextName: dc.freeTextName ?? undefined,
              isPrimary: dc.isPrimary,
            })),
          );
          setCurrency(quote.currency);
          setTaxRate(quote.taxRate);
          setPaymentTermDays(quote.paymentTermDays);
          setValidUntil(quote.validUntil ? new Date(quote.validUntil).toISOString().split('T')[0] : "");
          setLeadTimeDays(quote.leadTimeDays ?? 0);
          setNotes(quote.notes || "");
          setNoteTags(quote.noteTags ?? []);
          setSource(quote.source || "MANUEL");
          setSourceProofText(quote.sourceProofText || "");
          setOfficialDocumentExpected(quote.officialDocumentExpected || false);
          setExpenses({
            freightCostTry: quote.freightCostTry ?? 0,
            insuranceCostTry: quote.insuranceCostTry ?? 0,
            customsCostTry: quote.customsCostTry ?? 0,
          });
          setRows(
            quote.items.map((it) => ({
              lineNo: (it as any).lineNo || 10,
              description: it.description,
              productCode: it.productCode || "",
              partyProductCode: (it as any).partyProductCode || "",
              materialId: (it as any).materialId || "",
              quantity: it.quantity,
              materialType: it.materialType,
              processingTime: it.processingTime,
              partLength: it.partLength,
              cuttingAllowanceMm:
                (it as any).cuttingAllowanceMm ?? costSettings.cuttingAllowanceMm,
              materialChart: it.materialChart,
              materialKgPrice: it.materialKgPrice,
              scrapKgPrice: it.scrapKgPrice,
              platingCost: it.platingCost,
              netMachinedWeightGr: (it as any).netMachinedWeightGr || 0,
              technicalDrawing: it.technicalDrawing,
              unitPrice: it.unitPrice,
              netWeightCalc: (it as { netWeightCalc?: Row["netWeightCalc"] | null }).netWeightCalc ?? undefined,
            }))
          );
          setOpen(true);
        } else {
          showToast("Teklif yüklenemedi.", "error");
          router.push(pathname);
        }
      });
    }
  }, [editId, router, pathname, showToast, parties, costSettings.cuttingAllowanceMm]);

  const breakdowns = useMemo(
    () => rows.map((r) => quoteCostBreakdown(r, costSettings, paymentTermDays)),
    [rows, costSettings, paymentTermDays],
  );

  const hasLossRisk = useMemo(
    () =>
      rows.some((r, i) => {
        const bd = breakdowns[i];
        const rate = currency !== "TRY" && exchangeRate ? exchangeRate : 1;
        const currencyUnitCost = bd.unitCost / rate;
        return isPriceBelowCost(r.unitPrice, currencyUnitCost);
      }),
    [rows, breakdowns, currency, exchangeRate],
  );

  const materialNeeds = useMemo<MaterialNeedRow[]>(() => {
    const grouped = new Map<string, MaterialNeedRow>();
    rows.forEach((r, i) => {
      const bd = breakdowns[i];
      const totalKg = (bd.baseGrossWeightGr * (Number(r.quantity) || 0)) / 1000;
      if (totalKg <= 0) return;
      const key = r.materialId || `desc:${r.description.trim().toLowerCase()}`;
      const existing = grouped.get(key);
      const label = r.description.trim() || r.productCode || "İsimsiz kalem";
      const bp = barPlan(
        bd.stockLengthMm,
        Number(r.quantity) || 0,
        costSettings.defaultBarLengthMm,
        costSettings.barSafetyMarginMm,
        Number(r.materialChart) || 0,
      );
      const purchaseCost = bp.purchaseKg * (Number(r.materialKgPrice) || 0);
      if (existing) {
        existing.totalKg += totalKg;
        existing.totalCost += bd.totalGrossMaterial;
        existing.bars += bp.bars;
        existing.purchaseKg += bp.purchaseKg;
        existing.purchaseCost += purchaseCost;
      } else {
        grouped.set(key, {
          key,
          label,
          materialType: r.materialType || "—",
          totalKg,
          kgPrice: Number(r.materialKgPrice) || 0,
          totalCost: bd.totalGrossMaterial,
          bars: bp.bars,
          purchaseKg: bp.purchaseKg,
          purchaseCost,
        });
      }
    });
    return [...grouped.values()].map((m) => ({
      ...m,
      kgPrice: m.totalKg > 0 ? m.totalCost / m.totalKg : m.kgPrice,
    }));
  }, [rows, breakdowns, costSettings.defaultBarLengthMm, costSettings.barSafetyMarginMm]);

  const grandTotalExclTax = useMemo(
    () => rows.reduce((s, r) => s + quoteLineTotal(r.quantity, r.unitPrice), 0),
    [rows],
  );

  const expenseSumTry =
    expenses.freightCostTry + expenses.insuranceCostTry + expenses.customsCostTry;

  const fxRate = currency !== "TRY" && exchangeRate && exchangeRate > 0 ? exchangeRate : 1;

  const expensesExclTax = expenseSumTry / fxRate;

  const taxableBase = grandTotalExclTax + expensesExclTax;

  const taxAmount = useMemo(
    () => (taxableBase * taxRate) / 100,
    [taxableBase, taxRate]
  );

  const grandTotalInclTax = taxableBase + taxAmount;

  const grandTotalExclTaxTry = grandTotalExclTax * fxRate;

  const expenseBlocked =
    expenseSumTry > 0 && currency !== "TRY" && !(exchangeRate && exchangeRate > 0);

  const taxableBaseTry = grandTotalExclTaxTry + expenseSumTry;

  const taxAmountTry = (taxableBaseTry * taxRate) / 100;

  const grandTotalInclTaxTry = taxableBaseTry + taxAmountTry;

  function updateRow(i: number, patch: Partial<Row>) {
    setRows((prev) =>
      prev.map((r, idx) => {
        if (idx !== i) return r;
        const updated = { ...r, ...patch };
        if (patch.materialType && patch.materialType !== "PIRINC") {
          updated.scrapKgPrice = 0;
        }
        return updated;
      }),
    );
  }

  const customerId = selectedParty?.id ?? null;

  function applyStock(i: number, stock: SearchableProduct) {
    const mt = MATERIAL_TYPES.some((m) => m.value === stock.rawMaterial)
      ? stock.rawMaterial!
      : undefined;
    const partyCode = resolvePartyProductCode(
      stock.id,
      customerId,
      stock.partyProductCode,
      customerParts,
    );
    updateRow(i, {
      materialId: stock.id,
      description: stock.name,
      productCode: stock.code,
      partyProductCode: partyCode,
      ...(mt ? { materialType: mt } : {}),
      ...(stock.netWeightGr && stock.netWeightGr > 0 ? { netMachinedWeightGr: stock.netWeightGr } : {}),
    });
  }

  function clearStock(i: number) {
    updateRow(i, {
      materialId: "",
      description: "",
      productCode: "",
      partyProductCode: "",
    });
  }

  function resetForm() {
    setPartyKey("");
    setSelectedParty(null);
    setDealContacts([]);
    setCurrency("TRY");
    setExchangeRate(null);
    setTaxRate(costSettings.defaultTaxRate);
    setPaymentTermDays(0);
    setSource("MANUEL");
    setSourceProofText("");
    setOfficialDocumentExpected(false);
    setPriority("NORMAL");
    setValidUntil("");
    setLeadTimeDays(0);
    setNotes("");
    setNoteTags([]);
    setExpenses(EMPTY_EXPENSES);
    setRows([emptyRow(costSettings, 10)]);
    setExpandedRows(new Set());
    setError(null);
    restoredFromDraftRef.current = false;
    draftOriginRef.current = { createdAt: "", createdByName: null };
    setDraftInfo(null);
    setDraftWarn(null);
  }

  const firstRow = rows[0];
  const isPristine =
    !partyKey &&
    !notes.trim() &&
    noteTags.length === 0 &&
    !sourceProofText.trim() &&
    rows.length === 1 &&
    !firstRow.description &&
    !firstRow.productCode &&
    !firstRow.materialId &&
    !firstRow.materialType &&
    !firstRow.processingTime &&
    !firstRow.partLength &&
    !firstRow.materialChart &&
    !firstRow.materialKgPrice &&
    !firstRow.netMachinedWeightGr &&
    !firstRow.unitPrice &&
    !firstRow.technicalDrawing;

  const flushDraft = useCallback(() => {
    const d = pendingDraftRef.current;
    pendingDraftRef.current = null;
    if (!d) return;
    const res = writeDraft(d);
    setDraftWarn(res === "ok" ? null : res);
  }, []);

  useEffect(() => {
    if (!open || editId || !draftId) return;
    if (isPristine) {
      pendingDraftRef.current = null;
      deleteDraft(draftId);
      return;
    }
    const now = new Date().toISOString();
    if (!draftOriginRef.current.createdAt) {
      draftOriginRef.current = { createdAt: now, createdByName: creatorName };
    }
    pendingDraftRef.current = {
      id: draftId,
      savedAt: now,
      createdAt: draftOriginRef.current.createdAt,
      createdByName: draftOriginRef.current.createdByName,
      partyKey,
      partyName: selectedParty?.companyName,
      partyType: selectedParty?.partyType,
      dealContacts,
      currency,
      taxRate,
      paymentTermDays,
      source,
      sourceProofText,
      officialDocumentExpected,
      priority,
      validUntil,
      leadTimeDays,
      notes,
      noteTags,
      expenses,
      rows,
      expandedRows: [...expandedRows],
    };
    const t = window.setTimeout(flushDraft, 300);
    return () => window.clearTimeout(t);
  }, [
    open, editId, draftId, creatorName, isPristine, partyKey, selectedParty, dealContacts, currency, taxRate,
    paymentTermDays, source, sourceProofText, officialDocumentExpected, priority, validUntil,
    leadTimeDays, notes, noteTags, expenses, rows, expandedRows, flushDraft,
  ]);

  useEffect(() => {
    if (!draftParam || editId) return;
    const d = readDraft(draftParam);
    if (!d) {
      showToast("Yarım teklif bulunamadı — silinmiş ya da başka bilgisayarda olabilir.", "error");
      router.push(pathname);
      return;
    }
    resetForm();
    applyDraft(d);
    setDraftId(d.id);
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftParam, editId]);

  useEffect(() => {
    window.addEventListener("pagehide", flushDraft);
    return () => {
      window.removeEventListener("pagehide", flushDraft);
      flushDraft();
    };
  }, [flushDraft]);

  function applyDraft(d: QuoteDraft) {
    const party = parties.find((p) => cariPartyKey(p.partyType, p.id) === d.partyKey) ?? null;
    setPartyKey(party ? d.partyKey : "");
    setSelectedParty(party);
    setDealContacts(d.dealContacts ?? []);
    setCurrency(d.currency || "TRY");
    setTaxRate(d.taxRate ?? costSettings.defaultTaxRate);
    setPaymentTermDays(d.paymentTermDays ?? 0);
    setSource(d.source || "MANUEL");
    setSourceProofText(d.sourceProofText ?? "");
    setOfficialDocumentExpected(!!d.officialDocumentExpected);
    setPriority(d.priority || "NORMAL");
    setValidUntil(d.validUntil ?? "");
    setLeadTimeDays(d.leadTimeDays ?? 0);
    setNotes(d.notes ?? "");
    setNoteTags(d.noteTags ?? []);
    setExpenses({ ...EMPTY_EXPENSES, ...d.expenses });
    setRows(d.rows.map((r) => ({ ...emptyRow(costSettings, r.lineNo ?? 10), ...r })));
    setExpandedRows(new Set(d.expandedRows ?? []));
    restoredFromDraftRef.current = true;
    draftOriginRef.current = { createdAt: d.createdAt || d.savedAt, createdByName: d.createdByName ?? null };
    setDraftInfo({ savedAt: d.savedAt, drawingsDropped: d.drawingsDropped });
  }

  async function discardDraft() {
    const ok = await confirm({
      title: "Yarım teklif silinsin mi?",
      message: "Bu yarım teklifteki bütün bilgiler silinir ve tablodan kalkar. Bu işlem geri alınamaz.",
      confirmLabel: "Yarım teklifi sil",
      tone: "danger",
    });
    if (!ok || !draftId) return;
    pendingDraftRef.current = null;
    deleteDraft(draftId);
    handleClose();
  }

  function handleClose() {
    if (!editId) flushDraft();
    setOpen(false);
    resetForm();
    setDraftId(null);
    if (editId || draftParam) {
      router.push(pathname);
    }
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    if (!partyKey || !selectedParty) {
      setError("Cari (müşteri / tedarikçi) seçilmelidir.");
      return;
    }
    const eksikMalzeme = rows
      .map((r, i) => (r.materialType ? null : r.lineNo || (i + 1) * 10))
      .filter((n): n is number => n !== null);
    if (eksikMalzeme.length > 0) {
      setError(
        `Malzeme tipi seçilmemiş kalem var (satır ${eksikMalzeme.join(", ")}). ` +
          `Malzeme tipi işçilik maliyetini değiştirdiği için boş bırakılamaz.`,
      );
      return;
    }
    if (currency !== "TRY" && !(exchangeRate && exchangeRate > 0)) {
      setError(`${currency} kuru yok. Üstteki kur kutusuna bugünkü kuru yazın ya da "Yenile"ye basın.`);
      return;
    }
    const itemsPayload = rows.map((r) => ({
      ...r,
      toleranceQty: 0,
    }));

    formData.set("partyType", selectedParty.partyType);
    formData.set(
      "customerId",
      selectedParty.partyType === "MUSTERI" ? selectedParty.id : "",
    );
    formData.set(
      "supplierId",
      selectedParty.partyType === "TEDARIKCI" ? selectedParty.id : "",
    );
    formData.set("currency", currency);
    formData.set("dealContacts", JSON.stringify(dealContacts));
    formData.set("items", JSON.stringify(itemsPayload));
    formData.set("taxRate", String(taxRate));
    formData.set("paymentTermDays", String(paymentTermDays));
    formData.set("source", source);
    formData.set("priority", priority);
    formData.set("notes", notes);
    formData.set("noteTagsJson", JSON.stringify(noteTags));
    formData.set("validUntil", validUntil);
    formData.set("leadTimeDays", String(leadTimeDays));
    formData.set("freightCostTry", String(expenses.freightCostTry));
    formData.set("insuranceCostTry", String(expenses.insuranceCostTry));
    formData.set("customsCostTry", String(expenses.customsCostTry));
    formData.set("sourceProofText", sourceProofText);
    if (officialDocumentExpected) formData.set("officialDocumentExpected", "on");
    else formData.delete("officialDocumentExpected");
    if (currency !== "TRY" && exchangeRate) {
      formData.set("exchangeRate", String(exchangeRate));
    } else {
      formData.delete("exchangeRate");
    }

    startTransition(async () => {
      const res = editId ? await updateQuote(editId, formData) : await createQuote(formData);
      if (res?.ok) {
        if (!editId && draftId) {
          pendingDraftRef.current = null;
          deleteDraft(draftId);
        }
        handleClose();
        router.refresh();
        showToast(editId ? "Teklif başarıyla güncellendi" : "Teklif başarıyla oluşturuldu", "success");
      } else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  const inputCls = ERP_FIELD;
  const labelCls = "text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-col gap-1.5";

  return (
    <>
      {!open && (
        <button
          onClick={() => {
            resetForm();
            setDraftId(newDraftId());
            setOpen(true);
          }}
          className="erp-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Yeni Teklif
        </button>
      )}
      
      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm dark:bg-black/65 pointer-events-auto" onClick={handleClose} />
          <div className="relative w-[98vw] max-w-[1800px] max-h-[90vh] overflow-y-auto rounded-2xl erp-card border-[var(--color-panel-border)] bg-[var(--color-bg)] p-6 shadow-2xl dark:shadow-[0_0_50px_rgba(0,0,0,0.5)] pointer-events-auto" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-[var(--color-heading)]">
                  {editId ? "Teklifi Düzenle" : "Yeni Teklif"}
                </h3>
              </div>
              <button
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editId && draftInfo && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/[0.06] px-4 py-2.5 text-sm">
                <p className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                  <History className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>
                    Kaldığın yerden devam ediyorsun · son kayıt {fmtDraftTime(draftInfo.savedAt)}
                    {draftInfo.drawingsDropped && " · teknik resim taslağa sığmamıştı, yeniden yükle"}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Yarım teklifi sil
                </button>
              </div>
            )}

            <form action={handleSubmit} className="space-y-5">
              <PartyPicker
                parties={parties}
                partyKey={partyKey}
                selectedParty={selectedParty}
                onPartyChange={(key, party) => {
                  setPartyKey(key);
                  setSelectedParty(party);
                  if (party) {
                    setPaymentTermDays(party.paymentTermDays);
                    const def = party.contacts?.find((c) => c.isDefault);
                    setDealContacts(def ? [{ customerContactId: def.id, isPrimary: true }] : []);
                  }
                }}
                dealContacts={dealContacts}
                onDealContactsChange={setDealContacts}
                currency={currency}
                onCurrencyChange={setCurrency}
              />

              <FxRateLoader currency={currency} onRate={onRate} />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <label className={`${labelCls} sm:col-span-2`}>
                  Vade (Gün)
                  <NumInput placeholder="0"
                    type="number"
                    name="paymentTermDays"
                    min="0"
                    value={paymentTermDays}
                    onChange={(e) => setPaymentTermDays(Math.max(0, parseInt(e.target.value) || 0))}
                    className={`mt-1 ${inputCls} tabular-nums`}
                  />
                </label>
                <label className={`${labelCls} sm:col-span-3`}>
                  Geçerlilik Tarihi
                  <input
                    name="validUntil"
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className={`mt-1 ${inputCls}`}
                  />
                </label>
                <label className={`${labelCls} sm:col-span-2`}>
                  Termin (Gün)
                  <NumInput
                    name="leadTimeDays"
                    type="number"
                    min={0}
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                    className={`mt-1 ${inputCls} tabular-nums`}
                    placeholder="Örn: 30"
                  />
                </label>
                <label className={`${labelCls} sm:col-span-3`}>
                  Kaynak
                  <select
                    name="source"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className={`mt-1 ${inputCls}`}
                  >
                    {ORDER_SOURCE.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </label>
                <label className={`${labelCls} sm:col-span-2`}>
                  Öncelik
                  <select
                    name="priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={`mt-1 ${inputCls}`}
                  >
                    {ORDER_PRIORITY.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </label>
              </div>

              <LineEditor
                rows={rows}
                breakdowns={breakdowns}
                expandedRows={expandedRows}
                currency={currency}
                exchangeRate={exchangeRate}
                costSettings={costSettings}
                paymentTermDays={paymentTermDays}
                productStocks={productStocks}
                selectedParty={selectedParty}
                customerParts={customerParts}
                onUpdateRow={updateRow}
                onClearStock={clearStock}
                onApplyStock={applyStock}
                onToggleExpand={(i) => {
                  const next = new Set(expandedRows);
                  if (next.has(i)) next.delete(i);
                  else next.add(i);
                  setExpandedRows(next);
                }}
                onRemoveRow={async (i) => {
                  const r = rows[i];
                  const name = r?.description?.trim() || r?.productCode?.trim();
                  const ok = await confirm({
                    title: "Kalem silinsin mi?",
                    message:
                      `Satır ${r?.lineNo ?? (i + 1) * 10}${name ? ` (${name})` : ""} tekliften çıkarılır; ` +
                      "içine girdiğin maliyet, fiyat ve teknik resim de silinir. Bu işlem geri alınamaz.",
                    confirmLabel: "Kalemi sil",
                    tone: "danger",
                  });
                  if (!ok) return;
                  setRows((prev) => prev.filter((_, idx) => idx !== i));
                  setExpandedRows(
                    (prev) => new Set([...prev].filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))),
                  );
                }}
              />

              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const lastLineNo = rows.length > 0 ? (rows[rows.length - 1].lineNo || 0) : 0;
                    setRows((prev) => [...prev, emptyRow(costSettings, lastLineNo + 10)]);
                  }}
                  className={`${ERP_BTN_SECONDARY} gap-1.5 px-4 py-2 text-sm font-medium`}
                >
                  <Plus className="h-4 w-4" /> Kalem Ekle
                </button>
              </div>

              <CostPanel
                currency={currency}
                exchangeRate={exchangeRate}
                taxRate={taxRate}
                onTaxRateChange={setTaxRate}
                costSettings={costSettings}
                grandTotalExclTax={grandTotalExclTax}
                taxAmount={taxAmount}
                grandTotalInclTax={grandTotalInclTax}
                grandTotalExclTaxTry={grandTotalExclTaxTry}
                taxAmountTry={taxAmountTry}
                grandTotalInclTaxTry={grandTotalInclTaxTry}
                expenses={expenses}
                onExpenseChange={(patch) => setExpenses((prev) => ({ ...prev, ...patch }))}
                expensesExclTax={expensesExclTax}
                materialNeeds={materialNeeds}
              />

              <div className={labelCls}>
                Not Etiketleri
                <NoteTagsInput value={noteTags} onChange={setNoteTags} inputCls={inputCls} />
              </div>

              <label className={labelCls}>
                Not
                <textarea
                  name="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Teklif notu (opsiyonel)"
                  rows={3}
                  maxLength={1000}
                  className={`mt-1 resize-y ${inputCls}`}
                />
              </label>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-500/10 dark:text-rose-400">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-4">
                {hasLossRisk ? (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Zarar riskli kalemler düzeltilmeden teklif oluşturulamaz.
                  </p>
                ) : expenseBlocked && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Kur okunmadan TL masraf {currency} karşılığına çevrilemez.
                  </p>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {!editId && (
                    <span
                      className={`text-xs ${
                        draftWarn === "fail"
                          ? "font-semibold text-rose-600 dark:text-rose-400"
                          : draftWarn === "noDrawings"
                            ? "font-semibold text-amber-600 dark:text-amber-400"
                            : "text-[var(--color-text-muted)]"
                      }`}
                    >
                      {draftWarn === "fail"
                        ? "Taslak kaydedilemiyor (tarayıcı izin vermiyor) — kapatırsan bilgiler kaybolur."
                        : draftWarn === "noDrawings"
                          ? "Taslak saklanıyor, ama teknik resim sığmadı — dönünce resmi yeniden yükle."
                          : "Kapatsan da tabloda “Yarım” olarak durur (bu bilgisayarda)."}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    {editId ? "Vazgeç" : "Kapat"}
                  </button>
                  <button
                    type="submit"
                    disabled={pending || hasLossRisk || expenseBlocked}
                    className="erp-btn-primary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pending ? "Kaydediliyor..." : editId ? "Kaydet" : "Teklif Oluştur"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
