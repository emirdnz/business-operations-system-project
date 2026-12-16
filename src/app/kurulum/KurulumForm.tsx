"use client";

import { useActionState } from "react";
import { AlertCircle, Building2, ShieldCheck } from "lucide-react";
import PasswordInput from "@/components/PasswordInput";
import { kurulumuTamamla, type KurulumState } from "./actions";
import { ERP_BTN_PRIMARY, ERP_CARD_PAD_LG, ERP_FIELD, ERP_HEADING, ERP_MUTED } from "@/lib/ui-classes";

const initial: KurulumState = {};

function Alan({
  ad,
  etiket,
  tip = "text",
  zorunlu = false,
  ipucu,
  otomatik,
}: {
  ad: string;
  etiket: string;
  tip?: string;
  zorunlu?: boolean;
  ipucu?: string;
  otomatik?: string;
}) {
  return (
    <label className={`block text-sm font-medium ${ERP_HEADING}`}>
      {etiket}
      {zorunlu && <span className="text-rose-500"> *</span>}
      {tip === "password" ? (
        <PasswordInput name={ad} required={zorunlu} autoComplete={otomatik} className={ERP_FIELD} />
      ) : (
        <input name={ad} type={tip} required={zorunlu} autoComplete={otomatik} className={`mt-1 ${ERP_FIELD}`} />
      )}
      {ipucu && <span className={`mt-1 block text-xs font-normal ${ERP_MUTED}`}>{ipucu}</span>}
    </label>
  );
}

export default function KurulumForm() {
  const [state, action, pending] = useActionState(kurulumuTamamla, initial);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>İlk Kurulum</h1>
      <p className={`mb-6 text-sm ${ERP_MUTED}`}>
        Sistem yeni kurulmuş. Firmanızı ve ilk yöneticiyi girin; diğer kullanıcıları sonra Yetkiler ekranından açarsınız.
      </p>

      <form action={action} className="space-y-6">
        <section className={ERP_CARD_PAD_LG}>
          <h2 className={`mb-4 flex items-center gap-2 font-semibold ${ERP_HEADING}`}>
            <Building2 className="h-5 w-5 text-sky-600" /> Firma
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Alan ad="companyName" etiket="Firma adı (belgelerde görünür)" zorunlu otomatik="organization" />
            </div>
            <Alan ad="taxOffice" etiket="Vergi dairesi" />
            <Alan ad="taxNumber" etiket="Vergi no / TCKN" />
            <Alan ad="phone" etiket="Telefon" tip="tel" otomatik="tel" />
            <Alan ad="companyEmail" etiket="Firma e-postası" tip="email" />
            <div className="md:col-span-2">
              <Alan ad="address" etiket="Adres" otomatik="street-address" ipucu="Logo, banka hesapları ve diğer bilgiler sonra Ayarlar'dan girilir." />
            </div>
          </div>
        </section>

        <section className={ERP_CARD_PAD_LG}>
          <h2 className={`mb-4 flex items-center gap-2 font-semibold ${ERP_HEADING}`}>
            <ShieldCheck className="h-5 w-5 text-emerald-600" /> İlk yönetici
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Alan ad="firstName" etiket="Ad" zorunlu otomatik="given-name" ipucu="Girişte ad ve soyad yazılır." />
            <Alan ad="lastName" etiket="Soyad" zorunlu otomatik="family-name" />
            <div className="md:col-span-2">
              <Alan ad="email" etiket="E-posta" tip="email" zorunlu otomatik="email" />
            </div>
            <Alan ad="password" etiket="Şifre" tip="password" zorunlu otomatik="new-password" ipucu="En az 8 karakter. Şifre kimseye gösterilmez, yalnız özeti saklanır." />
            <Alan ad="password2" etiket="Şifre (tekrar)" tip="password" zorunlu otomatik="new-password" />
          </div>
        </section>

        {state.error && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {state.error}
          </p>
        )}

        <button type="submit" disabled={pending} className={`${ERP_BTN_PRIMARY} w-full justify-center py-3`}>
          {pending ? "Kuruluyor…" : "Kurulumu Tamamla ve Gir"}
        </button>
      </form>
    </main>
  );
}
