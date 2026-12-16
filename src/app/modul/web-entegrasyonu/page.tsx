import { Globe, FileText, ArrowRightLeft } from "lucide-react";

export const metadata = {
  title: "Web Entegrasyonu",
};

const FEATURES = [
  { icon: Globe, label: "Web Portal" },
  { icon: ArrowRightLeft, label: "Otomatik Aktarım" },
  { icon: FileText, label: "Aday Siparişler" },
] as const;

export default function WebEntegrasyonuPage() {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-16">
      <div className="relative w-full max-w-2xl text-center">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl">
          <div className="iot-glow absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-3xl dark:bg-blue-400/10" />
          <div className="iot-glow-delay absolute right-1/4 top-1/2 h-48 w-48 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-400/10" />
        </div>

        <div className="iot-radar mx-auto mb-10" aria-hidden>
          <div className="iot-radar-ring" />
          <div className="iot-radar-ring iot-radar-ring--delay-1" />
          <div className="iot-radar-ring iot-radar-ring--delay-2" />
          <div className="iot-radar-sweep" />
          <div className="iot-radar-core">
            <Globe className="h-8 w-8 text-blue-600 dark:text-blue-400" strokeWidth={2.25} />
          </div>
        </div>

        <div className="erp-card mx-auto max-w-xl rounded-2xl px-8 py-10">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-blue-700 dark:border-blue-400/25 dark:bg-blue-400/10 dark:text-blue-300">
            <span className="iot-pulse-dot h-2 w-2 rounded-full bg-blue-500 dark:bg-blue-400" />
            Yapım Aşamasında
          </span>

          <h1 className="mb-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)] md:text-3xl">
            Web ↔ ERP Entegrasyonu
          </h1>

          <p className="mx-auto max-w-lg text-sm leading-relaxed text-slate-600 dark:text-[var(--color-text-muted)] md:text-base">
            Online sipariş ve dış web formları modülü şu anda revizyon aşamasındadır.
            Çok yakında web sitesi üzerinden gelen talepler, gelişmiş bir B2B portalı üzerinden
            doğrudan ERP sistemine entegre olacaktır!
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {FEATURES.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
              >
                <Icon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                {label}
              </span>
            ))}
          </div>

          <p className="mt-8 text-xs font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
            B2B Müşteri Portalı · Rest API
          </p>
        </div>
      </div>
    </div>
  );
}
