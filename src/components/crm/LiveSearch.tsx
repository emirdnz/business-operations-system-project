"use client";

import { Search } from "lucide-react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useRef } from "react";

export default function LiveSearch({ defaultValue }: { defaultValue: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [term, setTerm] = useState(defaultValue);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const tip = searchParams.get("tip") || "musteri";

  const handleSearch = (value: string) => {
    setTerm(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set("q", value);
      } else {
        params.delete("q");
      }
      params.delete("page"); 
      router.replace(`${pathname}?${params.toString()}`);
    }, 300);
  };

  const getBorderClass = () => {
    if (!isFocused) return "bg-slate-200 dark:bg-neutral-800";
    if (tip === "tedarikci") return "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.3)]";
    if (tip === "tum") return "bg-gradient-to-r from-blue-500 to-amber-500 shadow-[0_0_8px_rgba(59,130,246,0.3)]";
    return "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.3)]";
  };

  return (
    <div className={`relative w-full sm:w-[400px] rounded-[9px] p-[1px] transition-all duration-300 ${getBorderClass()}`}>
      <div className="relative w-full h-full rounded-lg bg-white dark:bg-[#121212]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-neutral-500" />
        <input
          type="text"
          value={term}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Firma, kod, sektör veya yetkili ara..."
          className="w-full rounded-lg bg-transparent py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition dark:text-neutral-200"
        />
      </div>
    </div>
  );
}
