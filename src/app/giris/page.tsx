"use client";

import { useState, useActionState, useEffect, useRef, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  LogIn,
  Eye,
  EyeOff,
  AlertCircle,
  Factory,
  Users,
  Cog,
  Landmark,
  Boxes,
} from "lucide-react";
import { login, type LoginState } from "./actions";
import ThemeToggle from "@/components/ThemeToggle";
import { useCompanyName } from "@/components/BrandProvider";
import { ERP_FIELD } from "@/lib/ui-classes";

const ERROR_BORDER_STYLE = { borderColor: "#fb7185" } as const;

type RequiredField = "firstName" | "lastName" | "password";
const FIELD_MESSAGE: Record<RequiredField, string> = {
  firstName: "Adınızı girin.",
  lastName: "Soyadınızı girin.",
  password: "Şifrenizi girin.",
};

const initialState: LoginState = {};

const ALANLAR = [
  {
    icon: Users,
    label: "Satış & CRM",
    caption: "Müşteri, teklif, sipariş ve fiyatlandırma",
  },
  {
    icon: Cog,
    label: "Üretim & Kalite",
    caption: "Reçete, iş emri, rota, muayene ve sevkiyat",
  },
  {
    icon: Landmark,
    label: "Finans & Muhasebe",
    caption: "Fatura, cari, çek-senet, mizan ve raporlama",
  },
  {
    icon: Boxes,
    label: "Kaynak Yönetimi",
    caption: "Stok, satın alma, personel, bordro ve bakım",
  },
] as const;

function LoginBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="login-side-grid absolute inset-0" />

      <div className="absolute -left-40 top-1/4 h-[32rem] w-[32rem] rounded-full bg-blue-500/[0.10] blur-[120px] dark:bg-blue-600/20" />
      <div className="absolute -bottom-48 left-1/3 h-[26rem] w-[26rem] rounded-full bg-sky-400/[0.08] blur-[120px] dark:bg-sky-500/10" />

      <div className="absolute -right-[24rem] -top-[22rem] h-[50rem] w-[50rem] opacity-50 dark:opacity-60">
        <div className="login-sweep" />
        <div className="login-ring" />
        <div className="login-ring login-ring--d1" />
        <div className="login-ring login-ring--d2" />
        <div className="absolute inset-[22%] rounded-full border border-sky-400/20" />
      </div>
    </div>
  );
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  const companyName = useCompanyName();
  return (
    <div className={compact ? "flex flex-col items-center" : "flex items-center gap-4"}>
      <div className="flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-white/20 dark:shadow-blue-950/60">
        <Factory className="h-7 w-7" strokeWidth={2} />
      </div>
      <div className={compact ? "mt-4 flex flex-col items-center leading-none" : "flex flex-col leading-none"}>
        {companyName ? (
          <>
            <span
              data-no-translate
              className={`text-[1.4rem] font-black leading-tight tracking-tight text-slate-900 dark:text-white ${compact ? "text-center" : ""}`}
            >
              {companyName}
            </span>
            <span className="mt-2 text-[11px] font-bold uppercase tracking-[0.28em] text-sky-600 dark:text-sky-400">
              İş Yönetim Sistemi
            </span>
          </>
        ) : (
          <span className="text-[1.4rem] font-black tracking-tight text-slate-900 dark:text-white">
            İş Yönetim Sistemi
          </span>
        )}
      </div>
    </div>
  );
}

function FieldWarning({ message }: { message: string }) {
  return (
    <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
      <AlertCircle className="h-3 w-3 shrink-0" />
      {message}
    </p>
  );
}

export default function GirisPage() {
  const searchParams = useSearchParams();
  const companyName = useCompanyName();
  const next = searchParams.get("next") ?? "";
  const [state, formAction, pending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<RequiredField, boolean>>>({});
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.success && state.nextUrl) {
      window.location.href = state.nextUrl;
    }
  }, [state.success, state.nextUrl]);

  useEffect(() => {
    if (state.error) passwordRef.current?.focus();
  }, [state]);

  function clearFieldError(name: RequiredField) {
    setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: false } : prev));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    const errors: Partial<Record<RequiredField, boolean>> = {};
    (Object.keys(FIELD_MESSAGE) as RequiredField[]).forEach((name) => {
      if (!String(data.get(name) ?? "").trim()) errors[name] = true;
    });
    if (Object.keys(errors).length > 0) {
      e.preventDefault();
      setFieldErrors(errors);
    }
  }

  return (
    <div className="relative min-h-screen bg-[var(--color-app)]">
      <LoginBackdrop />

      <div className="absolute right-6 top-6 z-10">
        <ThemeToggle />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col items-center justify-center gap-12 px-6 py-12 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:px-12 xl:px-16">
        <div className="login-rise w-full max-w-2xl lg:flex-1">
          <div className="hidden lg:block">
            <BrandLockup />
          </div>

          <div className="flex justify-center lg:hidden">
            <BrandLockup compact />
          </div>

          <h1 className="mt-10 hidden text-[2.5rem] font-black leading-[1.1] tracking-tight text-slate-900 dark:text-white lg:block xl:text-[3rem]">
            Atölyeden muhasebeye,
            <br />
            <span className="bg-gradient-to-r from-sky-500 via-sky-400 to-blue-600 bg-clip-text text-transparent dark:from-sky-300 dark:via-sky-400 dark:to-blue-500">
              tüm şirket tek sistemde.
            </span>
          </h1>
          <p className="mt-6 hidden max-w-lg text-[1.05rem] leading-relaxed text-slate-600 dark:text-slate-400 lg:block">
            Satıştan üretime, finanstan insan kaynaklarına kadar 30&apos;u aşkın modül —
            hepsi tek panelde, birbirine bağlı.
          </p>

          <ol className="mt-12 hidden space-y-1 lg:block">
            {ALANLAR.map(({ icon: Icon, label, caption }, i) => (
              <li key={label} className="flex gap-5">
                <div className="flex flex-col items-center">
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/15 to-sky-500/[0.02] text-sky-600 ring-1 ring-inset ring-sky-500/25 dark:from-sky-500/25 dark:via-sky-500/10 dark:to-transparent dark:text-sky-300 dark:ring-sky-400/25">
                    <Icon className="h-[1.4rem] w-[1.4rem]" strokeWidth={2} />
                  </div>
                  {i < ALANLAR.length - 1 && (
                    <div className="my-1.5 w-px flex-1 bg-gradient-to-b from-sky-500/35 to-sky-500/5 dark:from-sky-400/30 dark:to-sky-400/5" />
                  )}
                </div>

                <div className={i < ALANLAR.length - 1 ? "pb-7 pt-1.5" : "pt-1.5"}>
                  <h2 className="text-[1.05rem] font-semibold tracking-tight text-slate-900 dark:text-white">
                    {label}
                  </h2>
                  <p className="mt-1 text-[0.9rem] leading-snug text-slate-600 dark:text-slate-400">
                    {caption}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="login-rise-delay-1 w-full max-w-[23rem] lg:shrink-0">
          <div
            className="overflow-hidden rounded-2xl border border-[var(--color-panel-border)] bg-[var(--color-panel)]"
            style={{ boxShadow: "var(--shadow-elevated)" }}
          >
            <div aria-hidden className="h-1 bg-gradient-to-r from-sky-400 via-blue-500 to-blue-600" />

            <div className="p-8">
              <div className="mb-7">
                <h2 className="text-[1.35rem] font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
                  Tekrar hoş geldiniz
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-[var(--color-text-muted)]">
                  Devam etmek için giriş yapın
                </p>
              </div>

              <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-4">
                {next ? <input type="hidden" name="next" value={next} /> : null}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-medium text-neutral-600 dark:text-neutral-400">
                    Ad
                    <input
                      name="firstName"
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Adınız"
                      onInput={() => clearFieldError("firstName")}
                      style={fieldErrors.firstName ? ERROR_BORDER_STYLE : undefined}
                      className={`mt-1 ${ERP_FIELD} py-2.5`}
                    />
                    {fieldErrors.firstName && <FieldWarning message={FIELD_MESSAGE.firstName} />}
                  </label>
                  <label className="block text-sm font-medium text-neutral-600 dark:text-neutral-400">
                    Soyad
                    <input
                      name="lastName"
                      type="text"
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Soyadınız"
                      onInput={() => clearFieldError("lastName")}
                      style={fieldErrors.lastName ? ERROR_BORDER_STYLE : undefined}
                      className={`mt-1 ${ERP_FIELD} py-2.5`}
                    />
                    {fieldErrors.lastName && <FieldWarning message={FIELD_MESSAGE.lastName} />}
                  </label>
                </div>
                <label className="block text-sm font-medium text-neutral-600 dark:text-neutral-400">
                  Şifre
                  <div className="relative mt-1">
                    <input
                      ref={passwordRef}
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Şifreniz"
                      onInput={() => clearFieldError("password")}
                      style={fieldErrors.password ? ERROR_BORDER_STYLE : undefined}
                      className={`${ERP_FIELD} py-2.5 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-neutral-400 transition hover:text-neutral-600 dark:hover:text-neutral-300"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && <FieldWarning message={FIELD_MESSAGE.password} />}
                </label>

                {state.error && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{state.error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={pending}
                  className="erp-btn-primary flex w-full items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  {pending ? "Giriş yapılıyor..." : "Giriş Yap"}
                </button>
              </form>
            </div>
          </div>

          <p className="login-rise-delay-2 mt-6 text-center text-xs text-slate-500 dark:text-[var(--color-text-muted)]">
            {companyName && <span data-no-translate>{companyName} </span>}&copy; {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </div>
  );
}
