"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Calculator, Plus, X } from "lucide-react";
import FormattedNumberInput from "./FormattedNumberInput";
import { ERP_FIELD } from "@/lib/ui-classes";
import {
  DENSITIES,
  axialRange,
  computeVolume,
  holeDiameter,
  isRoundish,
  parseThread,
  stepAt,
  stepSize,
  stepThread,
  type AxialHole,
  type ConeHole,
  type CrossHole,
  type Hole,
  type MouthChamfer,
  type HoleEnd,
  type NetWeightCalcState,
  type Step,
  type StepShape,
  type ThreadMode,
  type VolumeBreakdown,
} from "@/lib/net-weight";

export const BRASS_DENSITY = 8.47;

const fmt = (n: number, d = 2) =>
  new Intl.NumberFormat("tr-TR", { maximumFractionDigits: d }).format(Number.isFinite(n) ? n : 0);

const SHAPES: { value: StepShape; label: string }[] = [
  { value: "ROUND", label: "Yuvarlak" },
  { value: "HEX", label: "Altıgen" },
  { value: "SQUARE", label: "Kare" },
  { value: "FLATS", label: "İki yanı düz" },
];

const newStep = (id: number, length = 0): Step => ({
  id,
  shape: "ROUND",
  size: 0,
  flat: 0,
  length,
  thread: "",
  chamferL: 0,
  chamferR: 0,
});

const field = `${ERP_FIELD} tabular-nums pr-11`;
const unit =
  "pointer-events-none absolute right-2.5 top-0 flex h-[38px] items-center text-[11px] text-[var(--color-text-muted)]";
const iconBtn =
  "inline-flex h-[38px] w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition hover:bg-[var(--color-input)] hover:text-[var(--color-text-primary)]";
const addBtn =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-sky-600 transition hover:bg-sky-500/10 dark:text-sky-400";
const sectionTitle = "mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]";
const check = "inline-flex h-[38px] cursor-pointer select-none items-center gap-1.5 text-xs text-[var(--color-text-secondary)]";
const rowBox =
  "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-2";
const fieldsLine = "flex min-w-0 flex-wrap items-start gap-x-2 gap-y-2";
const optionsLine = "mt-1 flex flex-wrap items-center gap-x-5 pl-[104px] max-sm:pl-0";

function Field({ label, w = "w-28", children }: { label: string; w?: string; children: React.ReactNode }) {
  return (
    <div className={`flex shrink-0 flex-col gap-1 ${w}`}>
      <span className="truncate text-[11px] font-medium leading-4 text-[var(--color-text-muted)]">{label}</span>
      {children}
    </div>
  );
}

function Blank({ text = "—", title }: { text?: string; title?: string }) {
  return (
    <span
      className="flex h-[38px] items-center rounded-lg border border-dashed border-[var(--color-panel-border)] px-3 text-xs text-[var(--color-text-muted)]"
      title={title}
    >
      {text}
    </span>
  );
}

function Num({
  value,
  onChange,
  label,
  u,
  w = "w-full",
  max = 10000,
  placeholder,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  u: string;
  w?: string;
  max?: number;
  placeholder?: string;
}) {
  return (
    <span className={`relative block shrink-0 ${w}`}>
      <FormattedNumberInput
        maxVal={max}
        value={value}
        onChange={onChange}
        placeholder={placeholder ?? label}
        aria-label={label}
        title={label}
        className={field}
      />
      <span className={unit}>{u}</span>
    </span>
  );
}

function ThreadInput({ value, onChange, label, example = "M12" }: { value: string; onChange: (s: string) => void; label: string; example?: string }) {
  const bad = value.trim() !== "" && !parseThread(value);
  return (
    <span className="block w-full">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`ör. ${example}`}
        aria-label={label}
        title={bad ? "Anlaşılmadı — ör. M12, M30x1,5, G1/2" : `${label} — ör. M12, M30x1,5, G1/2`}
        className={`${ERP_FIELD} ${bad ? "border-red-400" : ""}`}
      />
    </span>
  );
}

function EndSelect({ value, onChange }: { value: HoleEnd; onChange: (e: HoleEnd) => void }) {
  return (
    <span className="block w-full">
      <select value={value} onChange={(e) => onChange(e.target.value as HoleEnd)} className={ERP_FIELD} aria-label="Hangi uçtan">
        <option value="L">Sol uçtan</option>
        <option value="R">Sağ uçtan</option>
      </select>
    </span>
  );
}

function RowEnd({ mm3, minus, onRemove, removeTitle }: { mm3: number; minus?: boolean; onRemove?: () => void; removeTitle: string }) {
  return (
    <div className="mt-5 flex h-[38px] items-center gap-1">
      <span className="min-w-[84px] text-right text-xs tabular-nums text-[var(--color-text-secondary)]">
        {minus && Math.round(mm3) > 0 ? "−" : ""}
        {fmt(mm3, 0)} mm³
      </span>
      {onRemove ? (
        <button type="button" title={removeTitle} aria-label={removeTitle} onClick={onRemove} className={iconBtn}>
          <X className="h-4 w-4" />
        </button>
      ) : (
        <span className="w-9" />
      )}
    </div>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <span className={`inline-flex h-7 w-[96px] shrink-0 items-center justify-center rounded-md text-[11px] font-semibold ${tone}`}>
      {children}
    </span>
  );
}

function TypeCell({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <Field label="Tür" w="w-[96px]">
      <span className="flex h-[38px] items-center">
        <Badge tone={tone}>{children}</Badge>
      </span>
    </Field>
  );
}

function FromThread({ major, w = "w-full" }: { major: number; w?: string }) {
  return (
    <span
      className={`flex h-[38px] shrink-0 items-center rounded-lg border border-dashed border-[var(--color-panel-border)] px-3 text-xs tabular-nums text-[var(--color-text-secondary)] ${w}`}
      title="Çap dişten alındı"
    >
      Ø {fmt(major, 3)}
    </span>
  );
}

export default function NetWeightCalculator({
  partLength,
  initial,
  onChange,
  onApply,
  onClose,
}: {
  partLength: number;
  initial?: NetWeightCalcState;
  onChange?: (state: NetWeightCalcState) => void;
  onApply: (gr: number) => void;
  onClose: () => void;
}) {
  const [steps, setSteps] = useState<Step[]>(() =>
    initial?.steps?.length ? initial.steps : [newStep(1, partLength || 0)],
  );
  const [holes, setHoles] = useState<Hole[]>(() => initial?.holes ?? []);
  const [density, setDensity] = useState(() => initial?.density ?? BRASS_DENSITY);
  const [mode, setMode] = useState<ThreadMode>(() => initial?.mode ?? "REAL");
  const idRef = useRef(
    Math.max(1, ...(initial?.steps ?? []).map((s) => s.id), ...(initial?.holes ?? []).map((h) => h.id)) + 1,
  );
  const takeId = () => idRef.current++;

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    onChangeRef.current?.({ steps, holes, density, mode });
  }, [steps, holes, density, mode]);

  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  const v = computeVolume(steps, holes, mode);
  const netGr = (v.net / 1000) * density;
  const lenMismatch = partLength > 0 && v.totalLength > 0 && Math.abs(v.totalLength - partLength) > 0.05;

  const patchStep = (id: number, p: Partial<Step>) => setSteps((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const patchHole = (id: number, p: Partial<AxialHole> | Partial<CrossHole> | Partial<ConeHole> | Partial<MouthChamfer>) =>
    setHoles((s) => s.map((x) => (x.id === id ? ({ ...x, ...p } as Hole) : x)));
  const removeHole = (id: number) => setHoles((p) => p.filter((x) => x.id !== id));

  return (
    <div ref={rootRef} className="scroll-mt-4 rounded-xl border border-sky-500/30 bg-sky-500/[0.04] p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]">
            <Calculator className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Net ağırlığı resimden hesapla
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Teknik resimdeki ölçüleri soldan sağa gir; sonuç «İşlenmiş net ağırlık» kutusuna yazılır.
          </p>
        </div>
        <button type="button" onClick={onClose} title="Hesaplayıcıyı kapat" aria-label="Hesaplayıcıyı kapat" className={iconBtn}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:grid-rows-[auto_1fr]">
        <div className="xl:col-start-1 xl:row-start-1">
          <PartPreview steps={steps} holes={holes} v={v} />
        </div>

        <div className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <p className={sectionTitle}>Dış kademeler — soldan sağa</p>
          <div className="space-y-2">
            {steps.map((s, ix) => {
              const roundish = isRoundish(s);
              const flatShape = s.shape === "HEX" || s.shape === "SQUARE";
              const t = stepThread(s);
              return (
                <div key={s.id} className={rowBox}>
                  <div className={fieldsLine}>
                    <Field label="#" w="w-5">
                      <span className="flex h-[38px] items-center justify-end text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">
                        {ix + 1}
                      </span>
                    </Field>
                    <Field label="Şekil" w="w-[136px]">
                      <select
                        value={s.shape}
                        onChange={(e) => patchStep(s.id, { shape: e.target.value as StepShape })}
                        className={ERP_FIELD}
                        aria-label="Kesit"
                      >
                        {SHAPES.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label={flatShape ? "Anahtar ağzı" : "Çap"}>
                      {t ? (
                        <FromThread major={t.major} />
                      ) : (
                        <Num
                          value={s.size}
                          onChange={(n) => patchStep(s.id, { size: n })}
                          label={flatShape ? "Anahtar ağzı (mm)" : "Çap (mm)"}
                          placeholder={flatShape ? "Ağız" : "Çap"}
                          u={flatShape ? "SW" : "Ø"}
                          max={1000}
                        />
                      )}
                    </Field>
                    <Field label="Boy">
                      <Num value={s.length} onChange={(n) => patchStep(s.id, { length: n })} label="Kademe boyu (mm)" placeholder="Boy" u="mm" />
                    </Field>
                    <Field label="Dış diş">
                      {roundish ? (
                        <ThreadInput value={s.thread} onChange={(x) => patchStep(s.id, { thread: x })} label="Dış diş" />
                      ) : (
                        <Blank title="Altıgen ve karede diş yok" />
                      )}
                    </Field>
                    <Field label="Pah sol" w="w-24">
                      {roundish ? (
                        <Num value={s.chamferL} onChange={(n) => patchStep(s.id, { chamferL: n })} label="Sol uç pahı (mm × 45°)" placeholder="0" u="×45°" max={100} />
                      ) : (
                        <Blank />
                      )}
                    </Field>
                    <Field label="Pah sağ" w="w-24">
                      {roundish ? (
                        <Num value={s.chamferR} onChange={(n) => patchStep(s.id, { chamferR: n })} label="Sağ uç pahı (mm × 45°)" placeholder="0" u="×45°" max={100} />
                      ) : (
                        <Blank />
                      )}
                    </Field>
                    {s.shape === "FLATS" && (
                      <Field label="Düz arası" w="w-24">
                        <Num value={s.flat} onChange={(n) => patchStep(s.id, { flat: n })} label="Düz yüzler arası (mm)" placeholder="mm" u="mm" max={1000} />
                      </Field>
                    )}
                    {s.shape !== "ROUND" && (
                      <Field label="Uçtan görünüş" w="w-[112px]">
                        <ShapeGlyph s={s} />
                      </Field>
                    )}
                  </div>
                  <RowEnd
                    mm3={v.perStep[s.id] || 0}
                    removeTitle="Bu kademeyi çıkar"
                    onRemove={steps.length > 1 ? () => setSteps((p) => p.filter((x) => x.id !== s.id)) : undefined}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
            <button type="button" onClick={() => setSteps((p) => [...p, newStep(takeId())])} className={addBtn}>
              <Plus className="h-3.5 w-3.5" /> Kademe ekle
            </button>
            <span className="text-xs tabular-nums text-[var(--color-text-muted)]">Toplam boy {fmt(v.totalLength)} mm</span>
          </div>
          {lenMismatch && (
            <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              Kademe boyları toplamı {fmt(v.totalLength)} mm, işlenmiş boy {fmt(partLength)} mm — bir kademe eksik ya da fazla olabilir.
            </p>
          )}

          <p className={`${sectionTitle} mt-5`}>Delikler ve havşalar — düşülür</p>
          {holes.length === 0 && (
            <p className="rounded-lg border border-dashed border-[var(--color-panel-border)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
              Delik yok. Uçtan açılan delik için «İç delik», yandan açılan için «Dış delik».
            </p>
          )}
          <div className="space-y-2">
            {holes.map((h) => {
              const t = (h.kind === "AXIAL" || h.kind === "CROSS") && h.thread ? parseThread(h.thread) : null;
              const dia =
                h.kind !== "AXIAL" && h.kind !== "CROSS" ? null : t ? (
                  <FromThread major={t.major} />
                ) : (
                  <Num value={h.diameter} onChange={(n) => patchHole(h.id, { diameter: n })} label="Delik çapı (mm)" placeholder="Çap" u="Ø" max={1000} />
                );
              const end = <RowEnd mm3={v.perHole[h.id] || 0} minus removeTitle="Bu deliği çıkar" onRemove={() => removeHole(h.id)} />;

              if (h.kind === "AXIAL") {
                return (
                  <div key={h.id} className={rowBox}>
                    <div className="min-w-0">
                      <div className={fieldsLine}>
                        <TypeCell tone="bg-sky-500/15 text-sky-700 dark:text-sky-300">İç · eksenel</TypeCell>
                        <Field label="Uç" w="w-[120px]">
                          <EndSelect value={h.end} onChange={(e) => patchHole(h.id, { end: e })} />
                        </Field>
                        <Field label="Çap">{dia}</Field>
                        <Field label="Derinlik">
                          {h.through ? (
                            <Blank text="boydan boya" />
                          ) : (
                            <Num value={h.depth} onChange={(n) => patchHole(h.id, { depth: n })} label="Derinlik (mm)" placeholder="Derinlik" u="mm" />
                          )}
                        </Field>
                        <Field label="Uçtan başlar">
                          {h.through ? (
                            <Blank />
                          ) : (
                            <Num value={h.start} onChange={(n) => patchHole(h.id, { start: n })} label="Uçtan başlangıç (mm) — kademeli delikte iç basamak" placeholder="0" u="mm" />
                          )}
                        </Field>
                        <Field label="İç diş">
                          <ThreadInput value={h.thread} onChange={(x) => patchHole(h.id, { thread: x })} label="İç diş" example="M4" />
                        </Field>
                      </div>
                      <div className={optionsLine}>
                        <label className={check}>
                          <input type="checkbox" checked={h.through} onChange={(e) => patchHole(h.id, { through: e.target.checked })} />
                          Boydan boya
                        </label>
                        {!h.through && (
                          <label className={check} title="Kör deliğin dibindeki 118° matkap ucu konisi">
                            <input type="checkbox" checked={h.drillTip} onChange={(e) => patchHole(h.id, { drillTip: e.target.checked })} />
                            Matkap ucu
                          </label>
                        )}
                      </div>
                    </div>
                    {end}
                  </div>
                );
              }

              if (h.kind === "CROSS") {
                return (
                  <div key={h.id} className={rowBox}>
                    <div className="min-w-0">
                      <div className={fieldsLine}>
                        <TypeCell tone="bg-amber-500/15 text-amber-700 dark:text-amber-300">Dış · çapraz</TypeCell>
                        <Field label="Soldan konum" w="w-[120px]">
                          <Num value={h.position} onChange={(n) => patchHole(h.id, { position: n })} label="Delik merkezi — sol uçtan (mm)" placeholder="mm" u="mm" />
                        </Field>
                        <Field label="Çap">{dia}</Field>
                        <Field label="Derinlik">
                          {h.through ? (
                            <Blank text="tam geçer" />
                          ) : (
                            <Num value={h.depth} onChange={(n) => patchHole(h.id, { depth: n })} label="Yüzeyden derinlik (mm)" placeholder="mm" u="mm" />
                          )}
                        </Field>
                        <Field label="Geçer mi">
                          <select
                            value={h.through ? "T" : "B"}
                            onChange={(e) => patchHole(h.id, { through: e.target.value === "T" })}
                            className={ERP_FIELD}
                            aria-label="Geçer mi"
                          >
                            <option value="T">Geçer</option>
                            <option value="B">Kör</option>
                          </select>
                        </Field>
                        <Field label="Diş">
                          <ThreadInput value={h.thread} onChange={(x) => patchHole(h.id, { thread: x })} label="Delik dişi" example="M4" />
                        </Field>
                      </div>
                      {!(h.position > 0) && (
                        <p className={`${optionsLine} text-xs text-amber-700 dark:text-amber-400`}>Soldan konum girilince hesaba girer.</p>
                      )}
                    </div>
                    {end}
                  </div>
                );
              }

              if (h.kind === "MOUTH") {
                return (
                  <div key={h.id} className={rowBox}>
                    <div className="min-w-0">
                      <div className={fieldsLine}>
                        <TypeCell tone="bg-teal-500/15 text-teal-700 dark:text-teal-300">Ağız pahı</TypeCell>
                        <Field label="Uç" w="w-[120px]">
                          <EndSelect value={h.end} onChange={(e) => patchHole(h.id, { end: e })} />
                        </Field>
                        <Field label="Pah">
                          <Num value={h.chamfer} onChange={(n) => patchHole(h.id, { chamfer: n })} label="Delik ağzı pahı (mm × 45°)" placeholder="0" u="×45°" max={100} />
                        </Field>
                      </div>
                      <p className={`${optionsLine} text-xs text-[var(--color-text-muted)]`}>Delik çapı o uçtaki iç delikten alınır.</p>
                    </div>
                    {end}
                  </div>
                );
              }

              return (
                <div key={h.id} className={rowBox}>
                  <div className={fieldsLine}>
                    <TypeCell tone="bg-violet-500/15 text-violet-700 dark:text-violet-300">Punta · havşa</TypeCell>
                    <Field label="Uç" w="w-[120px]">
                      <EndSelect value={h.end} onChange={(e) => patchHole(h.id, { end: e })} />
                    </Field>
                    <Field label="Ağız çapı">
                      <Num value={h.diameter} onChange={(n) => patchHole(h.id, { diameter: n })} label="Ağız çapı (mm)" placeholder="Ağız" u="Ø" max={1000} />
                    </Field>
                    <Field label="Derinlik">
                      <Num value={h.depth} onChange={(n) => patchHole(h.id, { depth: n })} label="Koninin ucuna kadar derinlik (mm)" placeholder="Derinlik" u="mm" />
                    </Field>
                  </div>
                  {end}
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <button
              type="button"
              className={addBtn}
              title="Uçtan, eksen boyunca: iç delik, iç diş, kademeli delik"
              onClick={() =>
                setHoles((p) => [
                  ...p,
                  { id: takeId(), kind: "AXIAL", end: "L", start: 0, diameter: 0, thread: "", depth: 0, through: false, drillTip: false },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" /> İç delik (eksenel)
            </button>
            <button
              type="button"
              className={addBtn}
              title="Yandan, gövdeye dik: çapraz delik"
              onClick={() =>
                setHoles((p) => [...p, { id: takeId(), kind: "CROSS", position: 0, diameter: 0, thread: "", through: true, depth: 0 }])
              }
            >
              <Plus className="h-3.5 w-3.5" /> Dış delik (çapraz)
            </button>
            <button
              type="button"
              className={addBtn}
              title="Resimde delik ağzında «1 X 45°» gibi yazan pah — yalnız ucu ve ölçüyü gir"
              onClick={() => setHoles((p) => [...p, { id: takeId(), kind: "MOUTH", end: "L", chamfer: 0 }])}
            >
              <Plus className="h-3.5 w-3.5" /> Delik ağzı pahı
            </button>
            <button
              type="button"
              className={addBtn}
              title="Uçtaki punta konisi ya da havşa: ağız çapı ve koninin ucuna kadar derinlik"
              onClick={() => setHoles((p) => [...p, { id: takeId(), kind: "CONE", end: "L", diameter: 0, depth: 0 }])}
            >
              <Plus className="h-3.5 w-3.5" /> Punta / havşa
            </button>
          </div>
        </div>

        <div className="self-start rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-3 xl:col-start-1 xl:row-start-2">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Net ağırlık</p>
              <p className="text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{fmt(netGr)} gr</p>
            </div>
            <button
              type="button"
              disabled={!(netGr > 0)}
              onClick={() => {
                onApply(Math.round(netGr * 100) / 100);
                onClose();
              }}
              className="erp-btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Net ağırlık kutusuna yaz
            </button>
          </div>

          <dl className="mt-3 space-y-1 border-t border-[var(--color-panel-border)] pt-2 text-xs tabular-nums">
            <BreakRow label="Dış hacim" mm3={v.outer} />
            <BreakRow label="Pah" mm3={v.chamfers} minus />
            <BreakRow label="İç delikler" mm3={v.axial} minus />
            <BreakRow label="Çapraz delikler" mm3={v.cross} minus />
            <BreakRow label="Punta, havşa, ağız pahı" mm3={v.cones} minus />
            <div className="flex justify-between border-t border-[var(--color-panel-border)] pt-1 font-semibold text-[var(--color-text-primary)]">
              <dt>Net hacim</dt>
              <dd>
                {fmt(v.net, 0)} mm³ · {fmt(v.net / 1000, 3)} cm³
              </dd>
            </div>
          </dl>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <span className="block w-44">
              <select
                value={DENSITIES.find((d) => d.value === density)?.key ?? ""}
                onChange={(e) => {
                  const d = DENSITIES.find((x) => x.key === e.target.value);
                  if (d) setDensity(d.value);
                }}
                className="erp-field h-8 w-full rounded-md px-2 text-xs outline-none"
                aria-label="Malzeme"
              >
                {DENSITIES.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
                {!DENSITIES.some((d) => d.value === density) && <option value="">Elle girildi</option>}
              </select>
            </span>
            <span className="relative inline-block w-16">
              <FormattedNumberInput
                maxVal={25}
                value={density}
                onChange={(num: number) => setDensity(num)}
                aria-label="Yoğunluk (g/cm³)"
                className="erp-field h-8 w-full rounded-md px-1.5 text-center text-xs tabular-nums outline-none"
              />
            </span>
            g/cm³
          </div>

          <div className="mt-3">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Diş hesabı</p>
            <div className="inline-flex rounded-lg border border-[var(--color-panel-border)] p-0.5 text-xs" role="radiogroup" aria-label="Diş hesabı">
              {(
                [
                  ["REAL", "Gerçek parça", "Diş açılmış gerçek parça: böğür çapı (dış çap − 0,65 × hatve)"],
                  ["DRAWING", "Resimdeki gibi (CAD)", "Resimdeki ağırlıkla karşılaştırmak için: CAD dişi modellemez — dış diş tam çap, iç diş matkap çapı"],
                ] as const
              ).map(([m, label, tip]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  title={tip}
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    mode === m
                      ? "bg-sky-600 text-white"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-input)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {v.warnings.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-2 text-xs text-amber-800 dark:text-amber-300">
              {v.warnings.map((w) => (
                <li key={w} className="flex gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {w}
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-[11px] text-[var(--color-text-muted)]">
            Freze cebi, kanal, tırtıl ve altıgen köşe pahı hesaba girmez — sonuç yaklaşık.
          </p>
        </div>
      </div>
    </div>
  );
}

function BreakRow({ label, mm3, minus }: { label: string; mm3: number; minus?: boolean }) {
  if (minus && !(Math.round(mm3) > 0)) return null;
  return (
    <div className="flex justify-between text-[var(--color-text-secondary)]">
      <dt>{label}</dt>
      <dd>
        {minus ? "− " : ""}
        {fmt(mm3, 0)} mm³
      </dd>
    </div>
  );
}

function ShapeGlyph({ s }: { s: Step }) {
  const r = 17;
  const d = s.size > 0 ? s.size : 0;
  let shape: React.ReactNode;
  let top = "";
  let bottom = "";
  if (s.shape === "FLATS") {
    top = d > 0 ? `Ø${fmt(d)}` : "Ø —";
    if (d > 0 && s.flat > 0 && s.flat < d) {
      const f = (r * s.flat) / d;
      const cx = Math.sqrt(r * r - f * f);
      shape = <path d={`M${-cx},${-f} L${cx},${-f} A${r} ${r} 0 0 1 ${cx},${f} L${-cx},${f} A${r} ${r} 0 0 1 ${-cx},${-f} Z`} />;
      bottom = `düz ${fmt(s.flat)}`;
    } else {
      shape = <circle r={r} />;
      bottom = "düz arası gir";
    }
  } else if (s.shape === "HEX") {
    const a = r * Math.cos(Math.PI / 6);
    shape = <polygon points={`${r},0 ${r / 2},${a} ${-r / 2},${a} ${-r},0 ${-r / 2},${-a} ${r / 2},${-a}`} />;
    top = d > 0 ? `SW ${fmt(d)}` : "SW —";
    bottom = "altıgen";
  } else {
    shape = <rect x={-14} y={-14} width={28} height={28} />;
    top = d > 0 ? `SW ${fmt(d)}` : "SW —";
    bottom = "kare";
  }
  return (
    <svg viewBox="-44 -30 88 60" className="h-[76px] w-[112px]" role="img" aria-label={`Uçtan görünüş: ${top}, ${bottom}`}>
      <g className="fill-sky-500/15 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.4">{shape}</g>
      <g stroke="var(--color-text-muted)" strokeWidth="0.6" strokeDasharray="5 2 1 2">
        <line x1={-22} y1={0} x2={22} y2={0} />
        <line x1={0} y1={-21} x2={0} y2={21} />
      </g>
      <g fontSize="9.5" textAnchor="middle" fill="var(--color-text-secondary)" className="tabular-nums">
        <text y={-21}>{top}</text>
        <text y={28}>{bottom}</text>
      </g>
    </svg>
  );
}

function drawRadius(s: Step) {
  const d = stepSize(s, "DRAWING");
  if (s.shape === "HEX") return d / Math.sqrt(3);
  if (s.shape === "SQUARE") return d / Math.SQRT2;
  if (hasFlats(s)) return s.flat / 2;
  return d / 2;
}

function hasFlats(s: Step) {
  return s.shape === "FLATS" && s.flat > 0 && s.flat < stepSize(s, "DRAWING");
}

function envelopeRadius(s: Step) {
  return hasFlats(s) ? stepSize(s, "DRAWING") / 2 : drawRadius(s);
}

type PreviewProps = { steps: Step[]; holes: Hole[]; v: VolumeBreakdown };
type ViewKey = "SIDE" | "FRONT" | "TOP" | "BACK";

const VIEWS: { key: ViewKey; label: string; caption: string }[] = [
  { key: "SIDE", label: "Yandan", caption: "Yandan — A-A kesiti (taralı yer malzeme)" },
  { key: "FRONT", label: "Önden", caption: "Önden — sol uca bakış · kesikli çizgi arkada kalan" },
  { key: "TOP", label: "Üstten", caption: "Üstten — yukarıdan bakış · kesikli çizgi içeride kalan" },
  { key: "BACK", label: "Arkadan", caption: "Arkadan — sağ uca bakış · kesikli çizgi arkada kalan" },
];

const PREVIEW_STROKE = "var(--color-text-secondary)";
const PREVIEW_HOLE = "var(--color-inset)";
const PREVIEW_AXIS = "#0ea5e9";

function PartPreview(props: PreviewProps) {
  const [view, setView] = useState<ViewKey>("SIDE");
  const L = props.v.totalLength;
  const maxD = Math.max(0, ...props.steps.map((s) => 2 * envelopeRadius(s)));
  if (!(L > 0) || !(maxD > 0)) {
    return (
      <div className="flex h-[180px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--color-panel-border)] bg-[var(--color-inset)] px-4 text-center">
        <p className="text-sm font-medium text-[var(--color-text-secondary)]">Parçanın kesiti burada çizilir</p>
        <p className="text-xs text-[var(--color-text-muted)]">İlk kademenin çapını ve boyunu gir.</p>
      </div>
    );
  }
  const current = VIEWS.find((x) => x.key === view) ?? VIEWS[0];
  return (
    <div className="rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-inset)]">
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--color-panel-border)] px-2 py-1.5" role="tablist" aria-label="Görünüş">
        {VIEWS.map((o) => (
          <button
            key={o.key}
            type="button"
            role="tab"
            aria-selected={view === o.key}
            title={o.caption}
            onClick={() => setView(o.key)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              view === o.key
                ? "bg-sky-600 text-white"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-panel)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {view === "SIDE" ? (
        <SideView {...props} />
      ) : view === "TOP" ? (
        <TopView {...props} />
      ) : (
        <EndView {...props} end={view === "FRONT" ? "L" : "R"} />
      )}
      <p className="border-t border-[var(--color-panel-border)] px-3 py-1.5 text-[11px] text-[var(--color-text-muted)]">{current.caption}</p>
    </div>
  );
}

function ThreadMarks({
  x0,
  x1,
  rBase,
  rTip,
  pitch,
  k,
  X,
  Y,
  helix,
}: {
  x0: number;
  x1: number;
  rBase: number;
  rTip: number;
  pitch: number;
  k: number;
  X: (x: number) => number;
  Y: (y: number) => number;
  helix?: boolean;
}) {
  if (!(x1 > x0) || !(pitch > 0)) return null;
  if (pitch * k < 5) {
    return (
      <g stroke={PREVIEW_STROKE} strokeWidth="0.8">
        <line x1={X(x0)} y1={Y(rTip)} x2={X(x1)} y2={Y(rTip)} />
        <line x1={X(x0)} y1={Y(-rTip)} x2={X(x1)} y2={Y(-rTip)} />
      </g>
    );
  }
  const pts: [number, number][] = [[x0, rBase]];
  const crests: number[] = [];
  for (let x = x0; x < x1 - 1e-9; x += pitch) {
    const xm = Math.min(x + pitch / 2, x1);
    crests.push(xm);
    pts.push([xm, rTip], [Math.min(x + pitch, x1), rBase]);
  }
  const poly = (sgn: 1 | -1) => pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(sgn * y).toFixed(1)}`).join(" ");
  return (
    <g>
      {helix && pitch * k >= 8 && (
        <g stroke={PREVIEW_STROKE} strokeWidth="0.6" opacity="0.45">
          {crests.map((xc, i) =>
            xc + pitch / 2 <= x1 ? <line key={i} x1={X(xc)} y1={Y(rBase)} x2={X(xc + pitch / 2)} y2={Y(-rBase)} /> : null,
          )}
        </g>
      )}
      <g fill={PREVIEW_HOLE} stroke={PREVIEW_STROKE} strokeWidth="0.9" strokeLinejoin="round">
        <polygon points={poly(1)} />
        <polygon points={poly(-1)} />
      </g>
    </g>
  );
}

function sectionShapePath(s: Step, k: number, cx: number, cy: number) {
  const d = stepSize(s, "DRAWING");
  const r = (d / 2) * k;
  if (hasFlats(s)) {
    const f = (s.flat / 2) * k;
    const c = Math.sqrt(r * r - f * f);
    return `M${cx - c},${cy - f} L${cx + c},${cy - f} A${r} ${r} 0 0 1 ${cx + c},${cy + f} L${cx - c},${cy + f} A${r} ${r} 0 0 1 ${cx - c},${cy - f} Z`;
  }
  if (s.shape === "HEX" || s.shape === "SQUARE") {
    const n = s.shape === "HEX" ? 6 : 4;
    const R = drawRadius(s) * k;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return `${(cx + R * Math.cos(a)).toFixed(1)},${(cy + R * Math.sin(a)).toFixed(1)}`;
    });
    return `M${pts.join(" L")} Z`;
  }
  return `M${cx - r},${cy} A${r} ${r} 0 1 0 ${cx + r},${cy} A${r} ${r} 0 1 0 ${cx - r},${cy} Z`;
}

function EndView({ steps, holes, end }: PreviewProps & { end: HoleEnd }) {
  const W = 640;
  const size = 220;
  const pad = 22;
  const maxD = Math.max(0, ...steps.map((s) => 2 * envelopeRadius(s)));
  const k = size / maxD;
  const H = size + 2 * pad;
  const cx = W / 2;
  const cy = pad + size / 2;
  const near = end === "L" ? steps : [...steps].reverse();
  const outlines = near.map((s, i) => ({
    s,
    visible: near.slice(0, i).every((p) => envelopeRadius(s) > envelopeRadius(p) + 1e-9),
  }));
  const ext = maxD / 2 + 0.15 * maxD;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[320px] w-full" role="img" aria-label={end === "L" ? "Önden görünüş" : "Arkadan görünüş"}>
      <g stroke={PREVIEW_AXIS} strokeWidth="0.8" strokeDasharray="10 3 2 3">
        <line x1={cx - ext * k} y1={cy} x2={cx + ext * k} y2={cy} />
        <line x1={cx} y1={cy - ext * k} x2={cx} y2={cy + ext * k} />
      </g>
      {outlines
        .slice()
        .reverse()
        .map(({ s, visible }) => (
          <path
            key={`o${s.id}`}
            d={sectionShapePath(s, k, cx, cy)}
            fill={visible ? "rgb(14 165 233 / 0.06)" : "none"}
            stroke={PREVIEW_STROKE}
            strokeWidth={visible ? 1.4 : 0.9}
            strokeDasharray={visible ? undefined : "5 3"}
          />
        ))}
      {outlines.map(({ s, visible }) => {
        const t = stepThread(s);
        if (!t || !visible) return null;
        const r = ((t.major - 1.0825 * t.pitch) / 2) * k;
        return <path key={`et${s.id}`} d={`M${cx + r},${cy} A${r} ${r} 0 1 1 ${cx},${cy - r}`} fill="none" stroke={PREVIEW_STROKE} strokeWidth="0.8" />;
      })}
      {holes.map((h) => {
        if (h.kind === "AXIAL") {
          const r = (holeDiameter(h, "DRAWING") / 2) * k;
          if (!(r > 0)) return null;
          const visible = h.end === end || h.through;
          const t = h.thread ? parseThread(h.thread) : null;
          return (
            <g key={`a${h.id}`}>
              <circle cx={cx} cy={cy} r={r} fill={visible ? PREVIEW_HOLE : "none"} stroke={PREVIEW_STROKE} strokeWidth={visible ? 1.3 : 0.9} strokeDasharray={visible ? undefined : "5 3"} />
              {t && visible && (
                <path d={`M${cx + (t.major / 2) * k},${cy} A${(t.major / 2) * k} ${(t.major / 2) * k} 0 1 1 ${cx},${cy - (t.major / 2) * k}`} fill="none" stroke={PREVIEW_STROKE} strokeWidth="0.8" />
              )}
            </g>
          );
        }
        if (h.kind === "CONE" && h.diameter > 0) {
          const visible = h.end === end;
          return (
            <circle key={`c${h.id}`} cx={cx} cy={cy} r={(h.diameter / 2) * k} fill="none" stroke={PREVIEW_STROKE} strokeWidth={visible ? 1.2 : 0.9} strokeDasharray={visible ? undefined : "5 3"} />
          );
        }
        if (h.kind === "MOUTH" && h.chamfer > 0 && h.end === end) {
          const bore = holes.find((x) => x.kind === "AXIAL" && (x.end === end || x.through)) as AxialHole | undefined;
          const rb = bore ? holeDiameter(bore, "DRAWING") / 2 : 0;
          if (!(rb > 0)) return null;
          return <circle key={`m${h.id}`} cx={cx} cy={cy} r={(rb + h.chamfer) * k} fill="none" stroke={PREVIEW_STROKE} strokeWidth="1" />;
        }
        return null;
      })}
    </svg>
  );
}

function topHalfWidth(s: Step) {
  const d = stepSize(s, "DRAWING");
  if (s.shape === "SQUARE") return d / Math.SQRT2;
  return d / 2;
}

function TopView({ steps, holes, v }: PreviewProps) {
  const W = 640;
  const padX = 28;
  const padTop = 34;
  const padBottom = 14;
  const L = v.totalLength;
  const maxD = Math.max(0, ...steps.map((s) => 2 * topHalfWidth(s)));
  const k = Math.min((W - 2 * padX) / L, 220 / maxD);
  const H = padTop + maxD * k + padBottom;
  const ox = (W - L * k) / 2;
  const cy = padTop + (maxD * k) / 2;
  const X = (x: number) => ox + x * k;
  const Y = (y: number) => cy - y * k;
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((a, p) => a + (p.length || 0), 0));

  const top: [number, number][] = [];
  steps.forEach((s, i) => {
    const len = s.length || 0;
    const R = topHalfWidth(s);
    const roundish = isRoundish(s);
    const cl = roundish ? Math.min(s.chamferL || 0, R, len / 2) : 0;
    const cr = roundish ? Math.min(s.chamferR || 0, R, len / 2) : 0;
    const x0 = starts[i];
    top.push([x0, R - cl], [x0 + cl, R], [x0 + len - cr, R], [x0 + len, R - cr]);
  });
  const outline = [...top, ...top.slice().reverse().map(([x, y]) => [x, -y] as [number, number])]
    .map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[320px] w-full" role="img" aria-label="Üstten görünüş">
      <polygon points={outline} fill="rgb(14 165 233 / 0.06)" stroke={PREVIEW_STROKE} strokeWidth="1.4" strokeLinejoin="round" />
      {steps.slice(1).map((s, i) => {
        const r = Math.min(topHalfWidth(steps[i]), topHalfWidth(s));
        return <line key={`sb${s.id}`} x1={X(starts[i + 1])} y1={Y(r)} x2={X(starts[i + 1])} y2={Y(-r)} stroke={PREVIEW_STROKE} strokeWidth="0.8" />;
      })}
      {steps.map((s, i) => {
        const x0 = X(starts[i]);
        const x1 = X(starts[i] + (s.length || 0));
        if (hasFlats(s)) {
          const r = stepSize(s, "DRAWING") / 2;
          const c = Math.sqrt(r * r - (s.flat / 2) ** 2);
          return (
            <g key={`f${s.id}`} stroke={PREVIEW_STROKE} strokeWidth="0.9">
              <line x1={x0} y1={Y(c)} x2={x1} y2={Y(c)} />
              <line x1={x0} y1={Y(-c)} x2={x1} y2={Y(-c)} />
            </g>
          );
        }
        if (s.shape === "HEX" || s.shape === "SQUARE") {
          return <line key={`f${s.id}`} x1={x0} y1={cy} x2={x1} y2={cy} stroke={PREVIEW_STROKE} strokeWidth="0.9" />;
        }
        const t = stepThread(s);
        if (t) {
          const rm = (t.major - 1.0825 * t.pitch) / 2;
          return (
            <g key={`f${s.id}`} stroke={PREVIEW_STROKE} strokeWidth="0.8">
              <line x1={x0} y1={Y(rm)} x2={x1} y2={Y(rm)} />
              <line x1={x0} y1={Y(-rm)} x2={x1} y2={Y(-rm)} />
            </g>
          );
        }
        return null;
      })}
      {v.bore.map((b, i) => (
        <rect key={`b${i}`} x={X(b.x0)} y={Y(b.r)} width={(b.x1 - b.x0) * k} height={2 * b.r * k} fill="none" stroke={PREVIEW_STROKE} strokeWidth="0.9" strokeDasharray="5 3" />
      ))}
      {holes.map((h) => {
        if (h.kind !== "CONE" || !(h.diameter > 0) || !(h.depth > 0)) return null;
        const r = h.diameter / 2;
        const xe = h.end === "L" ? 0 : L;
        const xt = h.end === "L" ? Math.min(L, h.depth) : Math.max(0, L - h.depth);
        return <polyline key={`c${h.id}`} points={`${X(xe)},${Y(r)} ${X(xt)},${Y(0)} ${X(xe)},${Y(-r)}`} fill="none" stroke={PREVIEW_STROKE} strokeWidth="0.9" strokeDasharray="5 3" />;
      })}
      {holes.map((h) => {
        if (h.kind !== "CROSS" || !(h.position > 0) || h.position >= L) return null;
        const a = holeDiameter(h, "DRAWING") / 2;
        if (!(a > 0)) return null;
        return (
          <g key={`x${h.id}`}>
            <circle cx={X(h.position)} cy={cy} r={a * k} fill={PREVIEW_HOLE} stroke={PREVIEW_STROKE} strokeWidth="1.3" />
            <line x1={X(h.position) - a * k - 6} y1={cy} x2={X(h.position) + a * k + 6} y2={cy} stroke="#f59e0b" strokeWidth="0.8" strokeDasharray="5 2 1 2" />
            <line x1={X(h.position)} y1={cy - a * k - 6} x2={X(h.position)} y2={cy + a * k + 6} stroke="#f59e0b" strokeWidth="0.8" strokeDasharray="5 2 1 2" />
          </g>
        );
      })}
      <line x1={X(0) - 10} y1={cy} x2={X(L) + 10} y2={cy} stroke={PREVIEW_AXIS} strokeWidth="0.8" strokeDasharray="10 3 2 3" />
      <g stroke={PREVIEW_STROKE} strokeWidth="0.8">
        <line x1={X(0)} y1={12} x2={X(L)} y2={12} />
        <line x1={X(0)} y1={7} x2={X(0)} y2={17} />
        <line x1={X(L)} y1={7} x2={X(L)} y2={17} />
      </g>
      <text x={(X(0) + X(L)) / 2} y={26} textAnchor="middle" fontSize="11" fill="var(--color-text-primary)" className="tabular-nums">
        {fmt(L)} mm
      </text>
    </svg>
  );
}

function SideView({ steps, holes, v }: PreviewProps) {
  const W = 640;
  const padX = 28;
  const padTop = 34;
  const padBottom = 30;
  const maxDrawH = 220;
  const L = v.totalLength;
  const maxD = Math.max(0, ...steps.map((s) => 2 * envelopeRadius(s)));
  const k = Math.min((W - 2 * padX) / L, maxDrawH / maxD);
  const H = padTop + maxD * k + padBottom;
  const ox = (W - L * k) / 2;
  const cy = padTop + (maxD * k) / 2;
  const X = (x: number) => ox + x * k;
  const Y = (y: number) => cy - y * k;
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((a, p) => a + (p.length || 0), 0));

  const top: [number, number][] = [];
  steps.forEach((s, i) => {
    const len = s.length || 0;
    const R = drawRadius(s);
    const roundish = isRoundish(s);
    const cl = roundish ? Math.min(s.chamferL || 0, R, len / 2) : 0;
    const cr = roundish ? Math.min(s.chamferR || 0, R, len / 2) : 0;
    const x0 = starts[i];
    top.push([x0, R - cl], [x0 + cl, R], [x0 + len - cr, R], [x0 + len, R - cr]);
  });
  const outline = [...top, ...top.slice().reverse().map(([x, y]) => [x, -y] as [number, number])]
    .map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`)
    .join(" ");

  const hole = PREVIEW_HOLE;
  const stroke = PREVIEW_STROKE;
  const dimY = H - 12;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-[320px] w-full" role="img" aria-label="Parçanın kesit resmi">
        <defs>
          <pattern id="nw-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-text-muted)" strokeWidth="1" opacity="0.55" />
          </pattern>
        </defs>

        <polygon points={outline} fill="url(#nw-hatch)" stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />

        {steps.slice(1).map((s, i) => {
          const x = starts[i + 1];
          const r = Math.min(drawRadius(steps[i]), drawRadius(s));
          return <line key={`sb${s.id}`} x1={X(x)} y1={Y(r)} x2={X(x)} y2={Y(-r)} stroke={stroke} strokeWidth="0.6" opacity="0.6" />;
        })}

        {v.bore.map((b, i) => (
          <rect key={`b${i}`} x={X(b.x0)} y={Y(b.r)} width={(b.x1 - b.x0) * k} height={2 * b.r * k} fill={hole} stroke={stroke} strokeWidth="1" />
        ))}

        {holes.map((h) => {
          if (h.kind !== "AXIAL" || !h.thread) return null;
          const t = parseThread(h.thread);
          if (!t) return null;
          const [a, b] = axialRange(h, L);
          return (
            <ThreadMarks
              key={`it${h.id}`}
              x0={a}
              x1={b}
              rBase={(t.major - 1.0825 * t.pitch) / 2}
              rTip={t.major / 2}
              pitch={t.pitch}
              k={k}
              X={X}
              Y={Y}
              helix
            />
          );
        })}

        {holes.map((h) => {
          if (h.kind !== "AXIAL" || h.through || !h.drillTip || !(h.depth > 0)) return null;
          const r = holeDiameter(h, "DRAWING") / 2;
          if (!(r > 0)) return null;
          const ht = r / Math.tan((59 * Math.PI) / 180);
          const [a, b] = axialRange(h, L);
          const xe = h.end === "L" ? b : a;
          const xt = h.end === "L" ? Math.min(L, b + ht) : Math.max(0, a - ht);
          return (
            <polygon key={`t${h.id}`} points={`${X(xe)},${Y(r)} ${X(xt)},${Y(0)} ${X(xe)},${Y(-r)}`} fill={hole} stroke={stroke} strokeWidth="1" />
          );
        })}

        {holes.map((h) => {
          if (h.kind !== "CONE" || !(h.diameter > 0) || !(h.depth > 0)) return null;
          const r = h.diameter / 2;
          const xe = h.end === "L" ? 0 : L;
          const xt = h.end === "L" ? Math.min(L, h.depth) : Math.max(0, L - h.depth);
          return (
            <polygon key={`c${h.id}`} points={`${X(xe)},${Y(r)} ${X(xt)},${Y(0)} ${X(xe)},${Y(-r)}`} fill={hole} stroke={stroke} strokeWidth="1" />
          );
        })}

        {holes.map((h) => {
          if (h.kind !== "MOUTH" || !(h.chamfer > 0)) return null;
          const xe = h.end === "L" ? 0 : L;
          const dir = h.end === "L" ? 1 : -1;
          const rb = Math.max(0, ...v.bore.filter((b) => b.x0 <= xe + dir * 1e-6 && xe + dir * 1e-6 <= b.x1).map((b) => b.r));
          if (!(rb > 0)) return null;
          const c = h.chamfer;
          const xi = xe + dir * c;
          return (
            <g key={`m${h.id}`} fill={hole} stroke={stroke} strokeWidth="1">
              <polygon points={`${X(xe)},${Y(rb + c)} ${X(xi)},${Y(rb)} ${X(xe)},${Y(rb)}`} />
              <polygon points={`${X(xe)},${Y(-rb - c)} ${X(xi)},${Y(-rb)} ${X(xe)},${Y(-rb)}`} />
            </g>
          );
        })}

        {holes.map((h) => {
          if (h.kind !== "CROSS" || !(h.position > 0) || h.position >= L) return null;
          const a = holeDiameter(h, "DRAWING") / 2;
          if (!(a > 0)) return null;
          const R = drawRadius(stepAt(steps, h.position));
          const y1 = h.through ? -R : R - Math.min(h.depth || 0, 2 * R);
          return (
            <g key={`x${h.id}`}>
              <rect x={X(h.position - a)} y={Y(R)} width={2 * a * k} height={(R - y1) * k} fill={hole} stroke={stroke} strokeWidth="1" />
              <line x1={X(h.position)} y1={Y(R) - 6} x2={X(h.position)} y2={Y(y1) + 6} stroke="#f59e0b" strokeWidth="1" strokeDasharray="5 2 1 2" />
            </g>
          );
        })}

        {steps.map((s, i) => {
          const t = stepThread(s);
          if (!t) return null;
          const x0 = starts[i];
          return (
            <ThreadMarks
              key={`th${s.id}`}
              x0={x0}
              x1={x0 + (s.length || 0)}
              rBase={t.major / 2}
              rTip={(t.major - 1.0825 * t.pitch) / 2}
              pitch={t.pitch}
              k={k}
              X={X}
              Y={Y}
            />
          );
        })}

        {steps.map((s, i) => {
          if (!hasFlats(s) || !(s.length > 0)) return null;
          const x0 = starts[i];
          const x1 = x0 + s.length;
          const r = stepSize(s, "DRAWING") / 2;
          const f = s.flat / 2;
          const w = s.length * k;
          const labelY = Y(r) - 5;
          return (
            <g key={`fl${s.id}`}>
              <g fill="none" stroke={stroke} strokeWidth="0.9" strokeDasharray="4 3" opacity="0.85">
                <polyline points={`${X(x0)},${Y(f)} ${X(x0)},${Y(r)} ${X(x1)},${Y(r)} ${X(x1)},${Y(f)}`} />
                <polyline points={`${X(x0)},${Y(-f)} ${X(x0)},${Y(-r)} ${X(x1)},${Y(-r)} ${X(x1)},${Y(-f)}`} />
              </g>
              {w >= 44 && labelY > 34 && (
                <text x={X(x0) + w / 2} y={labelY} textAnchor="middle" fontSize="10" fill="var(--color-text-muted)" className="tabular-nums">
                  {w >= 96 ? `iki yanı düz · ${fmt(s.flat)}` : `düz ${fmt(s.flat)}`}
                </text>
              )}
            </g>
          );
        })}

        <line x1={X(0) - 10} y1={cy} x2={X(L) + 10} y2={cy} stroke="#0ea5e9" strokeWidth="0.8" strokeDasharray="10 3 2 3" />

        <g stroke={stroke} strokeWidth="0.8">
          <line x1={X(0)} y1={12} x2={X(L)} y2={12} />
          <line x1={X(0)} y1={7} x2={X(0)} y2={17} />
          <line x1={X(L)} y1={7} x2={X(L)} y2={17} />
        </g>
        <text x={(X(0) + X(L)) / 2} y={26} textAnchor="middle" fontSize="11" fill="var(--color-text-primary)" className="tabular-nums">
          {fmt(L)} mm
        </text>

        {steps.length > 1 &&
          steps.map((s, i) => {
            const w = (s.length || 0) * k;
            if (!(w > 0)) return null;
            const x0 = X(starts[i]);
            return (
              <g key={`d${s.id}`}>
                <line x1={x0} y1={dimY - 9} x2={x0} y2={dimY - 1} stroke={stroke} strokeWidth="0.6" />
                {i === steps.length - 1 && <line x1={x0 + w} y1={dimY - 9} x2={x0 + w} y2={dimY - 1} stroke={stroke} strokeWidth="0.6" />}
                {w >= 26 && (
                  <text x={x0 + w / 2} y={dimY + 8} textAnchor="middle" fontSize="10" fill="var(--color-text-muted)" className="tabular-nums">
                    {fmt(s.length)}
                  </text>
                )}
              </g>
            );
          })}
        {steps.length > 1 && <line x1={X(0)} y1={dimY - 5} x2={X(L)} y2={dimY - 5} stroke={stroke} strokeWidth="0.6" />}
      </svg>
    </div>
  );
}

export function NetWeightDrawing({ state }: { state: NetWeightCalcState }) {
  const steps = Array.isArray(state?.steps) ? state.steps : [];
  const holes = Array.isArray(state?.holes) ? state.holes : [];
  const v = computeVolume(steps, holes, state?.mode ?? "REAL");
  const maxD = Math.max(0, ...steps.map((s) => 2 * envelopeRadius(s)));
  if (!(v.totalLength > 0) || !(maxD > 0)) {
    return (
      <div className="flex h-[140px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--color-panel-border)] bg-[var(--color-inset)] px-4 text-center">
        <p className="text-sm font-medium text-[var(--color-text-secondary)]">Teklifte çizim tamamlanmamış</p>
        <p className="text-xs text-[var(--color-text-muted)]">Kademe çapı ya da boyu girilmemiş — resim çizilemedi.</p>
      </div>
    );
  }
  return <PartPreview steps={steps} holes={holes} v={v} />;
}
