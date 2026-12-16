"use client";

import { useState, useTransition } from "react";
import { Save, Percent, Coins, Factory, Clock, Layers } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { saveCostCalculationSettings } from "./actions";
import NumInput from "@/components/NumInput";

type FormDefaults = Awaited<ReturnType<typeof import("./actions").getCostSettingsFormDefaults>>;

const inputCls =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-[var(--color-text)]";
const labelCls = "text-xs font-medium text-slate-500 dark:text-slate-400";

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="erp-card rounded-2xl p-5">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-[var(--color-heading)]">
        <Icon className="h-4 w-4 text-sky-600" />
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export default function CostSettingsForm({
  defaults,
  canEdit = true,
}: {
  defaults: FormDefaults;
  canEdit?: boolean;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState(defaults);

  function setField<K extends keyof FormDefaults>(key: K, value: FormDefaults[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveCostCalculationSettings(fd);
      if (res.ok) showToast("Maliyet ayarları kaydedildi. Teklif formu anında güncellenecek.", "success");
      else showToast(res.error ?? "Kayıt başarısız.", "error");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Section title="Kâr Kalkanı & Varsayılan KDV" icon={Percent}>
        <label className={labelCls}>
          Minimum Kâr Marjı (%)
          <NumInput placeholder="0"
            name="profitMarginPercent"
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={form.profitMarginPercent}
            onChange={(e) => setField("profitMarginPercent", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">Teklifte taban fiyat — altına inilirse uyarı çıkar</span>
        </label>
        <label className={labelCls}>
          Maksimum Kâr Marjı (%)
          <NumInput placeholder="0"
            name="profitMaxPercent"
            type="number"
            min="0"
            max="500"
            step="0.1"
            value={form.profitMaxPercent}
            onChange={(e) => setField("profitMaxPercent", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            Orta (otomatik): %{new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(
              ((Number(form.profitMarginPercent) || 0) + (Number(form.profitMaxPercent) || 0)) / 2,
            )}{" "}
            — min ile maksın ortalaması
          </span>
        </label>
        <label className={labelCls}>
          Varsayılan KDV Oranı (%)
          <NumInput placeholder="0"
            name="defaultTaxRate"
            type="number"
            min="0"
            max="100"
            step="1"
            value={form.defaultTaxRate}
            onChange={(e) => setField("defaultTaxRate", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
        </label>
      </Section>

      <Section title="KDV Seçenekleri (Teklif Formu)" icon={Coins}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="col-span-1 sm:col-span-2 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-[var(--color-input)]/40">
            <label className={labelCls}>
              Oran {i + 1} (%)
              <NumInput placeholder="0"
                name={`taxRate${i}`}
                type="number"
                min="0"
                max="100"
                step="1"
                value={form[`taxRate${i}` as keyof FormDefaults] as number}
                onChange={(e) => setField(`taxRate${i}` as keyof FormDefaults, Number(e.target.value) as FormDefaults[keyof FormDefaults])}
                className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
              />
            </label>
            <label className={labelCls}>
              Etiket {i + 1}
              <input
                name={`taxLabel${i}`}
                type="text"
                value={form[`taxLabel${i}` as keyof FormDefaults] as string}
                onChange={(e) => setField(`taxLabel${i}` as keyof FormDefaults, e.target.value as FormDefaults[keyof FormDefaults])}
                className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
              />
            </label>
          </div>
        ))}
      </Section>

      <Section title="Malzeme, Talaş & Fire" icon={Layers}>
        <label className={`${labelCls} col-span-1 sm:col-span-2`}>
          Kesme (Testere) Payı — mm
          <NumInput placeholder="0"
            name="cuttingAllowanceMm"
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={form.cuttingAllowanceMm}
            onChange={(e) => setField("cuttingAllowanceMm", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            Teklif satırlarına <strong>varsayılan</strong> olarak gelir, satır bazında değiştirilebilir.
            Toplam parça boyu = teknik resimdeki işlenmiş boy + bu pay. Örn: 28 mm parça + 3 mm pay = 31 mm
            hammadde — fiyat 31 mm üzerinden hesaplanır.
          </span>
        </label>
        <label className={`${labelCls} col-span-1 sm:col-span-2`}>
          Varsayılan Çubuk Boyu — mm
          <NumInput placeholder="0"
            name="defaultBarLengthMm"
            type="number"
            min="1"
            max="20000"
            step="1"
            value={form.defaultBarLengthMm}
            onChange={(e) => setField("defaultBarLengthMm", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            MRP&apos;de &quot;kaç boy çubuk gerekiyor&quot; hesabında kullanılır. Boy malzemeye göre
            değiştiği için asıl değer <strong>malzeme kartında</strong> tutulur; kartta boş
            bırakılan hammaddeler bu varsayılana düşer.
          </span>
        </label>
        <label className={`${labelCls} col-span-1 sm:col-span-2`}>
          Fener Payı — mm
          <NumInput placeholder="0"
            name="barSafetyMarginMm"
            type="number"
            min="0"
            max="5000"
            step="1"
            value={form.barSafetyMarginMm}
            onChange={(e) => setField("barSafetyMarginMm", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            Çubuğun fenerde kalan, işlenemeyen son kısmı. Bir çubuktan kaç parça
            çıkacağı (çubuk boyu − pay) üzerinden hesaplanır: 3000 − 100 = 2900 mm ·
            2900 ÷ 66 = 43,94 → 44 parça (düz yuvarlanır).
          </span>
        </label>
        <label className={labelCls}>
          Pirinç Talaş İade Ekstra Ağırlık Oranı (%)
          <NumInput placeholder="0"
            name="brassScrapCoefficient"
            type="number"
            min="0"
            max="100"
            step="1"
            value={form.brassScrapCoefficient}
            onChange={(e) => setField("brassScrapCoefficient", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">Örn: 20 = Kesim yağı/sıvısı vb. nedenlerle talaş ağırlığına %20 ekler (0 yazarsanız saf matematik hesaplar).</span>
        </label>
        <label className={labelCls}>
          Varsayılan Talaş İade Fiyatı (TL/KG)
          <NumInput placeholder="0"
            name="defaultScrapKgPrice"
            type="number"
            min="0"
            max="999999999.99"
            step="any"
            value={form.defaultScrapKgPrice}
            onChange={(e) => setField("defaultScrapKgPrice", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
        </label>
        <label className={labelCls}>
          Varsayılan Birim Kaplama Maliyeti (TL)
          <NumInput placeholder="0"
            name="defaultPlatingCost"
            type="number"
            min="0"
            max="999999999.99"
            step="any"
            value={form.defaultPlatingCost}
            onChange={(e) => setField("defaultPlatingCost", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
        </label>
      </Section>

      <Section title="Üretim & Makine Maliyetleri" icon={Factory}>
        <label className={labelCls}>
          Vardiya Kapasitesi (Dakika)
          <NumInput placeholder="0"
            name="shiftCapacityMinutes"
            type="number"
            min="1"
            max="1440"
            step="1"
            value={form.shiftCapacityMinutes}
            onChange={(e) => setField("shiftCapacityMinutes", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            Varsayılan 540 dk (9 saat) · Günlük parça = kapasite ÷ (işleme süresi (sn) / 60)
          </span>
        </label>
        <label className={labelCls}>
          Günlük Makine Maliyeti — Standart (TL)
          <NumInput placeholder="0"
            name="dailyMachineCostStandard"
            type="number"
            min="0"
            max="999999999.99"
            step="any"
            value={form.dailyMachineCostStandard}
            onChange={(e) => setField("dailyMachineCostStandard", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
        </label>
        <label className={labelCls}>
          Günlük Makine Maliyeti — Paslanmaz (TL)
          <NumInput placeholder="0"
            name="dailyMachineCostStainless"
            type="number"
            min="0"
            max="999999999.99"
            step="any"
            value={form.dailyMachineCostStainless}
            onChange={(e) => setField("dailyMachineCostStainless", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
        </label>
      </Section>

      <Section title="Vade Farkı" icon={Clock}>
        <label className={labelCls}>
          Aylık Vade Farkı (%)
          <NumInput placeholder="0"
            name="vadeMarkupPercentPerMonth"
            type="number"
            min="0"
            max="50"
            step="0.1"
            value={form.vadeMarkupPercentPerMonth}
            onChange={(e) => setField("vadeMarkupPercentPerMonth", Number(e.target.value))}
            className={inputCls}
            readOnly={!canEdit}
            disabled={!canEdit}
          />
          <span className="mt-1 block text-[10px] text-slate-400">
            Çarpan = 1 + (vade gün / 30) × (aylık % / 100)
          </span>
        </label>
      </Section>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200">
        <p>
          Kaydedilen parametreler teklif formundaki <strong>Çıplak Birim Maliyet</strong> ve{" "}
          <strong>Öneri (Min %X)</strong> hesaplarına anında yansır.
          {form.updatedAt && (
            <span className="ml-1 text-slate-500">
              Son güncelleme:{" "}
              {new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(
                new Date(form.updatedAt),
              )}
            </span>
          )}
        </p>
        <button
          type="submit"
          disabled={pending || !canEdit}
          className="erp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {pending ? "Kaydediliyor…" : "Ayarları Kaydet"}
        </button>
      </div>
    </form>
  );
}
