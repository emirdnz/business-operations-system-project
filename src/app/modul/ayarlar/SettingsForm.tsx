"use client";

import { useState, useTransition } from "react";
import { Save, Building, User, Phone, Mail, FileText, MapPin, Hash, Image as ImageIcon } from "lucide-react";
import { saveCompanySettings } from "./actions";
import { useToast } from "@/components/ToastProvider";
import { LOGO_SCALES, normalizeLogoScale } from "@/lib/logo-fit";

interface CompanySettingsData {
  companyName: string;
  contactName?: string | null;
  phone?: string | null;
  landline?: string | null;
  extension?: string | null;
  email?: string | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  address?: string | null;
  mersisNo?: string | null;
  logo?: string | null;
  logoScale?: number | null;
}

const formatPhone = (val: string) => {
  const digits = val.replace(/\D/g, "");
  let res = "";
  if (digits.length > 0) res += digits.substring(0, 4);
  if (digits.length > 4) res += " " + digits.substring(4, 7);
  if (digits.length > 7) res += " " + digits.substring(7, 9);
  if (digits.length > 9) res += " " + digits.substring(9, 11);
  return res;
};

interface SettingsFormProps {
  initialSettings: CompanySettingsData | null;
}

export default function SettingsForm({ initialSettings }: SettingsFormProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [companyName, setCompanyName] = useState(initialSettings?.companyName || "");
  const [contactName, setContactName] = useState(initialSettings?.contactName || "");
  const [phone, setPhone] = useState(initialSettings?.phone || "");
  const [landline, setLandline] = useState(initialSettings?.landline || "");
  const [extension, setExtension] = useState(initialSettings?.extension || "");
  const [email, setEmail] = useState(initialSettings?.email || "");
  const [taxOffice, setTaxOffice] = useState(initialSettings?.taxOffice || "");
  const [taxNumber, setTaxNumber] = useState(initialSettings?.taxNumber || "");
  const [address, setAddress] = useState(initialSettings?.address || "");
  const [mersisNo, setMersisNo] = useState(initialSettings?.mersisNo || "");

  const [logoPreview, setLogoPreview] = useState<string | null>(initialSettings?.logo || null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoScale, setLogoScale] = useState<number>(normalizeLogoScale(initialSettings?.logoScale));

  const [validationError, setValidationError] = useState("");

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showToast("Logo boyutu 2MB'tan küçük olmalıdır.", "error");
        return;
      }
      setLogoFile(file);
      setRemoveLogo(false);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setValidationError("");

    if (!companyName.trim()) {
      setValidationError("Firma Ünvanı zorunludur.");
      showToast("Firma Ünvanı zorunludur.", "error");
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setValidationError("Geçerli bir e-posta adresi giriniz.");
      showToast("Geçerli bir e-posta adresi giriniz.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("companyName", companyName);
    formData.append("contactName", contactName);
    formData.append("phone", phone);
    formData.append("landline", landline);
    formData.append("extension", extension);
    formData.append("email", email);
    formData.append("taxOffice", taxOffice);
    formData.append("taxNumber", taxNumber);
    formData.append("address", address);
    formData.append("mersisNo", mersisNo);
    formData.append("logoScale", String(logoScale));

    if (logoFile) {
      formData.append("logo", logoFile);
    }
    if (removeLogo) {
      formData.append("removeLogo", "true");
    }

    startTransition(async () => {
      const res = await saveCompanySettings(formData);
      if (res.ok) {
        setLogoFile(null);
        setRemoveLogo(false);
        showToast("Firma ayarları başarıyla kaydedildi.", "success");
      } else {
        setValidationError(res.error || "Ayarlar kaydedilirken hata oluştu.");
        showToast(res.error || "Ayarlar kaydedilirken hata oluştu.", "error");
      }
    });
  };

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-3 text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:focus:border-zinc-500";
  const textareaCls =
    "w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-3 text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:focus:border-zinc-500 min-h-[100px] resize-y";
  const labelCls = "block text-xs font-semibold text-slate-500 uppercase tracking-wider dark:text-slate-400 mb-1.5";
  const iconCls = "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400 dark:text-slate-500";

  return (
    <div className="erp-card rounded-2xl p-6">
      <div className="mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">Firma Profil Bilgileri</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Dışa aktarma (PDF/Excel) işlemlerinde ve antetlerde kullanılacak resmi firma detayları.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {validationError && (
          <div className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-600 dark:bg-red-500/10 dark:text-red-400">
            {validationError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="flex flex-col text-left md:col-span-2 pb-6 border-b border-slate-100 dark:border-slate-800">
            <span className={labelCls}>Şirket Logosu</span>
            <div className="mt-2 flex flex-col sm:flex-row items-center gap-6">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden shadow-inner">
                {logoPreview ? (
                   
                  <img src={logoPreview} alt="Logo Önizleme" className="h-full w-full object-contain p-2" />
                ) : (
                  <Building className="h-10 w-10 text-slate-300 dark:text-slate-600" />
                )}
              </div>
              
              <div className="flex flex-col gap-2 w-full sm:w-auto">
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-slate-300 dark:hover:bg-slate-700 shadow-sm">
                    <ImageIcon className="h-4 w-4" />
                    Görsel Seç
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      className="hidden"
                      onChange={handleLogoChange}
                    />
                  </label>
                  
                  {logoPreview && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 shadow-sm"
                    >
                      Kaldır
                    </button>
                  )}
                </div>
                <div className="mt-2.5 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-start gap-1.5">
                    <span className="mt-1 block h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500"></span>
                    <p><strong>Önerilen:</strong> Şeffaf PNG, 400x150 piksel (Genişlik x Yükseklik)</p>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="mt-1 block h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"></span>
                    <p><strong>Max Büyüklük:</strong> 2MB</p>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="mt-1 block h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"></span>
                    <p><strong>Kabul edilen formatlar:</strong> PNG, JPG, WEBP</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex flex-col gap-2">
                <span className={labelCls}>Çıktılarda Logo Boyutu</span>
                <div
                  role="group"
                  aria-label="Çıktılarda logo boyutu"
                  className="flex w-fit rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-0.5"
                >
                  {LOGO_SCALES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      aria-pressed={logoScale === s.value}
                      onClick={() => setLogoScale(s.value)}
                      className={`h-8 rounded-md px-4 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 ${
                        logoScale === s.value
                          ? "bg-sky-500/10 font-medium text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
                          : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  PDF, Excel ve yazdırma çıktılarının hepsinde geçerli. Logo oranı her zaman korunur.
                </p>
              </div>

              {logoPreview && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Önizleme — çıktı başlığı</span>
                  <div className="flex h-[72px] w-[260px] items-stretch overflow-hidden rounded-md border border-slate-300 bg-white shadow-sm">
                    <div className="flex w-[150px] shrink-0 items-center justify-center border-r border-slate-300 p-2">
                      <img
                        src={logoPreview}
                        alt="Logo boyutu önizleme"
                        className="object-contain"
                        style={{ maxWidth: `${logoScale}%`, maxHeight: `${logoScale}%` }}
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-center gap-1.5 px-2.5" aria-hidden="true">
                      <span className="h-1.5 w-4/5 rounded-full bg-slate-300" />
                      <span className="h-1 w-full rounded-full bg-slate-200" />
                      <span className="h-1 w-3/5 rounded-full bg-slate-200" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="companyName" className={labelCls}>
              Firma Ünvanı *
            </label>
            <div className="relative">
              <Building className={iconCls} />
              <input
                id="companyName"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Örn. ABC Makina Sanayi ve Ticaret Ltd. Şti."
                className={inputCls}
                maxLength={100}
                required
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="contactName" className={labelCls}>
              Yetkili Kişi
            </label>
            <div className="relative">
              <User className={iconCls} />
              <input
                id="contactName"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Örn. Ali Yılmaz"
                className={inputCls}
                maxLength={50}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="phone" className={labelCls}>
              Cep Telefonu
            </label>
            <div className="relative">
              <Phone className={iconCls} />
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="Örn. 0532 123 45 67"
                className={inputCls}
                maxLength={20}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="landline" className={labelCls}>
              Sabit Hat
            </label>
            <div className="relative">
              <Phone className={iconCls} />
              <input
                id="landline"
                type="tel"
                value={landline}
                onChange={(e) => setLandline(formatPhone(e.target.value))}
                placeholder="Örn. 0212 345 67 89"
                className={inputCls}
                maxLength={20}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="extension" className={labelCls}>
              Dahili Hat
            </label>
            <div className="relative">
              <Phone className={iconCls} />
              <input
                id="extension"
                type="text"
                value={extension}
                onChange={(e) => setExtension(e.target.value.replace(/\D/g, '').slice(0, 5))}
                placeholder="Örn. 123"
                className={inputCls}
                maxLength={5}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="email" className={labelCls}>
              E-Posta Adresi
            </label>
            <div className="relative">
              <Mail className={iconCls} />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Örn. info@firmaniz.com"
                className={inputCls}
                maxLength={100}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="taxOffice" className={labelCls}>
              Vergi Dairesi
            </label>
            <div className="relative">
              <FileText className={iconCls} />
              <input
                id="taxOffice"
                type="text"
                value={taxOffice}
                onChange={(e) => setTaxOffice(e.target.value)}
                placeholder="Örn. Merkez V.D."
                className={inputCls}
                maxLength={50}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="taxNumber" className={labelCls}>
              Vergi Numarası
            </label>
            <div className="relative">
              <Hash className={iconCls} />
              <input
                id="taxNumber"
                type="text"
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
                placeholder="Örn. 1234567890"
                className={inputCls}
                maxLength={11}
              />
            </div>
          </div>

          <div className="flex flex-col text-left">
            <label htmlFor="mersisNo" className={labelCls}>
              Mersis No / Ticaret Sicil No
            </label>
            <div className="relative">
              <Hash className={iconCls} />
              <input
                id="mersisNo"
                type="text"
                value={mersisNo}
                onChange={(e) => setMersisNo(e.target.value.replace(/\D/g, '').slice(0, 16))}
                placeholder="Örn. 0123456789012345"
                className={inputCls}
                maxLength={16}
              />
            </div>
          </div>

          <div className="flex flex-col text-left md:col-span-2">
            <label htmlFor="address" className={labelCls}>
              Açık Adres
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-4 h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
              <textarea
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Örn. Organize Sanayi Bölgesi, 1. Cadde No: 1"
                className={textareaCls}
                maxLength={250}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-zinc-100 shadow-sm transition hover:bg-sky-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-50"
          >
            <Save className="h-4.5 w-4.5" />
            {isPending ? "Kaydediliyor..." : "Ayarları Kaydet"}
          </button>
        </div>
      </form>
    </div>
  );
}
