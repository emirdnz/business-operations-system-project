"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { applyAutoFormat } from "@/lib/auto-format";
import { ERP_FIELD } from "@/lib/ui-classes";
import PhoneInput from "@/components/PhoneInput";
import { validatePhone } from "@/lib/phone";

export default function ContactsFormModal({ customerId, supplierId }: { customerId?: string, supplierId?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [email, setEmail] = useState("");

  const router = useRouter();
  const { showToast } = useToast();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const phoneErr = validatePhone(String(fd.get("phone") ?? ""));
    if (phoneErr) {
      showToast(phoneErr, "error");
      return;
    }
    setLoading(true);
    
    try {
      const res = await fetch("/api/crm/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          supplierId,
          name: fd.get("name"),
          title: fd.get("title"),
          phone: fd.get("phone"),
          email: fd.get("email"),
          isDefault: fd.get("isDefault") === "on",
        }),
      });

      if (res.ok) {
        setIsOpen(false);
        setName("");
        setTitle("");
        setEmail("");
        router.refresh();
      } else {
        const govde = (await res.json().catch(() => null)) as { error?: string } | null;
        showToast(govde?.error ?? "Yetkili kaydedilemedi.", "error");
      }
    } catch {
      showToast("Yetkili kaydedilemedi: sunucuya ulaşılamadı.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700"
      >
        <Plus className="h-3.5 w-3.5" />
        Yeni Yetkili
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl erp-card">
            <div className="flex items-center justify-between border-b border-slate-100 p-4 dark:border-slate-800/60">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100">Yeni Yetkili Ekle</h3>
              <button type="button" onClick={() => setIsOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Ad Soyad</label>
                <input required name="name" value={name} onChange={e => { applyAutoFormat(e, "TITLECASE"); setName(e.target.value); }} className={ERP_FIELD} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Ünvan / Departman</label>
                <input name="title" value={title} onChange={e => { applyAutoFormat(e, "TITLECASE"); setTitle(e.target.value); }} className={ERP_FIELD} />
              </div>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Telefon</label>
                  <PhoneInput name="phone" value="" ariaLabel="Telefon" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">E-posta</label>
                  <input type="email" name="email" value={email} onChange={e => { applyAutoFormat(e, "LOWERCASE"); setEmail(e.target.value); }} className={ERP_FIELD} />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input type="checkbox" id="isDefault" name="isDefault" className="rounded border-slate-300 text-sky-600 focus:ring-zinc-500" />
                <label htmlFor="isDefault" className="text-sm text-slate-600 dark:text-slate-400">Varsayılan yetkili yap</label>
              </div>
              
              <div className="pt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setIsOpen(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition">İptal</button>
                <button disabled={loading} type="submit" className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50 transition">{loading ? "Ekleniyor..." : "Kaydet"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
