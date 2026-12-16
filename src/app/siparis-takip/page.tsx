import { Bot, PackageSearch } from "lucide-react";
import ChatBox from "./ChatBox";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sipariş Takip",
};

export default async function SiparisTakipPage() {
  const companyName = companyNameOf(await getCompanySettings(false));
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-sky-50 px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-zinc-100">
            <Bot className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {companyName ? <span data-no-translate>{companyName} — </span> : null}Sipariş Takip
          </h1>
          <p className="mt-1 text-slate-500">Sipariş numaranızı yazın, durumunu anında öğrenin.</p>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="erp-card rounded-2xl p-6">
            <div className="mb-3 flex items-center gap-2 text-slate-700">
              <PackageSearch className="h-5 w-5 text-sky-600" />
              <h2 className="font-semibold">Nasıl çalışır?</h2>
            </div>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>• Sağdaki sohbet kutusuna sipariş numaranızı yazın (örn. <span className="font-mono">SIP-2026-0001</span>).</li>
              <li>• Siparişinizin güncel üretim/teslimat durumunu görün.</li>
              <li>• Teklif ve iletişim gibi sık sorulanlara yanıt alın.</li>
            </ul>
            <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-400">
              Bu sayfa şimdilik yalnız giriş yapmış kullanıcılara açıktır.
            </p>
          </div>

          <ChatBox companyName={companyName} />
        </div>
      </div>
    </div>
  );
}
