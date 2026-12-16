"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { createFixture, updateFixture } from "./actions";
import { Plus, Edit2 } from "lucide-react";
import Modal from "@/components/Modal";
import ExcelImportButton from "./ExcelImportButton";
import { MAINTENANCE_PERIOD } from "@/lib/constants";
import { bakimPeriyoduEtiketi } from "@/lib/makine-demirbas";

type FixtureFormProps = {
  isOpen: boolean;
  onClose: () => void;
   
  fixture?: any;
  defaultCategory?: string;
};

const CATEGORIES = [
  { value: "BILISIM", label: "Bilişim" },
  { value: "YAZILIM", label: "Yazılım" },
  { value: "ARAC", label: "Araç" },
  { value: "OLCUM", label: "Ölçüm" },
  { value: "MOBILYA", label: "Mobilya" },
  { value: "MAKINE", label: "Üretim Makinesi (CNC vb.)" },
  { value: "KALITE_KONTROL", label: "Kalite Kontrol Cihazı" },
  { value: "DIGER", label: "Diğer" },
];

const STATUSES = [
  { value: "AKTIF", label: "Aktif" },
  { value: "ARIZALI", label: "Arızalı" },
  { value: "HURDA", label: "Hurda" },
  { value: "SATILDI", label: "Satıldı" },
];

export default function FixtureForm({ isOpen, onClose, fixture, defaultCategory }: FixtureFormProps) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      let res;
      if (fixture?.id) {
        res = await updateFixture(fixture.id, formData);
      } else {
        res = await createFixture(formData);
      }
      if (res.ok) {
        showToast(`Demirbaş başarıyla ${fixture?.id ? "güncellendi" : "kaydedildi"}.`, "success");
        onClose();
      } else {
        showToast(res.error ?? "Kaydedilirken bir hata oluştu.", "error");
      }
    });
  }

  const periyot = fixture?.maintenancePeriod ? bakimPeriyoduEtiketi(fixture.maintenancePeriod) : "";
  const periyotlar = MAINTENANCE_PERIOD.map((p) => p.label);

  const inputCls =
    "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-zinc-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:focus:border-zinc-500";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={fixture ? "Demirbaş Düzenle" : "Yeni Demirbaş & Varlık Ekle"}>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-left" noValidate>
        <div className="sm:col-span-2 border-b border-slate-100 pb-2 mb-2 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">Temel Bilgiler</h3>
        </div>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Varlık Kodu *
          <input name="code" defaultValue={fixture?.code} placeholder="Örn: IT-2026-0001" required className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Ekipman Adı *
          <input name="name" defaultValue={fixture?.name} placeholder="Örn: CNC Torna Tezgahı" required className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Kategori *
          <select name="category" defaultValue={fixture?.category ?? defaultCategory ?? ""} required className={inputCls}>
            <option value="">Seçiniz...</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Marka / Model
          <input name="brandModel" defaultValue={fixture?.brandModel} placeholder="Örn: Lenovo ThinkPad" className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Seri / Lisans No
          <input name="serialNo" defaultValue={fixture?.serialNo} placeholder="Opsiyonel" className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Üretim / Model Yılı
          <input name="manufactureYear" defaultValue={fixture?.manufactureYear} placeholder="Örn: 2024 veya 90-98" className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Miktar
          <div className="flex gap-2">
            <input name="quantity" type="number" step="0.01" defaultValue={fixture?.quantity ?? "1"} className={inputCls} />
            <input name="unit" placeholder="Birim (Adet)" defaultValue={fixture?.unit ?? "adet"} className={inputCls} />
          </div>
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Durum *
          <select name="status" defaultValue={fixture?.status ?? "AKTIF"} required className={inputCls}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>

        <div className="sm:col-span-2 border-b border-slate-100 pb-2 mt-4 mb-2 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">Lokasyon & Sorumluluk</h3>
        </div>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Lokasyon
          <input name="location" defaultValue={fixture?.location} placeholder="Örn: Üretim Holü 1" className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Sorumlu Personel
          <input name="responsible" defaultValue={fixture?.responsible} placeholder="Örn: Ahmet Yılmaz" className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Mülkiyet
          <select name="ownership" className={inputCls} defaultValue={fixture?.ownership ?? "Kendi"}>
            <option value="Kendi">Kendi</option>
            <option value="Kiralık">Kiralık</option>
            <option value="Müşteri">Müşteri</option>
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Çalışma Durumu
          <select name="workingStatus" className={inputCls} defaultValue={fixture?.workingStatus ?? "Aktif"}>
            <option value="Aktif">Aktif</option>
            <option value="Pasif">Pasif</option>
            <option value="Depoda">Depoda</option>
          </select>
        </label>

        <div className="sm:col-span-2 border-b border-slate-100 pb-2 mt-4 mb-2 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">Finans & Bakım</h3>
        </div>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Edinim Tarihi *
          <input type="date" name="purchaseDate" required className={inputCls} defaultValue={fixture?.purchaseDate ? new Date(fixture.purchaseDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Birim Maliyet (TRY) *
          <MoneyInput name="purchasePrice" defaultValue={fixture?.purchasePrice?.toString()} placeholder="0,00" required className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Amortisman Oranı (%)
          <input type="number" name="depreciationRate" defaultValue={fixture?.depreciationRate} placeholder="Örn: 20" step="0.01" className={inputCls} />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Bakım Periyodu
          <select name="maintenancePeriod" defaultValue={periyot} className={inputCls}>
            <option value="">Yok</option>
            {(periyot && !periyotlar.includes(periyot) ? [...periyotlar, periyot] : periyotlar).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>

        <div className="sm:col-span-2 mt-4 flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-sky-600 px-5 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60"
          >
            {pending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function FixtureControls({ yeniMakine = false }: { yeniMakine?: boolean }) {
  const [isOpen, setIsOpen] = useState(yeniMakine);
  const router = useRouter();
  const kapat = () => {
    setIsOpen(false);
    if (yeniMakine) router.replace("/modul/demirbas", { scroll: false });
  };

  return (
    <>
      <div className="flex gap-2">
        <button
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-zinc-100 hover:bg-sky-700 transition"
        >
          <Plus className="h-3.5 w-3.5" /> Yeni Ekle
        </button>
        <ExcelImportButton />
      </div>
      <FixtureForm isOpen={isOpen} onClose={kapat} defaultCategory={yeniMakine ? "MAKINE" : undefined} />
    </>
  );
}

export function EditFixtureButton({ fixture }: { fixture: any }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="rounded-md p-1.5 text-gray-400 hover:text-sky-500 transition-colors"
        title="Düzenle"
      >
        <Edit2 className="h-4 w-4" />
      </button>
      {isOpen && (
        <FixtureForm isOpen={isOpen} onClose={() => setIsOpen(false)} fixture={fixture} />
      )}
    </>
  );
}

export function FixtureTabs({
  listTab,
  calendarTab,
}: {
  listTab: React.ReactNode;
  calendarTab: React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<"list" | "calendar">("list");

  const tabBtn = (tab: "list" | "calendar", label: string) => {
    const active = activeTab === tab;
    return (
      <button
        onClick={() => setActiveTab(tab)}
        className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
          active
            ? "border-sky-500 text-sky-600 dark:border-sky-400 dark:text-sky-400"
            : "border-transparent text-slate-500 hover:text-slate-700 dark:text-neutral-400 dark:hover:text-neutral-200"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div>
      <div className="flex border-b border-slate-200 dark:border-neutral-800 mb-6">
        {tabBtn("list", "Varlık Listesi")}
        {tabBtn("calendar", "Envanter Sayım Takvimi")}
      </div>
      <div>{activeTab === "list" ? listTab : calendarTab}</div>
    </div>
  );
}

