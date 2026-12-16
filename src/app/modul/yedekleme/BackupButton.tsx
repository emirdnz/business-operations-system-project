"use client";

import { useState, useTransition } from "react";
import { DatabaseBackup } from "lucide-react";
import { createBackup } from "./actions";

function boyut(bytes?: number) {
  if (!bytes) return "";
  return bytes < 1024 * 1024 ? ` (${Math.ceil(bytes / 1024)} KB)` : ` (${(bytes / 1024 / 1024).toFixed(1)} MB)`;
}

export default function BackupButton() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-3">
      <button
        disabled={pending}
        onClick={() => {
          setMsg(null);
          startTransition(async () => {
            const res = await createBackup();
            setMsg(
              res.ok
                ? { ok: true, text: `Yedek alındı: ${res.fileName}${boyut(res.sizeBytes)}${res.files ? ` · ${res.files} yeni belge` : ""}` }
                : { ok: false, text: `Yedek alınamadı: ${res.error}` },
            );
          });
        }}
        className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60"
      >
        <DatabaseBackup className="h-4 w-4" />
        {pending ? "Yedekleniyor..." : "Şimdi Yedek Al"}
      </button>
      {msg && (
        <span role="status" className={`text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
          {msg.text}
        </span>
      )}
    </div>
  );
}
