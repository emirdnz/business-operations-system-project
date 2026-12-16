"use client";

import { Activity, Factory } from "lucide-react";
import clsx from "clsx";
import { useCompanyName } from "@/components/BrandProvider";

export default function BrandLogo({ 
  height = 40, 
  width = "auto",
  className = "",
  type = "full" 
}: { 
  height?: number | string;
  width?: number | string;
  className?: string;
  type?: "full" | "icon";
}) {
  const companyName = useCompanyName();
  return (
    <div 
      className={clsx(
        "flex items-center gap-3",
        className
      )}
      style={{ height, width }}
    >
      <div className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 p-2 text-white shadow-sm ring-1 ring-white/10">
        <Factory className="h-6 w-6" />
      </div>

      {type === "full" && (
        <div className="flex flex-col justify-center">
          {companyName && (
            <span data-no-translate className="text-lg font-black tracking-tight text-slate-900 dark:text-white leading-none">
              {companyName}
            </span>
          )}
          <span className="text-[10px] font-medium tracking-widest text-sky-600 dark:text-sky-400 uppercase mt-0.5">
            İş Yönetim Sistemi
          </span>
        </div>
      )}
    </div>
  );
}
