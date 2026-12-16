"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  Trash2,
  Upload,
  FileText,
  ScrollText,
  IdCard,
  HeartPulse,
  CheckCircle2,
  Circle,
} from "lucide-react";
import {
  DOC_CATEGORIES,
  OZLUK_SECTIONS,
  normalizeLegacyDoc,
  isValidPersonelFileUrl,
  type DocSectionDef,
  type DocSlotDef,
} from "../document-constants";
import { deleteEmployeeDocument, upsertEmployeeDocument } from "../actions";
import { useConfirm } from "@/components/ConfirmProvider";
import { ERP_HEADING, ERP_MUTED } from "@/lib/ui-classes";

export type EmployeeDocDTO = {
  id: string;
  category: string;
  slot: string;
  label: string | null;
  fileName: string;
  fileUrl: string;
  uploadedBy: string | null;
  createdAt: string;
};

type Props = {
  employeeId: string;
  documents: EmployeeDocDTO[];
  legacyResumeUrl: string | null;
  canDelete: boolean;
};

const SECTION_ICON = {
  id: IdCard,
  contract: ScrollText,
  health: HeartPulse,
  other: FileText,
} as const;

const SECTION_ACCENT = {
  id: "text-sky-500",
  contract: "text-amber-500",
  health: "text-emerald-500",
  other: "text-violet-500",
} as const;

function DocRow({
  employeeId,
  sectionId,
  slotDef,
  doc,
  canDelete,
}: {
  employeeId: string;
  sectionId: string;
  slotDef: DocSlotDef;
  doc: EmployeeDocDTO | null;
  canDelete: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState(doc?.label ?? slotDef.label);

  const hasFile = Boolean(doc && isValidPersonelFileUrl(doc.fileUrl));
  const showDelete = canDelete && hasFile && doc && !doc.id.startsWith("legacy-");

  function upload(file: File) {
    setError(null);
    const fd = new FormData();
    fd.set("employeeId", employeeId);
    fd.set("category", sectionId);
    fd.set("slot", slotDef.slot);
    fd.set("file", file);
    if (slotDef.customLabel) fd.set("label", label.trim() || slotDef.label);
    startTransition(async () => {
      const res = await upsertEmployeeDocument(fd);
      if (res?.ok) router.refresh();
      else setError(res?.error ?? "Yükleme başarısız.");
    });
  }

  async function onRemove() {
    if (!showDelete || !doc) return;
    if (!(await confirm({ title: "Belge silinsin mi?", message: `“${doc.label || doc.fileName}” personel dosyasından kalkar.`, confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteEmployeeDocument(doc.id);
      if (res?.ok) router.refresh();
      else setError(res?.error ?? "Silinemedi.");
    });
  }

  return (
    <li className="border-b border-slate-100 last:border-0 dark:border-white/[0.06]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 py-2">
        <div className="flex w-[11.5rem] shrink-0 items-start gap-1.5 sm:w-48">
          {hasFile ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
          ) : (
            <Circle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${slotDef.recommended ? "text-amber-400" : "text-slate-300 dark:text-slate-600"}`} />
          )}
          <div className="min-w-0">
            {slotDef.customLabel ? (
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={slotDef.label}
                className="erp-field w-full rounded-md px-1.5 py-0.5 text-xs outline-none"
                disabled={pending}
              />
            ) : (
              <p className={`truncate text-xs font-medium ${ERP_HEADING}`}>
                {slotDef.label}
                {slotDef.recommended && !hasFile && (
                  <span className="ml-1 text-[10px] font-normal text-amber-600 dark:text-amber-400">*</span>
                )}
              </p>
            )}
            {slotDef.hint && !slotDef.customLabel && (
              <p className={`truncate text-[10px] ${ERP_MUTED}`}>{slotDef.hint}</p>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {hasFile && doc ? (
            <a
              href={doc.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1 truncate text-xs text-sky-600 hover:underline dark:text-sky-400"
              title={doc.fileName}
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="truncate">{doc.fileName}</span>
            </a>
          ) : (
            <span className={`text-xs ${ERP_MUTED}`}>—</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={pending}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            <Upload className="h-3 w-3" />
            {hasFile ? "Değiştir" : "Yükle"}
          </button>
          {showDelete && (
            <button
              type="button"
              disabled={pending}
              onClick={onRemove}
              className="inline-flex items-center rounded-md p-1 text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-500/10"
              title="Sil"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
        </div>
      </div>
      {(error || pending) && (
        <p className={`pb-1.5 pl-5 text-[11px] ${error ? "text-rose-600 dark:text-rose-400" : ERP_MUTED}`}>
          {error ?? "İşleniyor…"}
        </p>
      )}
    </li>
  );
}

function SectionCard({
  employeeId,
  section,
  byKey,
  canDelete,
}: {
  employeeId: string;
  section: DocSectionDef;
  byKey: Map<string, EmployeeDocDTO>;
  canDelete: boolean;
}) {
  const Icon = SECTION_ICON[section.icon];
  const filled = section.slots.filter((s) => byKey.has(`${section.id}:${s.slot}`)).length;
  const recommended = section.slots.filter((s) => s.recommended).length;
  const recommendedDone = section.slots.filter(
    (s) => s.recommended && byKey.has(`${section.id}:${s.slot}`),
  ).length;
  const [showAll, setShowAll] = useState(false);
  const visible = showAll
    ? section.slots
    : section.slots.filter((s) => s.recommended || byKey.has(`${section.id}:${s.slot}`));
  const hiddenCount = section.slots.length - visible.length;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white/70 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-white/[0.06]">
        <Icon className={`h-4 w-4 ${SECTION_ACCENT[section.icon]}`} />
        <h3 className={`text-sm font-semibold ${ERP_HEADING}`}>{section.title}</h3>
        <span className={`ml-auto text-[11px] tabular-nums ${ERP_MUTED}`}>
          {filled}/{section.slots.length}
          {recommended > 0 && (
            <span className="ml-1.5 text-amber-600 dark:text-amber-400">
              · önerilen {recommendedDone}/{recommended}
            </span>
          )}
        </span>
      </div>
      <ul className="px-3">
        {visible.map((slotDef) => (
          <DocRow
            key={slotDef.slot}
            employeeId={employeeId}
            sectionId={section.id}
            slotDef={slotDef}
            doc={byKey.get(`${section.id}:${slotDef.slot}`) ?? null}
            canDelete={canDelete}
          />
        ))}
      </ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className={`w-full border-t border-slate-100 px-3 py-2 text-left text-xs font-medium transition-colors hover:text-slate-900 dark:border-white/[0.06] dark:hover:text-zinc-100 ${ERP_MUTED}`}
          data-mutate="true"
        >
          + {hiddenCount} isteğe bağlı belge ekle
        </button>
      )}
    </div>
  );
}

export default function EmployeeDocumentsPanel({
  employeeId,
  documents,
  legacyResumeUrl,
  canDelete,
}: Props) {
  const byKey = useMemo(() => {
    const map = new Map<string, EmployeeDocDTO>();

    for (const raw of documents) {
      const n = normalizeLegacyDoc(raw);
      const key = `${n.category}:${n.slot}`;
      const exact = raw.category === n.category && raw.slot === n.slot;
      const existing = map.get(key);
      if (!existing || exact) {
        map.set(key, { ...raw, category: n.category, slot: n.slot, label: n.label ?? raw.label });
      }
    }

    const hasCv = map.has(`${DOC_CATEGORIES.OTHER}:CV`);
    if (!hasCv && isValidPersonelFileUrl(legacyResumeUrl)) {
      map.set(`${DOC_CATEGORIES.OTHER}:CV`, {
        id: "legacy-resume",
        category: DOC_CATEGORIES.OTHER,
        slot: "CV",
        label: "Özgeçmiş (CV)",
        fileName: legacyResumeUrl!.split("/").pop() || "ozgecmis",
        fileUrl: legacyResumeUrl!,
        uploadedBy: null,
        createdAt: new Date(0).toISOString(),
      });
    }

    return map;
  }, [documents, legacyResumeUrl]);

  const totalSlots = OZLUK_SECTIONS.reduce((n, s) => n + s.slots.length, 0);
  const filled = byKey.size;
  const recommendedTotal = OZLUK_SECTIONS.reduce(
    (n, s) => n + s.slots.filter((x) => x.recommended).length,
    0,
  );
  const recommendedFilled = OZLUK_SECTIONS.reduce(
    (n, s) => n + s.slots.filter((x) => x.recommended && byKey.has(`${s.id}:${x.slot}`)).length,
    0,
  );

  return (
    <section className="mb-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className={`text-sm font-semibold tracking-tight ${ERP_HEADING}`}>Özlük Dosyası</h2>
          <p className={`mt-0.5 text-[11px] ${ERP_MUTED}`}>
            Kimlik, sözleşme, sağlık ve diğer belgeler · * önerilen
            {!canDelete ? " · silme: yalnızca ADMIN" : ""}
          </p>
        </div>
        <p className={`text-[11px] tabular-nums ${ERP_MUTED}`}>
          {filled}/{totalSlots} yüklü · önerilen {recommendedFilled}/{recommendedTotal}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {OZLUK_SECTIONS.map((section) => (
          <SectionCard
            key={section.id}
            employeeId={employeeId}
            section={section}
            byKey={byKey}
            canDelete={canDelete}
          />
        ))}
      </div>
    </section>
  );
}
