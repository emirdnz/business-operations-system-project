"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { useTransition, useState, useEffect } from "react";

export default function WorkOrderSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [term, setTerm] = useState(searchParams.get("q") || "");

  useEffect(() => {
    setTerm(searchParams.get("q") || "");
  }, [searchParams]);

  const handleSearch = (val: string) => {
    setTerm(val);
    startTransition(() => {
      const params = new URLSearchParams(searchParams);
      if (val) {
        params.set("q", val);
        params.delete("page");
      } else {
        params.delete("q");
      }
      router.push(`?${params.toString()}`);
    });
  };

  return (
    <div className="relative w-full max-w-md mb-6">
      <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 ${isPending ? "text-sky-500 animate-pulse" : "text-slate-400"}`} />
      <input
        type="text"
        placeholder="Sipariş no, iş emri no veya müşteri ara..."
        value={term}
        onChange={(e) => handleSearch(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900/50 dark:text-white dark:focus:border-zinc-500"
      />
    </div>
  );
}
